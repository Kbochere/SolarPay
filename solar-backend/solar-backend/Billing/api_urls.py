from django.urls import path

from . import api_views as v

urlpatterns = [
    path("auth/login/", v.login_api),
    path("auth/register/", v.register_api),
    path("auth/logout/", v.logout_api),
    path("me/", v.me_api),
    path("dashboard/", v.dashboard_api),
    path("customers/", v.customers_api),
    path("readings/", v.readings_api),
    path("bills/", v.bills_api),
    path("bills/open/", v.open_bills_api),
    path("payments/", v.payments_api),
    path("pay/", v.pay_api),
    path("reports/", v.reports_api),
    path("forecast/", v.forecast_api),
    path("reports/export/", v.export_csv_api),
    path("contact/", v.contact_api),
    path("enquiries/", v.enquiries_api),
    path("enquiries/<int:pk>/", v.enquiry_update_api),
]
