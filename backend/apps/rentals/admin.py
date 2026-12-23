from django.contrib import admin

from apps.rentals.models import (
    LandlordDocument,
    LandlordProfile,
    LandlordSettlement,
    LeaseRenewalRequest,
    RentCharge,
    RentPayment,
    RentReceipt,
    RentSchedule,
    RentalAgreement,
    RentalAgreementHistory,
    RentalApplication,
    RentalExpense,
    RentalMaintenanceRequest,
    RentalProperty,
    SecurityDeposit,
    SecurityDepositTransaction,
    TenantDocument,
    TenantProfile,
)

for model in (
    LandlordProfile,
    LandlordDocument,
    TenantProfile,
    TenantDocument,
    RentalProperty,
    RentalApplication,
    RentalAgreement,
    RentalAgreementHistory,
    RentSchedule,
    RentCharge,
    RentPayment,
    RentReceipt,
    SecurityDeposit,
    SecurityDepositTransaction,
    LeaseRenewalRequest,
    RentalMaintenanceRequest,
    LandlordSettlement,
    RentalExpense,
):
    admin.site.register(model)
