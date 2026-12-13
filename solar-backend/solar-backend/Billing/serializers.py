from rest_framework import serializers

from .models import Bill, CustomerProfile, MeterReading, Payment


class CustomerSerializer(serializers.ModelSerializer):
    name = serializers.ReadOnlyField()
    balance = serializers.ReadOnlyField()

    class Meta:
        model = CustomerProfile
        fields = ["id", "name", "phone_number", "address", "meter_number",
                  "plan", "tariff_per_kwh", "balance"]


class MeterReadingSerializer(serializers.ModelSerializer):
    class Meta:
        model = MeterReading
        fields = "__all__"


class BillSerializer(serializers.ModelSerializer):
    class Meta:
        model = Bill
        fields = "__all__"


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = "__all__"