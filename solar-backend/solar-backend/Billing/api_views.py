"""JSON API used by the React front-end (token authentication)."""
import csv
import json
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import authenticate
from django.db.models import Count, Min, Q, Sum
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django_daraja.mpesa.core import MpesaClient
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, authentication_classes, parser_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response

from .forecast import forecast_all, forecast_customer
from .forms import ContactForm, CustomerCreateForm, RecordReadingForm, RegisterForm
from .models import Bill, ContactMessage, CustomerProfile, MeterReading, Payment
from .views import (
    ZERO,
    _admin_context,
    _customer_context,
    _format_phone,
    _mark_overdue,
    _profile,
    _too_many_enquiries,
)


# ---------- helpers ----------
def _num(v):
    return float(v) if isinstance(v, Decimal) else v


def _user_json(user):
    profile = _profile_of(user)
    return {
        "id": user.id,
        "username": user.username,
        "name": user.get_full_name() or user.username,
        "is_staff": user.is_staff,
        "customer": customer_json(profile) if profile else None,
    }


def _profile_of(user):
    return getattr(user, "profile", None)


def customer_json(c):
    return {
        "id": c.id, "name": c.name, "username": c.user.username, "email": c.user.email,
        "phone_number": c.phone_number, "address": c.address, "meter_number": c.meter_number,
        "plan": c.plan, "plan_display": c.get_plan_display(),
        "tariff_per_kwh": _num(c.tariff_per_kwh), "balance": _num(c.balance),
    }


def bill_json(b):
    return {
        "id": b.id, "customer": b.customer.name, "meter_number": b.customer.meter_number,
        "period": b.period, "units_kwh": _num(b.units_kwh), "rate": _num(b.rate),
        "amount": _num(b.amount), "due_date": b.due_date.isoformat(), "status": b.status,
        "created_at": b.created_at.isoformat(),
    }


def payment_json(p):
    return {
        "id": p.id, "customer": p.customer.name if p.customer else "",
        "bill": p.bill.period if p.bill else "", "phone_number": p.phone_number,
        "amount": _num(p.amount), "transaction_id": p.transaction_id or "",
        "status": p.status, "created_at": p.created_at.isoformat(),
    }


def reading_json(r):
    return {
        "id": r.id, "customer": r.customer.name, "reading_date": r.reading_date.isoformat(),
        "previous_reading": _num(r.previous_reading), "current_reading": _num(r.current_reading),
        "units_used": _num(r.units_used), "is_baseline": r.is_baseline,
    }


def forecast_json(f):
    """A forecast dict without the model instance, safe for JSON."""
    out = {k: v for k, v in f.items() if k != "customer"}
    if "customer" in f:
        out["customer"] = f["customer"].name
        out["meter_number"] = f["customer"].meter_number
    return out


