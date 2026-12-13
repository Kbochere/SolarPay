import csv
import json
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.core.cache import cache
from django.contrib import messages
from django.contrib.auth import authenticate, login
from django.contrib.auth import logout as auth_logout
from django.contrib.auth.decorators import login_required, user_passes_test
from django.db.models import Avg, Count, Min, Q, Sum
from django.http import HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from django_daraja.mpesa.core import MpesaClient
from rest_framework import viewsets
from rest_framework.permissions import IsAdminUser

from .forecast import forecast_all, forecast_customer
from .forms import ContactForm, CustomerCreateForm, RecordReadingForm, RegisterForm
from .models import Bill, ContactMessage, CustomerProfile, Forecast, MeterReading, Payment
from .serializers import (
    BillSerializer,
    CustomerSerializer,
    MeterReadingSerializer,
    PaymentSerializer,
)

ZERO = Decimal("0")

# Only administrators (staff) may use these pages
staff_required = user_passes_test(lambda u: u.is_active and u.is_staff, login_url="login")


# ---------------- REST API (administrators only) ----------------
class CustomerViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = CustomerProfile.objects.select_related("user")
    serializer_class = CustomerSerializer
    permission_classes = [IsAdminUser]


class MeterReadingViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = MeterReading.objects.all()
    serializer_class = MeterReadingSerializer
    permission_classes = [IsAdminUser]


class BillViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Bill.objects.all()
    serializer_class = BillSerializer
    permission_classes = [IsAdminUser]


class PaymentViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Payment.objects.all()
    serializer_class = PaymentSerializer
    permission_classes = [IsAdminUser]


# ---------------- helpers ----------------
def _mark_overdue():
    Bill.objects.filter(status="unpaid", due_date__lt=timezone.localdate()).update(
        status="overdue"
    )


def _profile(request):
    """The logged-in customer's profile, or None (e.g. for admins)."""
    return getattr(request.user, "profile", None)


def _last_months(n=6):
    now = timezone.localtime()
    out = []
    for i in range(n - 1, -1, -1):
        start = (now.replace(day=1) - timedelta(days=30 * i)).replace(day=1)
        end = (start + timedelta(days=32)).replace(day=1)
        out.append((start, end))
    return out


def _format_phone(raw):
    """07XXXXXXXX / +2547XXXXXXXX / 7XXXXXXXX -> 2547XXXXXXXX"""
    phone = "".join(ch for ch in str(raw) if ch.isdigit())
    if phone.startswith("0"):
        phone = "254" + phone[1:]
    elif phone.startswith("7") or phone.startswith("1"):
        phone = "254" + phone
    return phone


# ---------------- public pages ----------------
def index(request):
    if request.user.is_authenticated:
        return redirect("dashboard")
    return render(request, "index.html", {"contact_form": ContactForm()})


def _too_many_enquiries(request, limit=5, seconds=3600):
    """Simple anti-spam: at most `limit` enquiries per visitor (IP address) per hour."""
    ip = request.META.get("HTTP_X_FORWARDED_FOR", request.META.get("REMOTE_ADDR", "")).split(",")[0].strip()
    key = f"contact-{ip}"
    count = cache.get(key, 0)
    if count >= limit:
        return True
    cache.set(key, count + 1, seconds)
    return False


@require_POST
def contact_submit(request):
    """Public contact form on the landing page."""
    form = ContactForm(request.POST, request.FILES)
    if request.POST.get("website"):  # honeypot filled in -> a bot; pretend it worked
        messages.success(request, "Thank you! Your message has been sent.")
        return redirect("/#contact")
    if _too_many_enquiries(request):
        messages.error(request, "You have sent several messages already. Please try again later.")
        return redirect("/#contact")
    if form.is_valid():
        form.save()
        messages.success(request, "Thank you! Your message has been sent. We will get back to you soon.")
        return redirect("/#contact")
    return render(request, "index.html", {"contact_form": form, "contact_open": True})


def userlogin(request):
    if request.method == "POST":
        user = authenticate(
            request,
            username=request.POST.get("username"),
            password=request.POST.get("password"),
        )
        if user is not None:
            login(request, user)
            return redirect("dashboard")
        messages.error(request, "Invalid username or password.")
    return render(request, "login.html")


