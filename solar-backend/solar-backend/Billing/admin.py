from django.contrib import admin

from .models import Bill, ContactMessage, CustomerProfile, Forecast, MeterReading, Payment


@admin.register(CustomerProfile)
class CustomerProfileAdmin(admin.ModelAdmin):
    list_display = ("name", "user", "meter_number", "phone_number", "plan", "tariff_per_kwh", "created_at")
    search_fields = ("user__username", "user__first_name", "meter_number", "phone_number")
    list_filter = ("plan",)


@admin.register(MeterReading)
class MeterReadingAdmin(admin.ModelAdmin):
    list_display = ("customer", "reading_date", "previous_reading", "current_reading", "units_used")
    list_filter = ("reading_date",)


@admin.register(Bill)
class BillAdmin(admin.ModelAdmin):
    list_display = ("customer", "period", "units_kwh", "amount", "due_date", "status")
    list_filter = ("status", "period")


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("customer", "bill", "phone_number", "amount", "status", "transaction_id")
    list_filter = ("status",)


@admin.register(Forecast)
class ForecastAdmin(admin.ModelAdmin):
    list_display = ("customer", "period", "predicted_kwh", "predicted_amount", "model_name", "mae", "n_points")
    list_filter = ("model_name", "period")


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ("created_at", "full_name", "email", "reason", "subject", "urgency", "status")
    list_filter = ("status", "reason", "urgency")
    search_fields = ("full_name", "email", "subject", "message", "reference")
    list_editable = ("status",)
    readonly_fields = ("created_at",)