def _clean(obj):
    """Make a dashboard context JSON-friendly."""
    if isinstance(obj, Decimal):
        return float(obj)
    if isinstance(obj, dict):
        return {k: _clean(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_clean(v) for v in obj]
    return obj


def _errors(form):
    return {k: [str(e) for e in v] for k, v in form.errors.items()}


# ---------- auth ----------
@api_view(["POST"])
@permission_classes([AllowAny])
def login_api(request):
    user = authenticate(
        request,
        username=request.data.get("username"),
        password=request.data.get("password"),
    )
    if user is None:
        return Response({"detail": "Invalid username or password."}, status=400)
    if not user.is_staff and _profile_of(user) is None:
        return Response({"detail": "This account has no customer profile."}, status=403)
    token, _ = Token.objects.get_or_create(user=user)
    return Response({"token": token.key, "user": _user_json(user)})


@api_view(["POST"])
@permission_classes([AllowAny])
def register_api(request):
    """A customer creates their own account; returns a token so they go straight to the dashboard."""
    form = RegisterForm(request.data)
    if not form.is_valid():
        return Response({"errors": _errors(form)}, status=400)
    profile = form.save()
    token, _ = Token.objects.get_or_create(user=profile.user)
    return Response({"token": token.key, "user": _user_json(profile.user)}, status=201)


@api_view(["POST"])
def logout_api(request):
    Token.objects.filter(user=request.user).delete()
    return Response({"detail": "Logged out."})


@api_view(["GET"])
def me_api(request):
    return Response(_user_json(request.user))


# ---------- dashboard ----------
@api_view(["GET"])
def dashboard_api(request):
    _mark_overdue()
    if request.user.is_staff:
        ctx = _admin_context(request)
        ctx["recent_bills"] = [bill_json(b) for b in ctx["recent_bills"]]
        ctx["recent_payments"] = [payment_json(p) for p in ctx["recent_payments"]]
        ctx["forecast"]["top"] = [forecast_json(f) for f in ctx["forecast"]["top"]]
        return Response({"role": "admin", **_clean(ctx)})
    customer = _profile(request)
    if customer is None:
        return Response({"detail": "No customer profile."}, status=403)
    ctx = _customer_context(request, customer)
    ctx["customer"] = customer_json(customer)
    ctx["latest_bill"] = bill_json(ctx["latest_bill"]) if ctx["latest_bill"] else None
    ctx["latest_reading"] = reading_json(ctx["latest_reading"]) if ctx["latest_reading"] else None
    ctx["forecast"] = forecast_json(ctx["forecast"]) if ctx["forecast"] else None
    ctx["bills"] = [bill_json(b) for b in ctx["bills"]]
    ctx["payments"] = [payment_json(p) for p in ctx["payments"]]
    return Response({"role": "customer", **_clean(ctx)})


# ---------- customers (admin) ----------
@api_view(["GET", "POST"])
@permission_classes([IsAdminUser])
def customers_api(request):
    if request.method == "POST":
        form = CustomerCreateForm(request.data)
        if form.is_valid():
            return Response(customer_json(form.save()), status=201)
        return Response({"errors": _errors(form)}, status=400)
    q = request.query_params.get("q", "").strip()
    qs = CustomerProfile.objects.select_related("user")
    if q:
        qs = qs.filter(
            Q(user__username__icontains=q) | Q(user__first_name__icontains=q)
            | Q(user__last_name__icontains=q) | Q(meter_number__icontains=q)
            | Q(phone_number__icontains=q)
        )
    return Response([customer_json(c) for c in qs])


# ---------- readings ----------
@api_view(["GET", "POST"])
def readings_api(request):
    if request.method == "POST":
        if not request.user.is_staff:
            return Response({"detail": "Administrators only."}, status=403)
        form = RecordReadingForm(request.data)
        if not form.is_valid():
            return Response({"errors": _errors(form)}, status=400)
        reading = form.save()
        msg = f"Reading saved: {reading.units_used} kWh used."
        bill = None
        if reading.units_used <= 0:
            if reading.customer.readings.count() == 1:
                msg = "Starting meter reading saved. Bills begin from the next reading."
            else:
                msg += " No units used since the last reading, so no bill was created."
        elif form.cleaned_data["create_bill"]:
            bill = Bill.objects.create(
                customer=reading.customer, reading=reading,
                period=reading.reading_date.strftime("%b %Y"),
                units_kwh=reading.units_used,
                due_date=RecordReadingForm.due_date_for(reading.reading_date),
            )
            msg += f" Bill generated: KES {bill.amount}."
        return Response(
            {"detail": msg, "reading": reading_json(reading), "bill": bill_json(bill) if bill else None},
            status=201,
        )
    if request.user.is_staff:
        qs = MeterReading.objects.select_related("customer__user")
    else:
        c = _profile(request)
        qs = c.readings.select_related("customer__user") if c else MeterReading.objects.none()
    return Response([reading_json(r) for r in qs[:200]])


# ---------- bills ----------
@api_view(["GET"])
def bills_api(request):
    _mark_overdue()
    st = request.query_params.get("status", "")
    if request.user.is_staff:
        qs = Bill.objects.select_related("customer__user")
    else:
        c = _profile(request)
        qs = c.bills.select_related("customer__user") if c else Bill.objects.none()
    if st in ("paid", "unpaid", "overdue"):
        qs = qs.filter(status=st)
    return Response([bill_json(b) for b in qs[:300]])


@api_view(["GET"])
def open_bills_api(request):
    """Unpaid / overdue bills the user may pay."""
    _mark_overdue()
    qs = Bill.objects.exclude(status="paid").select_related("customer__user")
    if not request.user.is_staff:
        c = _profile(request)
        qs = qs.filter(customer=c) if c else qs.none()
    return Response([bill_json(b) for b in qs])


# ---------- payments ----------
@api_view(["GET"])
def payments_api(request):
    st = request.query_params.get("status", "")
    if request.user.is_staff:
        qs = Payment.objects.select_related("customer__user", "bill")
    else:
        c = _profile(request)
        qs = c.payments.select_related("customer__user", "bill") if c else Payment.objects.none()
    if st in ("pending", "success", "failed"):
        qs = qs.filter(status=st)
    total = qs.filter(status="success").aggregate(s=Sum("amount"))["s"] or ZERO
    return Response({"total": float(total), "results": [payment_json(p) for p in qs[:300]]})


@api_view(["POST"])
def pay_api(request):
    customer = _profile(request)
    open_bills = Bill.objects.exclude(status="paid")
    if not request.user.is_staff:
        open_bills = open_bills.filter(customer=customer) if customer else open_bills.none()
    bill = get_object_or_404(open_bills, pk=request.data.get("bill"))
    phone = _format_phone(request.data.get("phone_number", ""))
    try:
        amount = int(float(request.data.get("amount", 0)))
    except (TypeError, ValueError):
        amount = 0
    if len(phone) != 12 or amount < 1:
        return Response({"detail": "Enter a valid phone number and amount."}, status=400)

    payment = Payment.objects.create(
        bill=bill, customer=bill.customer, phone_number=phone, amount=amount
    )
    try:
        response = MpesaClient().stk_push(
            phone, amount, f"BILL{bill.pk}"[:12], "SolarPay", settings.MPESA_CALLBACK_URL
        )
        payment.transaction_id = getattr(response, "checkout_request_id", None)
        payment.save()
    except Exception as exc:
        payment.status = "failed"
        payment.save()
        return Response({"detail": f"Could not start the payment: {exc}"}, status=502)
    return Response({"detail": "Payment initiated. Enter your M-Pesa PIN on your phone.",
                     "payment": payment_json(payment)}, status=201)


# ---------- reports (admin) ----------
@api_view(["GET"])
@permission_classes([IsAdminUser])
def reports_api(request):
    _mark_overdue()
    monthly = (
        Bill.objects.values("period")
        .annotate(first_due=Min("due_date"), bills=Count("id"), units=Sum("units_kwh"),
                  billed=Sum("amount"), collected=Sum("amount", filter=Q(status="paid")))
        .order_by("-first_due")
    )
    rows = []
    for m in monthly:
        collected = m["collected"] or ZERO
        billed = m["billed"] or ZERO
        rows.append({
            "period": m["period"], "bills": m["bills"], "units": _num(m["units"] or ZERO),
            "billed": _num(billed), "collected": _num(collected),
            "outstanding": _num(billed - collected),
        })
    debtors = (
        CustomerProfile.objects.annotate(owed=Sum("bills__amount", filter=~Q(bills__status="paid")))
        .filter(owed__gt=0).select_related("user").order_by("-owed")[:10]
    )
    top = (
        CustomerProfile.objects.annotate(total_units=Sum("bills__units_kwh"))
        .filter(total_units__gt=0).select_related("user").order_by("-total_units")[:10]
    )
    return Response({
        "monthly": rows,
        "debtors": [{"name": c.name, "meter_number": c.meter_number, "owed": _num(c.owed)} for c in debtors],
        "top_users": [{"name": c.name, "meter_number": c.meter_number, "units": _num(c.total_units)} for c in top],
    })


@api_view(["GET"])
@permission_classes([IsAdminUser])
def export_csv_api(request):
    response = HttpResponse(content_type="text/csv")
    response["Content-Disposition"] = 'attachment; filename="solarpay_bills.csv"'
    w = csv.writer(response)
    w.writerow(["Customer", "Meter", "Period", "Units kWh", "Rate", "Amount", "Due date", "Status"])
    for b in Bill.objects.select_related("customer__user"):
        w.writerow([b.customer.name, b.customer.meter_number, b.period, b.units_kwh,
                    b.rate, b.amount, b.due_date, b.status])
    return response


@api_view(["GET"])
def forecast_api(request):
    """Admin: forecast for every customer.  Customer: their own forecast."""
    if request.user.is_staff:
        results = sorted(forecast_all(), key=lambda f: f["amount"], reverse=True)
        return Response({
            "period": results[0]["period"] if results else "",
            "total_kwh": round(sum(f["kwh"] for f in results), 1),
            "total_amount": round(sum(f["amount"] for f in results), 2),
            "results": [forecast_json(f) for f in results],
        })
    c = _profile(request)
    f = forecast_customer(c) if c else None
    return Response({"forecast": forecast_json(f) if f else None})


# ---------- contact form (public) and enquiries (administrators) ----------
@api_view(["POST"])
@authentication_classes([])          # public: ignore any old token in the browser
@permission_classes([AllowAny])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def contact_api(request):
    if request.data.get("website"):  # honeypot -> a bot, pretend it worked
        return Response({"detail": "Thank you! Your message has been sent."}, status=201)
    if _too_many_enquiries(request):
        return Response({"detail": "You have sent several messages already. Please try again later."}, status=429)
    form = ContactForm(request.data, request.FILES)
    if not form.is_valid():
        return Response({"errors": _errors(form)}, status=400)
    form.save()
    return Response({"detail": "Thank you! Your message has been sent. We will get back to you soon."}, status=201)


def enquiry_json(m, request):
    return {
        "id": m.id, "full_name": m.full_name, "email": m.email, "phone_number": m.phone_number,
        "company": m.company, "reason": m.reason, "reason_label": m.get_reason_display(),
        "subject": m.subject, "reference": m.reference, "message": m.message,
        "attachment": request.build_absolute_uri(m.attachment.url) if m.attachment else "",
        "urgency": m.urgency, "preferred_contact": m.preferred_contact,
        "status": m.status, "admin_note": m.admin_note, "created_at": m.created_at.isoformat(),
    }


@api_view(["GET"])
@permission_classes([IsAdminUser])
def enquiries_api(request):
    qs = ContactMessage.objects.all()
    status_ = request.GET.get("status", "")
    if status_ in dict(ContactMessage.STATUS_CHOICES):
        qs = qs.filter(status=status_)
    return Response({
        "counts": {k: ContactMessage.objects.filter(status=k).count() for k, _ in ContactMessage.STATUS_CHOICES},
        "items": [enquiry_json(m, request) for m in qs],
    })


@api_view(["PATCH"])
@permission_classes([IsAdminUser])
def enquiry_update_api(request, pk):
    m = get_object_or_404(ContactMessage, pk=pk)
    if request.data.get("status") in dict(ContactMessage.STATUS_CHOICES):
        m.status = request.data["status"]
    if "admin_note" in request.data:
        m.admin_note = request.data["admin_note"]
    m.save()
    return Response(enquiry_json(m, request))