def register(request):
    """Customers create their own account and are taken straight to the dashboard."""
    if request.user.is_authenticated:
        return redirect("dashboard")
    if request.method == "POST":
        form = RegisterForm(request.POST)
        if form.is_valid():
            profile = form.save()
            login(request, profile.user)
            messages.success(request, f"Welcome to SolarPay, {profile.name}! Your account is ready.")
            return redirect("dashboard")
    else:
        form = RegisterForm()
    return render(request, "register.html", {"form": form})


def logout_view(request):
    auth_logout(request)
    return redirect("index")


# ---------------- dashboards ----------------
@login_required
def dashboard(request):
    _mark_overdue()
    if request.user.is_staff:
        return _admin_dashboard(request)
    customer = _profile(request)
    if customer is None:
        auth_logout(request)
        messages.error(request, "This account has no customer profile. Contact the administrator.")
        return redirect("login")
    return _customer_dashboard(request, customer)


def _sum(qs, field):
    return qs.aggregate(s=Sum(field))["s"] or ZERO


def _month_tiles(labels, values):
    """Last four months as weather-style tiles (icon depends on usage vs. the peak)."""
    peak = max(values) if values else 0
    tiles = []
    for label, value in list(zip(labels, values))[-4:]:
        ratio = (value / peak) if peak else 0
        icon = (
            "bi-brightness-high" if ratio >= 0.75
            else "bi-cloud-sun" if ratio >= 0.5
            else "bi-cloud" if ratio >= 0.25
            else "bi-cloud-rain"
        )
        tiles.append({"label": label, "units": round(value), "icon": icon})
    return tiles


def _latest(labels, values):
    """(label, units) of the most recent month that has data."""
    for label, value in zip(reversed(labels), reversed(values)):
        if value:
            return {"label": label, "units": round(value)}
    return {"label": labels[-1] if labels else "", "units": 0}


def _peak(labels, values):
    if not values or not max(values):
        return None
    i = values.index(max(values))
    return {"label": labels[i], "units": round(values[i])}


def _admin_context(request):
    today = timezone.localdate()
    now = timezone.localtime()
    last_30 = now - timedelta(days=30)

    billed = _sum(Bill.objects.all(), "amount")
    collected = _sum(Bill.objects.filter(status="paid"), "amount")
    total_units = _sum(Bill.objects.all(), "units_kwh")

    labels, billed_m, collected_m, units_m = [], [], [], []
    for start, end in _last_months():
        qs = Bill.objects.filter(created_at__gte=start, created_at__lt=end)
        labels.append(start.strftime("%b"))
        billed_m.append(float(_sum(qs, "amount")))
        collected_m.append(float(_sum(qs.filter(status="paid"), "amount")))
        units_m.append(float(_sum(qs, "units_kwh")))

    paid_ok = Payment.objects.filter(status="success")
    context = {
        "period": now.strftime("%b %Y"),
        "customer_count": CustomerProfile.objects.count(),
        "bill_count": Bill.objects.count(),
        "total_billed": billed,
        "collected": collected,
        "outstanding": billed - collected,
        "collection_rate": round(collected / billed * 100) if billed else 0,
        "overdue_count": Bill.objects.filter(status="overdue").count(),
        "total_units": total_units,
        "latest": _latest(labels, units_m),
        "avg_tariff": CustomerProfile.objects.aggregate(a=Avg("tariff_per_kwh"))["a"] or ZERO,
        "co2_tonnes": round(float(total_units) * 0.0004, 2),  # ~0.4 kg CO2 per kWh (estimate)
        "billed_today": _sum(Bill.objects.filter(created_at__date=today), "amount"),
        "billed_30": _sum(Bill.objects.filter(created_at__gte=last_30), "amount"),
        "collected_today": _sum(paid_ok.filter(created_at__date=today), "amount"),
        "collected_30": _sum(paid_ok.filter(created_at__gte=last_30), "amount"),
        "month_tiles": _month_tiles(labels, units_m),
        "peak": _peak(labels, units_m),
        "recent_bills": Bill.objects.select_related("customer__user")[:6],
        "recent_payments": Payment.objects.select_related("customer__user")[:6],
        "chart": {
            "labels": labels, "billed": billed_m, "collected": collected_m, "units": units_m,
        },
    }
    fc = forecast_all()
    context["forecast"] = {
        "count": len(fc),
        "period": fc[0]["period"] if fc else "",
        "kwh": round(sum(f["kwh"] for f in fc), 1),
        "amount": round(sum(f["amount"] for f in fc), 2),
        "top": sorted(fc, key=lambda f: f["amount"], reverse=True)[:3],
    }
    return context


