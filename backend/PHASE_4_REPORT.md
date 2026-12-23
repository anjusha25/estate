# Backend Phase 4 Report — Division 04 (Rental, Lease & Tenant Management)

**Project:** Keystone Real Estate Management Platform  
**Phase:** Backend Phase 4 — Division 04 (`apps.rentals`)  
**Database:** MySQL 8.0.46 (`keystone_real_estate`) — Single-Company Shared Architecture (`backend/` only; `frontend/` untouched)

---

## 1. Division 04 Architecture & Implemented Models (18 Models)

All models live inside `backend/apps/rentals/models.py` with business logic isolated in `backend/apps/rentals/services.py`:

- **Landlord & Tenant Management:** `LandlordProfile`, `LandlordDocument`, `TenantProfile`, `TenantDocument` — linked 1:1 (optional) to existing `accounts.User` and `crm.CustomerProfile` without duplicating auth accounts; sensitive ID and bank details are automatically masked for unauthorized roles.
- **Rental Property Management:** `RentalProperty` — linked 1:1 (optional) to Division 01 `PropertyListing` and Division 02 `PropertyAsset` preventing duplicate property records, with explicit `is_company_owned` separation.
- **Applications & Agreements:** `RentalApplication`, `RentalAgreement`, `RentalAgreementHistory`, `LeaseRenewalRequest` — approving an application never auto-creates an active lease; agreement activation requires explicit approval and triggers cross-division updates.
- **Rent Collection:** `RentSchedule` (unique `(agreement, billing_period)`), `RentCharge`, `RentPayment` (idempotent via `idempotency_key`), `RentReceipt` (auto-issued on completed payments).
- **Security Deposits:** `SecurityDeposit` (1:1 per agreement) and `SecurityDepositTransaction` (`receipt`, `deduction` with mandatory reason, `refund`) strictly separated from rental revenue.
- **Maintenance, Settlements & Expenses:** `RentalMaintenanceRequest` (synced 1:1 to Division 02 `AssetMaintenanceRecord` when linked to an asset), `LandlordSettlement` (unique `(agreement, settlement_period)`), and `RentalExpense`.

---

## 2. API Endpoints (`/api/v1/rentals/`)

- `GET, POST /api/v1/rentals/properties/` & `GET, PATCH, DELETE /api/v1/rentals/properties/{id}/`
- `GET, POST /api/v1/rentals/landlords/` & `GET, PATCH, DELETE /api/v1/rentals/landlords/{id}/`
- `GET, POST /api/v1/rentals/tenants/` & `GET, PATCH, DELETE /api/v1/rentals/tenants/{id}/`
- `GET, POST /api/v1/rentals/applications/` & `POST /api/v1/rentals/applications/{id}/review/`
- `GET, POST /api/v1/rentals/agreements/` (supports `?status=` and `?expiring_within_days=`), `GET, PATCH, DELETE /api/v1/rentals/agreements/{id}/`, `POST /api/v1/rentals/agreements/{id}/transition/`
- `GET, POST /api/v1/rentals/rent-schedules/`
- `GET, POST /api/v1/rentals/charges/`
- `GET, POST /api/v1/rentals/payments/`
- `GET /api/v1/rentals/receipts/`
- `GET, POST /api/v1/rentals/deposits/` & `POST /api/v1/rentals/deposits/{id}/transactions/`
- `GET, POST /api/v1/rentals/renewals/` & `POST /api/v1/rentals/renewals/{id}/approve/`
- `GET, POST /api/v1/rentals/maintenance/` & `GET, PATCH, DELETE /api/v1/rentals/maintenance/{id}/`
- `GET, POST /api/v1/rentals/settlements/` & `POST /api/v1/rentals/settlements/{id}/mark-paid/`
- `GET, POST /api/v1/rentals/expenses/`
- `GET /api/v1/rentals/reports/`

All endpoints are automatically documented in OpenAPI 3.0 at `/api/v1/docs/` and `/api/v1/redoc/`.

---

## 3. Financial, Deposit & Landlord Settlement Rules Implemented

1. **Pending & Failed Payments Excluded:** Only `status="completed"` non-refund payments update `RentCharge.amount_paid` and received totals.
2. **Partial Payments & Refunds:** Multiple payments allocate cleanly toward a charge (`partially_paid` → `paid`), issuing a `RentReceipt` per completed payment; refunds are tracked separately via `is_refund=True` and `amount_refunded`.
3. **Security Deposits Isolated:** Held in `SecurityDeposit` / `SecurityDepositTransaction` (`balance = amount_received - total_deductions - amount_refunded`) and excluded from company rental revenue.
4. **Landlord Settlements:** Calculated from actual completed rent collected for the settlement period using the agreement's exact `management_fee_pct`, minus authorized maintenance/other deductions (`landlord_payable_amount = rent_collected - management_fee - maintenance_deductions - other_deductions`). Cannot be marked `paid` without a recorded `payment_reference` and `settlement_date`.
5. **Company Revenue Separation:** `/api/v1/rentals/reports/` computes `company_rental_revenue = company_owned_rent_received + management_fees_earned`, keeping landlord-owned rent funds and security deposits strictly separate.

---

## 4. Cross-Division Integration & Future Finance Readiness

- **Division 01 (Marketplace):** Activating a rental agreement updates linked `PropertyListing.listing_status` to `rented` (removing it from public availability) without exposing private tenant/landlord data.
- **Division 02 (Assets):** Activating/terminating a lease updates linked `PropertyAsset.asset_status` (`occupied` / `vacant`) and appends `AssetStatusHistory` without altering `ownership_type`. Rental maintenance requests mirror 1:1 to `AssetMaintenanceRecord`.
- **Division 03 (CRM):** `RentalApplication` retains `source_enquiry` and `source_lead` references; `LandlordProfile` and `TenantProfile` link to `CustomerProfile`.
- **Division 07 (Future Finance):** `RentCharge` (`finance_sync_key`), `RentPayment`, `SecurityDeposit`, `RentalMaintenanceRequest`, `LandlordSettlement`, and `RentalExpense` all carry `finance_sync_status` (`not_ready` → `ready_for_finance` → `synced`) to guarantee deduplicated accounting sync when Division 07 is implemented.

---

## 5. Database Migration & Verification Results

- **Incremental Migration Applied:** `rentals.0001_initial` (18 tables, unique constraints `uq_rent_schedule_agreement_period`, `uq_landlord_settlement_agreement_period`, and 5 composite indexes) applied cleanly to MySQL 8.0.46 without resetting existing data.
- **System Check:** `python manage.py check` → `System check identified no issues (0 silenced).`
- **Full Test Suite (`apps.core`, `apps.accounts`, `apps.marketplace`, `apps.assets`, `apps.crm`, `apps.rentals`):** All **18/18 tests passed** against MySQL 8.0.46.

---

## 6. Known Limitations (Intentional Phase 4 Boundaries)

- Live payment gateway integration is intentionally omitted; payments are recorded with transaction references and idempotency keys.
- Automated background cron scheduling for monthly rent generation or expiry email alerts will be configured during deployment/Phase 7+.
- Divisions 05–11 remain intact as scaffolds for Phases 5+.
