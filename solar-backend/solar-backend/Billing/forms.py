from datetime import timedelta
from decimal import Decimal

from django import forms
from django.contrib.auth.models import User

from .models import ContactMessage, CustomerProfile, MeterReading


class BootstrapMixin:
    """Adds Bootstrap 5 classes to every widget."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        for field in self.fields.values():
            widget = field.widget
            if isinstance(widget, forms.CheckboxInput):
                css = "form-check-input"
            elif isinstance(widget, (forms.Select, forms.SelectMultiple)):
                css = "form-select"
            else:
                css = "form-control"
            widget.attrs["class"] = (widget.attrs.get("class", "") + " " + css).strip()


class CustomerCreateForm(BootstrapMixin, forms.ModelForm):
    """Admin creates the login (User) and the customer profile together."""

    username = forms.CharField(max_length=150)
    password = forms.CharField(widget=forms.PasswordInput, min_length=6)
    first_name = forms.CharField(max_length=150)
    last_name = forms.CharField(max_length=150, required=False)
    email = forms.EmailField(required=False)

    class Meta:
        model = CustomerProfile
        fields = ["phone_number", "address", "meter_number", "plan", "tariff_per_kwh"]

    field_order = [
        "username", "password", "first_name", "last_name", "email",
        "phone_number", "address", "meter_number", "plan", "tariff_per_kwh",
    ]

    def clean_username(self):
        username = self.cleaned_data["username"]
        if User.objects.filter(username=username).exists():
            raise forms.ValidationError("That username is taken.")
        return username

    def save(self, commit=True):
        user = User.objects.create_user(
            username=self.cleaned_data["username"],
            password=self.cleaned_data["password"],
            first_name=self.cleaned_data["first_name"],
            last_name=self.cleaned_data.get("last_name", ""),
            email=self.cleaned_data.get("email", ""),
        )
        profile = super().save(commit=False)
        profile.user = user
        profile.save()
        return profile


class RecordReadingForm(BootstrapMixin, forms.ModelForm):
    reading_date = forms.DateField(widget=forms.DateInput(attrs={"type": "date"}))
    create_bill = forms.BooleanField(
        required=False, initial=True,
        label="Generate the bill from this reading (due in 14 days)",
    )

    class Meta:
        model = MeterReading
        fields = ["customer", "reading_date", "current_reading"]

    def clean(self):
        data = super().clean()
        customer, current = data.get("customer"), data.get("current_reading")
        if customer and current is not None:
            previous = MeterReading.last_reading_value(customer)
            if Decimal(current) < previous:
                raise forms.ValidationError(
                    f"The reading cannot be lower than the previous one ({previous})."
                )
        return data

    @staticmethod
    def due_date_for(reading_date):
        return reading_date + timedelta(days=14)


class RegisterForm(BootstrapMixin, forms.ModelForm):
    """A customer creates their own account (login + profile) and goes straight to the dashboard."""

    username = forms.CharField(max_length=150)
    password = forms.CharField(widget=forms.PasswordInput, min_length=6)
    confirm_password = forms.CharField(widget=forms.PasswordInput, label="Confirm password", required=False)
    first_name = forms.CharField(max_length=150)
    last_name = forms.CharField(max_length=150, required=False)
    email = forms.EmailField(required=False)

    class Meta:
        model = CustomerProfile
        fields = ["phone_number", "address", "meter_number", "plan"]

    field_order = [
        "first_name", "last_name", "username", "email", "password", "confirm_password",
        "phone_number", "address", "meter_number", "plan",
    ]

    def clean_username(self):
        username = self.cleaned_data["username"]
        if User.objects.filter(username__iexact=username).exists():
            raise forms.ValidationError("That username is taken.")
        return username

    def clean(self):
        data = super().clean()
        # the API sends only "password"; the web form also sends "confirm_password"
        if "confirm_password" in self.data and data.get("password") != data.get("confirm_password"):
            self.add_error("confirm_password", "The passwords do not match.")
        return data

    def save(self, commit=True):
        user = User.objects.create_user(
            username=self.cleaned_data["username"],
            password=self.cleaned_data["password"],
            first_name=self.cleaned_data["first_name"],
            last_name=self.cleaned_data.get("last_name", ""),
            email=self.cleaned_data.get("email", ""),
        )
        profile = super().save(commit=False)
        profile.user = user
        profile.save()
        return profile


class ContactForm(BootstrapMixin, forms.ModelForm):
    """Public contact form. Required: name, email, reason, subject, message, consent."""

    # honeypot: hidden from people, bots fill it in
    website = forms.CharField(
        required=False, label="Website",
        widget=forms.TextInput(attrs={"tabindex": "-1", "autocomplete": "off"}),
    )
    consent = forms.BooleanField(
        required=True, label="I agree to be contacted about this enquiry",
        error_messages={"required": "Please tick this box so we can contact you."},
    )

    ALLOWED_FILES = (".pdf", ".png", ".jpg", ".jpeg")
    MAX_FILE_MB = 5

    class Meta:
        model = ContactMessage
        fields = [
            "full_name", "email", "phone_number", "company",
            "reason", "subject", "reference",
            "message", "attachment",
            "urgency", "preferred_contact", "consent",
        ]
        widgets = {
            "message": forms.Textarea(attrs={"rows": 5, "maxlength": 2000}),
            "attachment": forms.ClearableFileInput(attrs={"accept": ".pdf,.png,.jpg,.jpeg"}),
            "phone_number": forms.TextInput(attrs={"placeholder": "07XXXXXXXX"}),
        }
        help_texts = {"attachment": "Optional. PDF, PNG or JPG, up to 5 MB."}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["full_name"].label = "Full name"
        self.fields["message"].label = "Message"
        self.fields["preferred_contact"].label = "Preferred contact method"
        self.fields["urgency"].label = "Urgency"

    def clean_message(self):
        text = self.cleaned_data["message"].strip()
        if len(text) < 10:
            raise forms.ValidationError("Please write at least 10 characters.")
        return text

    def clean_attachment(self):
        f = self.cleaned_data.get("attachment")
        if f and hasattr(f, "size"):
            name = f.name.lower()
            if not name.endswith(self.ALLOWED_FILES):
                raise forms.ValidationError("Only PDF, PNG or JPG files are allowed.")
            if f.size > self.MAX_FILE_MB * 1024 * 1024:
                raise forms.ValidationError(f"The file must be smaller than {self.MAX_FILE_MB} MB.")
        return f

    def clean(self):
        data = super().clean()
        if data.get("preferred_contact") == "phone" and not data.get("phone_number"):
            self.add_error("phone_number", "Please give a phone number if you prefer a phone call.")
        return data