def _admin_dashboard(request):
    return render(request, "admin_dashboard.html", _admin_context(request))


def _customer_context(request, customer):
    now = timezone.localtime()
    readings = list(customer.readings.all()[:6])[::-1]
    r_labels = [r.reading_date.strftime("%b") for r in readings]
    r_units = [float(r.units_used) for r in readings]

    bills_qs = customer.bills.all()
    bills_by_month = list(bills_qs[:6])[::-1]
    b_labels = [b.period.split()[0] for b in bills_by_month]
    b_amounts = [float(b.amount) for b in bills_by_month]
    b_paid = [float(b.amount) if b.status == "paid" else 0 for b in bills_by_month]

    balance = customer.balance
    overdue = bills_qs.filter(status="overdue").count()
    paid_total = _sum(customer.payments.filter(status="success"), "amount")
    billed_total = _sum(bills_qs, "amount")
    units_total = _sum(bills_qs, "units_kwh")
    status_label = "Overdue" if overdue else ("Payment due" if balance else "Paid up")
    status_class = "bad" if overdue else ("warn" if balance else "good")

    context = {
        "customer": customer,
        "period": now.strftime("%b %Y"),
        "balance": balance,
        "status_label": status_label,
        "status_class": status_class,
        "latest_bill": bills_qs.first(),
        "latest_reading": customer.readings.first(),
        "bill_count": bills_qs.count(),
        "unpaid_count": bills_qs.exclude(status="paid").count(),
        "paid_total": paid_total,
        "billed_total": billed_total,
        "units_total": units_total,
        "latest": _latest(r_labels, r_units),
        "pay_rate": round(paid_total / billed_total * 100) if billed_total else 0,
        "co2_tonnes": round(float(units_total) * 0.0004, 2),
        "month_tiles": _month_tiles(r_labels, r_units),
        "peak": _peak(r_labels, r_units),
        "bills": bills_qs[:5],
        "payments": customer.payments.all()[:5],
        "chart": {
            "labels": r_labels, "units": r_units,
            "bill_labels": b_labels, "billed": b_amounts, "paid": b_paid,
        },
    }
    context["forecast"] = forecast_customer(customer)
    return context


def _customer_dashboard(request, customer):
    return render(request, "customer_dashboard.html", _customer_context(request, customer))


@login_required
def profile(request):
    return render(request, "profile.html", {"customer": _profile(request)})


# ---------------- customer pages ----------------
@login_required
def my_bills(request):
    _mark_overdue()
    customer = _profile(request)
    bills_qs = customer.bills.all() if customer else Bill.objects.none()
    return render(request, "my_bills.html", {"bills": bills_qs})


@login_required
def usage(request):
    customer = _profile(request)
    readings = customer.readings.all() if customer else MeterReading.objects.none()
    return render(request, "usage.html", {"readings": readings, "customer": customer})


