from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register(r"customers", views.CustomerViewSet)
router.register(r"readings", views.MeterReadingViewSet)
router.register(r"bills", views.BillViewSet)
router.register(r"payments", views.PaymentViewSet)

urlpatterns = [
    # public
    path("", views.index, name="index"),
    path("login/", views.userlogin, name="login"),
    path("register/", views.register, name="register"),
    path("contact/", views.contact_submit, name="contact"),
    path("logout/", views.logout_view, name="logout"),
    # both roles (shows the right dashboard)
    path("dashboard/", views.dashboard, name="dashboard"),
    path("profile/", views.profile, name="profile"),
    # customer pages
    path("my_bills/", views.my_bills, name="my_bills"),
    path("usage/", views.usage, name="usage"),
    path("make_payment/", views.make_payment, name="make_payment"),
    path("mpesa-callback/", views.mpesa_callback, name="mpesa_callback"),
    # administrator pages
    path("customers/", views.customers, name="customers"),
    path("add_customer/", views.add_customer, name="add_customer"),
    path("record_reading/", views.record_reading, name="record_reading"),
    path("bills/", views.bills, name="bills"),
    path("payments/", views.payments, name="payments"),
    path("reports/", views.reports, name="reports"),
    path("forecast/", views.forecast_page, name="forecast"),
    path("enquiries/", views.enquiries, name="enquiries"),
    path("reports/export/", views.export_bills_csv, name="export_bills"),
    # JSON API for the React front-end
    path("api/v1/", include("Billing.api_urls")),
    # REST API (admin browsable)
    path("api/", include(router.urls)),
]
