"""Large demo data set for testing the forecasts: many customers with long monthly history.

Usage:
    python manage.py seed_large                      # 50 customers, 24 months
    python manage.py seed_large --customers 100 --months 36
    python manage.py seed_large --seed 7             # different random data

Every customer gets a realistic usage pattern (plan size, yearly season, trend, noise)
and a payment habit (good / average / late payer).  Customers are named cust001, cust002 ...
and all use the password  customer123.  Running it again adds nothing already created.
"""
import math
import random
from datetime import date, timedelta
from decimal import Decimal

from django.contrib.auth.hashers import make_password
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.utils import timezone

from Billing.models import Bill, CustomerProfile, MeterReading, Payment

FIRST = ["Grace", "Peter", "Mary", "John", "Faith", "James", "Joyce", "David", "Esther", "Samuel",
         "Lucy", "Daniel", "Ann", "Joseph", "Mercy", "Brian", "Sharon", "Kevin", "Naomi", "Victor",
         "Cynthia", "Dennis", "Irene", "Collins", "Beatrice", "Allan", "Winnie", "Martin", "Eunice", "Felix"]
LAST = ["Wanjiku", "Otieno", "Mwangi", "Achieng", "Kiptoo", "Njoroge", "Wafula", "Chebet", "Odhiambo", "Kamau",
        "Muthoni", "Omondi", "Cheruiyot", "Wekesa", "Nyambura", "Kariuki", "Atieno", "Mutua", "Jeptoo", "Barasa"]
TOWNS = ["Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret", "Thika", "Nyeri", "Machakos", "Kisii", "Malindi",
         "Naivasha", "Kakamega", "Embu", "Kitale", "Garissa"]
PLANS = [("residential", 0.70, (120, 450), "24.00"),
         ("commercial", 0.20, (500, 1500), "21.50"),
         ("industrial", 0.10, (2000, 6000), "19.00")]
HABITS = [("good", 0.50, 0.96), ("average", 0.35, 0.80), ("late", 0.15, 0.50)]  # name, share, chance a bill is paid


def month_start(today, back):
    """First day of the month `back` months before today's month."""
    idx = today.year * 12 + (today.month - 1) - back
    return date(idx // 12, idx % 12 + 1, 1)


def pick(rng, options):
    r, acc = rng.random(), 0.0
    for opt in options:
        acc += opt[1]
        if r <= acc:
            return opt
    return options[-1]


class Command(BaseCommand):
    help = "Create many demo customers with long monthly history (for testing forecasts)"

    def add_arguments(self, parser):
        parser.add_argument("--customers", type=int, default=50)
        parser.add_argument("--months", type=int, default=24)
        parser.add_argument("--seed", type=int, default=42)

    def handle(self, *args, **opts):
        n_customers, months, rng = opts["customers"], opts["months"], random.Random(opts["seed"])
        if not User.objects.filter(username="admin").exists():
            User.objects.create_superuser("admin", "admin@solarpay.local", "admin12345")

        today = timezone.localdate()
        password = make_password("customer123")  # hash once, reuse for everyone (fast)
        created = 0

        for i in range(1, n_customers + 1):
            username = f"cust{i:03d}"
            if User.objects.filter(username=username).exists():
                continue
            first, last = rng.choice(FIRST), rng.choice(LAST)
            plan, _, (lo, hi), tariff = pick(rng, PLANS)
            habit, _, p_paid = pick(rng, HABITS)

            user = User.objects.create(username=username, first_name=first, last_name=last,
                                       email=f"{username}@example.com", password=password)
            phone = "07" + rng.choice(["11", "12", "22", "33", "45", "70", "90"]) + f"{rng.randint(0, 999999):06d}"
            customer = CustomerProfile.objects.create(
                user=user, phone_number=phone, address=rng.choice(TOWNS), meter_number=f"MTR-{2000 + i}",
                plan=plan, tariff_per_kwh=Decimal(tariff),
            )

            # usage pattern: base level, yearly season, slow trend, random noise
            base = rng.uniform(lo, hi)
            season = rng.choice([0.0, 0.08, 0.15, 0.25, 0.35])
            phase = rng.uniform(0, 2 * math.pi)
            trend = rng.uniform(-0.01, 0.02)  # per month
            noise = rng.uniform(0.04, 0.12)

            meter = Decimal(rng.randint(500, 5000))
            start = month_start(today, months)  # starting (baseline) reading one month earlier
            MeterReading.objects.create(customer=customer, reading_date=start.replace(day=7), current_reading=meter)

            for k in range(months, 0, -1):  # oldest first, last reading = last month
                first_day = month_start(today, k - 1)
                when = first_day.replace(day=7)
                m = months - k
                kwh = base * (1 + trend * m) * (1 + season * math.sin(2 * math.pi * m / 12 + phase))
                kwh = max(5.0, rng.gauss(kwh, noise * base))
                meter += Decimal(str(round(kwh, 2)))
                reading = MeterReading.objects.create(customer=customer, reading_date=when, current_reading=meter)

                age = k  # months ago
                paid = rng.random() < (p_paid if age > 1 else p_paid * 0.55)
                bill = Bill.objects.create(
                    customer=customer, reading=reading, period=when.strftime("%b %Y"),
                    units_kwh=reading.units_used, due_date=when + timedelta(days=14),
                    status="paid" if paid else "unpaid",
                )
                billed_at = timezone.make_aware(
                    timezone.datetime(when.year, when.month, when.day, 9, 0)) + timedelta(days=1)
                Bill.objects.filter(pk=bill.pk).update(created_at=billed_at)
                if paid:
                    delay = rng.randint(1, 5) if habit == "good" else rng.randint(2, 14) if habit == "average" else rng.randint(8, 30)
                    pay = Payment.objects.create(
                        bill=bill, customer=customer, phone_number="254" + phone[1:], amount=bill.amount,
                        status="success", transaction_id=f"DEMO{customer.pk:03d}{k:02d}{rng.randint(100, 999)}",
                    )
                    Payment.objects.filter(pk=pay.pk).update(created_at=min(billed_at + timedelta(days=delay), timezone.now()))
            created += 1

        self.stdout.write(self.style.SUCCESS(f"Created {created} customers with {months} months of history."))
        self.stdout.write("Admin:     admin / admin12345")
        self.stdout.write("Customers: cust001 ... cust%03d / customer123" % n_customers)
        self.stdout.write("Now run:   python manage.py run_forecast")