@login_required
def make_payment(request):
    customer = _profile(request)
    open_bills = Bill.objects.exclude(status="paid").select_related("customer__user")
    if not request.user.is_staff:
        open_bills = open_bills.filter(customer=customer) if customer else open_bills.none()
    selected = request.GET.get("bill", "")

    if request.method == "POST":
        bill = get_object_or_404(open_bills, pk=request.POST.get("bill"))
        ctx = {"bills": open_bills, "selected": str(bill.pk)}
        phone_number = _format_phone(request.POST.get("phone_number", ""))
        try:
            amount = int(float(request.POST.get("amount", "0")))
        except ValueError:
            amount = 0

        if len(phone_number) != 12 or amount < 1:
            messages.error(request, "Enter a valid phone number and amount.")
            return render(request, "make_payment.html", ctx)

        payment = Payment.objects.create(
            bill=bill, customer=bill.customer, phone_number=phone_number, amount=amount
        )
        try:
            cl = MpesaClient()
            response = cl.stk_push(
                phone_number,
                amount,
                f"BILL{bill.pk}"[:12],  # account reference, max 12 chars
                "SolarPay",  # max 13 chars
                settings.MPESA_CALLBACK_URL,
            )
            payment.transaction_id = getattr(response, "checkout_request_id", None)
            payment.save()
            messages.success(request, "Payment initiated. Enter your M-Pesa PIN on your phone.")
        except Exception as exc:
            payment.status = "failed"
            payment.save()
            messages.error(request, f"Could not start the payment: {exc}")
            return render(request, "make_payment.html", ctx)
        return redirect("dashboard")

    return render(request, "make_payment.html", {"bills": open_bills, "selected": selected})


@csrf_exempt
@require_POST
def mpesa_callback(request):
    """Safaricom calls this after the customer accepts or cancels the prompt."""
    try:
        data = json.loads(request.body)["Body"]["stkCallback"]
        checkout_id = data["CheckoutRequestID"]
        result_code = data["ResultCode"]
    except (KeyError, ValueError, TypeError):
        return JsonResponse({"ResultCode": 1, "ResultDesc": "Bad payload"}, status=400)

    payment = Payment.objects.filter(transaction_id=checkout_id).first()
    if payment:
        payment.status = "success" if result_code == 0 else "failed"
        payment.save()
        if payment.status == "success" and payment.bill:
            paid = payment.bill.payments.filter(status="success").aggregate(s=Sum("amount"))["s"] or 0
            if paid >= payment.bill.amount:
                payment.bill.status = "paid"
                payment.bill.save()
    return JsonResponse({"ResultCode": 0, "ResultDesc": "Accepted"})


# ---------------- administrator pages ----------------
@staff_required
def customers(request):
    q = request.GET.get("q", "").strip()
    qs = CustomerProfile.objects.select_related("user")
    if q:
        qs = qs.filter(
            Q(user__username__icontains=q) | Q(user__first_name__icontains=q)
            | Q(user__last_name__icontains=q) | Q(meter_number__icontains=q)
            | Q(phone_number__icontains=q)
        )
    return render(request, "customers.html", {"customers": qs, "q": q})


@staff_required
def add_customer(request):
    if request.method == "POST":
        form = CustomerCreateForm(request.POST)
        if form.is_valid():
            customer = form.save()
            messages.success(request, f"Customer account created for {customer.name}.")
            return redirect("customers")
    else:
        form = CustomerCreateForm()
    return render(request, "add_customer.html", {"form": form})


@staff_required
def record_reading(request):
    if request.method == "POST":
        form = RecordReadingForm(request.POST)
        if form.is_valid():
            reading = form.save()
            msg = f"Reading saved: {reading.units_used} kWh used."
            if reading.units_used <= 0:
                if reading.customer.readings.count() == 1:
                    msg = "Starting meter reading saved. Bills begin from the next reading."
                else:
                    msg += " No units used since the last reading, so no bill was created."
            elif form.cleaned_data["create_bill"]:
                bill = Bill.objects.create(
                    customer=reading.customer,
                    reading=reading,
                    period=reading.reading_date.strftime("%b %Y"),
                    units_kwh=reading.units_used,
                    due_date=RecordReadingForm.due_date_for(reading.reading_date),
                )
                msg += f" Bill generated: KES {bill.amount}."
            messages.success(request, msg)
            return redirect("bills")
    else:
        form = RecordReadingForm(initial={"reading_date": timezone.localdate()})
    return render(request, "record_reading.html", {"form": form})


@staff_required
def bills(request):
    _mark_overdue()
    status = request.GET.get("status", "")
    qs = Bill.objects.select_related("customer__user")
    if status in ("paid", "unpaid", "overdue"):
        qs = qs.filter(status=status)
    return render(request, "bills.html", {"bills": qs, "status": status})


