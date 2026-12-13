from decimal import Decimal

from django.contrib.auth.models import User
from django.db import models
from django.db.models import Sum


class CustomerProfile(models.Model):
    """A customer account. Customers log in with the linked User."""

    PLAN_CHOICES = [
        ("residential", "Residential"),
        ("commercial", "Commercial"),
        ("industrial", "Industrial"),
    ]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    phone_number = models.CharField(max_length=15)
    address = models.CharField(max_length=200)
    meter_number = models.CharField(max_length=30, unique=True)
    plan = models.CharField(max_length=20, choices=PLAN_CHOICES, default="residential")
    tariff_per_kwh = models.DecimalField(
        max_digits=6, decimal_places=2, default=Decimal("25.00"),
        help_text="Price in KES per kWh",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["user__first_name", "user__username"]

    @property
    def name(self):
        return self.user.get_full_name() or self.user.username

    @property
    def balance(self):
        """Total of all unpaid and overdue bills."""
        total = self.bills.exclude(status="paid").aggregate(s=Sum("amount"))["s"]
        return total or Decimal("0")

    def __str__(self):
        return f"{self.name} ({self.meter_number})"


class MeterReading(models.Model):
    """A meter reading. Units used = this reading minus the previous one."""

    customer = models.ForeignKey(CustomerProfile, on_delete=models.CASCADE, related_name="readings")
    reading_date = models.DateField()
    previous_reading = models.DecimalField(max_digits=12, decimal_places=2, editable=False, default=0)
    current_reading = models.DecimalField(max_digits=12, decimal_places=2)
    units_used = models.DecimalField(max_digits=12, decimal_places=2, editable=False, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-reading_date", "-id"]

    @staticmethod
    def last_reading_value(customer):
        last = customer.readings.first()  # newest first
        return last.current_reading if last else Decimal("0")

    @property
    def is_baseline(self):
        """The customer's first reading only sets the starting point (no units billed)."""
        return self.units_used == 0 and self.previous_reading == self.current_reading

    def save(self, *args, **kwargs):
        if not self.pk:
            if self.customer.readings.exists():
                self.previous_reading = self.last_reading_value(self.customer)
            else:
                # first ever reading: it is the starting point, nothing to bill yet
                self.previous_reading = self.current_reading
        self.units_used = Decimal(self.current_reading) - Decimal(self.previous_reading)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.customer.name} - {self.reading_date} - {self.units_used} kWh"


class Bill(models.Model):
    STATUS_CHOICES = [
        ("unpaid", "Unpaid"),
        ("paid", "Paid"),
        ("overdue", "Overdue"),
    ]

    customer = models.ForeignKey(CustomerProfile, on_delete=models.CASCADE, related_name="bills")
    reading = models.OneToOneField(MeterReading, on_delete=models.SET_NULL, null=True, blank=True)
    period = models.CharField(max_length=20, help_text="e.g. Nov 2026")
    units_kwh = models.DecimalField(max_digits=12, decimal_places=2)
    rate = models.DecimalField(max_digits=6, decimal_places=2, editable=False, default=0)
    amount = models.DecimalField(max_digits=12, decimal_places=2, editable=False, default=0)
    due_date = models.DateField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="unpaid")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def save(self, *args, **kwargs):
        if not self.rate:
            self.rate = self.customer.tariff_per_kwh
        self.amount = (Decimal(self.units_kwh) * Decimal(self.rate)).quantize(Decimal("0.01"))
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.customer.name} - {self.period} - KES {self.amount}"


class Payment(models.Model):
    """An M-Pesa STK push payment for a bill."""

    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("success", "Success"),
        ("failed", "Failed"),
    ]

    bill = models.ForeignKey(Bill, on_delete=models.SET_NULL, null=True, blank=True, related_name="payments")
    customer = models.ForeignKey(CustomerProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name="payments")
    phone_number = models.CharField(max_length=15)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    transaction_id = models.CharField(max_length=100, blank=True, null=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="pending")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.customer} - KES {self.amount} ({self.status})"


class Forecast(models.Model):
    """Predicted usage and bill for a customer's next billing period."""

    customer = models.ForeignKey(CustomerProfile, on_delete=models.CASCADE, related_name="forecasts")
    period = models.CharField(max_length=20)  # e.g. "Jan 2027"
    predicted_kwh = models.DecimalField(max_digits=10, decimal_places=1)
    lower_kwh = models.DecimalField(max_digits=10, decimal_places=1, null=True, blank=True)
    upper_kwh = models.DecimalField(max_digits=10, decimal_places=1, null=True, blank=True)
    predicted_amount = models.DecimalField(max_digits=12, decimal_places=2)
    model_name = models.CharField(max_length=60)
    mae = models.DecimalField(max_digits=10, decimal_places=1, null=True, blank=True)
    n_points = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        unique_together = ("customer", "period")

    def __str__(self):
        return f"{self.customer.name} - {self.period}: {self.predicted_kwh} kWh"


class ContactMessage(models.Model):
    """An enquiry sent from the public contact form on the landing page."""

    REASON_CHOICES = [
        ("billing", "Billing"),
        ("technical", "Technical issue"),
        ("general", "General enquiry"),
        ("complaint", "Complaint"),
        ("other", "Other"),
    ]
    URGENCY_CHOICES = [("low", "Low"), ("normal", "Normal"), ("high", "High")]
    CONTACT_CHOICES = [("email", "Email"), ("phone", "Phone")]
    STATUS_CHOICES = [("new", "New"), ("in_progress", "In progress"), ("resolved", "Resolved")]

    # 1. contact info
    full_name = models.CharField(max_length=120)
    email = models.EmailField()
    phone_number = models.CharField(max_length=20, blank=True)
    company = models.CharField("Company / account ID", max_length=120, blank=True)
    # 2. reason
    reason = models.CharField(max_length=20, choices=REASON_CHOICES, default="general")
    subject = models.CharField(max_length=150)
    reference = models.CharField("Invoice / reference number", max_length=60, blank=True)
    # 3. message
    message = models.TextField(max_length=2000)
    attachment = models.FileField(upload_to="enquiries/%Y/%m/", blank=True)
    # 4. priority and consent
    urgency = models.CharField(max_length=10, choices=URGENCY_CHOICES, default="normal")
    preferred_contact = models.CharField(max_length=10, choices=CONTACT_CHOICES, default="email")
    consent = models.BooleanField(default=False)
    # handled by the administrator
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default="new")
    admin_note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.subject} - {self.full_name}"