@staff_required
def payments(request):
    status = request.GET.get("status", "")
    qs = Payment.objects.select_related("customer__user", "bill")
    if status in ("pending", "success", "failed"):
        qs = qs.filter(status=status)
    total = qs.filter(status="success").aggregate(s=Sum("amount"))["s"] or ZERO
    return render(request, "payments.html", {"payments": qs, "status": status, "total": total})


@staff_required
def reports(request):
    _mark_overdue()
    monthly = (
        Bill.objects.values("period")
        .annotate(
            first_due=Min("due_date"),
            bills=Count("id"),
            units=Sum("units_kwh"),
            billed=Sum("amount"),
            collected=Sum("amount", filter=Q(status="paid")),
        )
        .order_by("-first_due")
    )
    rows = []
    for m in monthly:
        collected = m["collected"] or ZERO
        rows.append({**m, "collected": collected, "outstanding": (m["billed"] or ZERO) - collected})

    debtors = (
        CustomerProfile.objects.annotate(owed=Sum("bills__amount", filter=~Q(bills__status="paid")))
        .filter(owed__gt=0)
        .select_related("user")
        .order_by("-owed")[:10]
    )
    top_users = (
        CustomerProfile.objects.annotate(total_units=Sum("bills__units_kwh"))
        .filter(total_units__gt=0)
        .select_related("user")
        .order_by("-total_units")[:10]
    )
    return render(request, "reports.html", {"rows": rows, "debtors": debtors, "top_users": top_users})


@staff_required
def forecast_page(request):
    """Next-month forecast for every customer + how past forecasts compared with real bills."""
    results = sorted(forecast_all(), key=lambda f: f["amount"], reverse=True)
    total_kwh = round(sum(f["kwh"] for f in results), 1)
    total_amount = round(sum(f["amount"] for f in results), 2)

    checked = []
    for fc in Forecast.objects.select_related("customer__user"):
        bill = Bill.objects.filter(customer=fc.customer, period=fc.period).first()
        if bill:
            actual = float(bill.units_kwh)
            err = float(fc.predicted_kwh) - actual
            checked.append({
                "customer": fc.customer.name, "period": fc.period, "model": fc.model_name,
                "predicted": float(fc.predicted_kwh), "actual": actual, "error": round(err, 1),
                "pct": round(abs(err) / actual * 100, 1) if actual else None,
            })
    pcts = [c["pct"] for c in checked if c["pct"] is not None]
    return render(request, "forecast.html", {
        "results": results, "total_kwh": total_kwh, "total_amount": total_amount,
        "period": results[0]["period"] if results else "",
        "checked": checked, "mape": round(sum(pcts) / len(pcts), 1) if pcts else None,
    })


@staff_required
def export_bills_csv(request):
    response = HttpResponse(content_type="text/csv")
    response["Content-Disposition"] = 'attachment; filename="solarpay_bills.csv"'
    writer = csv.writer(response)
    writer.writerow(["Customer", "Meter", "Period", "Units kWh", "Rate", "Amount", "Due date", "Status"])
    for b in Bill.objects.select_related("customer__user"):
        writer.writerow([
            b.customer.name, b.customer.meter_number, b.period,
            b.units_kwh, b.rate, b.amount, b.due_date, b.status,
        ])
    return response


# ---------------- Administrator: enquiries from the contact form ----------------
@staff_required
def enquiries(request):
    if request.method == "POST":
        item = get_object_or_404(ContactMessage, pk=request.POST.get("id"))
        status = request.POST.get("status")
        if status in dict(ContactMessage.STATUS_CHOICES):
            item.status = status
        item.admin_note = request.POST.get("admin_note", item.admin_note)
        item.save()
        messages.success(request, "Enquiry updated.")
        return redirect(request.get_full_path())
    status = request.GET.get("status", "")
    qs = ContactMessage.objects.all()
    if status in dict(ContactMessage.STATUS_CHOICES):
        qs = qs.filter(status=status)
    return render(request, "enquiries.html", {
        "items": qs, "status": status,
        "counts": {k: ContactMessage.objects.filter(status=k).count() for k, _ in ContactMessage.STATUS_CHOICES},
        "status_choices": ContactMessage.STATUS_CHOICES,
    })
