# Backend Phase 6 Report — Division 06 (Booking, Transactions & Documentation)

**Project:** Keystone Real Estate Management Platform  
**Phase:** Backend Phase 6 — Division 06 (`apps.transactions`)  
**Database:** MySQL 8.0 (`keystone_real_estate`) — Single-Company Shared Architecture (`backend/` only; `frontend/` untouched)

---

## 1. Features Implemented

1. **Property Booking Management (`06.1`):** Booking requests, unique auto-generated booking references (`KST-BKG-...`), links to Division 01 listings, Division 02 assets, Division 03 CRM customers/leads/sales records, and Division 05 project units, approval/confirmation workflows, and strict duplicate active booking prevention.
2. **Sales & Purchase Transactions (`06.2`–`06.3`):** Sale (company-owned), purchase (company acquisition), and customer-to-customer (brokered) transactions with controlled status transitions, calculated remaining balances, and full activity history.
3. **Payment Tracking & Receipts (`06.4`):** Idempotent payment recording, employee verification workflow, automatic one-time receipt issuance (`KST-RCP-...`), partial payment calculation, pending/failed payment exclusion, and Division 07 finance-sync preparation.
4. **Agreement & Legal Document Management (`06.5`):** Validated file uploads (`validate_document_file`), strict separation of upload status vs. verification status, document review workflow, append-only `DocumentHistory`, and permission-enforced secure downloads.
5. **Customer KYC & Verification (`06.6`):** 1:1 linkage to existing `crm.CustomerProfile` (no duplicate accounts), identity/address document submission, rejection and resubmission workflow, and automatic masking of sensitive `identity_number` for unauthorized roles.
6. **Controlled Ownership Transfer & Completion (`06.7`):** Atomic, idempotent completion requiring verified full payment, verified legal/agreement document, verified buyer KYC (when buyer is a CRM customer), and buyer/seller confirmations.
7. **Cancellation & Refund Management (`06.8`):** Agreement-based cancellation charge calculation (using stored `cancellation_charge_pct` and `cancellation_charge_fixed`), explicit approval workflow, unit reservation release, partial/full refund tracking preserving original payments, and Division 07 finance readiness.
8. **Customer Transaction Portal:** Strict own-record endpoints for bookings, transactions, payments, permitted document uploads, KYC submission/resubmission, cancellation requests, and refund requests.
9. **Transaction Dashboard & Reports (`06.10`):** Database-aggregated metrics for bookings, transactions, verified payments received, excluded pending payments, outstanding balances, pending/completed refunds, document/KYC verification statuses, and employee/agent performance.

---

## 2. Models Created & Existing Models Reused

### Created Models (`backend/apps/transactions/models.py` — 11 Models)
- `PropertyBooking` (`transactions_booking`)
- `PropertyTransaction` (`transactions_property_transaction`)
- `TransactionPayment` (`transactions_payment`)
- `PaymentReceipt` (`transactions_payment_receipt`)
- `TransactionDocument` (`transactions_document`)
- `DocumentHistory` (`transactions_document_history`)
- `CustomerKYC` (`transactions_customer_kyc`)
- `OwnershipTransfer` (`transactions_ownership_transfer`)
- `CancellationRequest` (`transactions_cancellation_request`)
- `RefundRequest` (`transactions_refund_request`)
- `TransactionActivityLog` (`transactions_activity_log`)

### Reused Existing Models (Zero Duplication)
- `accounts.User` & `accounts.UserDivisionPermission`
- `marketplace.PropertyListing` (Division 01)
- `assets.PropertyAsset`, `assets.PropertyAcquisition`, `assets.AssetStatusHistory`, `assets.FinanceSyncStatus` (Division 02)
- `crm.CustomerProfile`, `crm.Lead`, `crm.SalesRecord` (Division 03)
- `construction.ProjectUnit`, `construction.UnitStatusHistory` (Division 05)

---

## 3. API Endpoints Implemented (`/api/v1/transactions/`)

- **Bookings (`06.1`):** `GET, POST bookings/`, `GET, PATCH, DELETE bookings/{id}/`, `POST bookings/{id}/transition/`
- **Transactions (`06.2`–`06.3`, `06.7`):** `GET, POST transactions/`, `GET, PATCH, DELETE transactions/{id}/`, `POST transactions/{id}/transition/`, `POST transactions/{id}/complete/`, `GET ownership-transfers/`
- **Payments & Receipts (`06.4`):** `GET, POST payments/`, `POST payments/{id}/verify/`, `GET receipts/`
- **Documents (`06.5`):** `GET, POST documents/`, `POST documents/{id}/review/`, `GET documents/{id}/download/`
- **KYC (`06.6`):** `GET kyc/`, `GET kyc/{id}/`, `POST kyc/customer/{customer_id}/submit/`, `POST kyc/{id}/review/`
- **Cancellations & Refunds (`06.8`):** `GET, POST cancellations/`, `POST cancellations/{id}/review/`, `GET, POST refunds/`, `POST refunds/{id}/review/`, `POST refunds/{id}/complete/`
- **History & Reports (`06.9`–`06.10`):** `GET history/`, `GET reports/`
- **Customer Portal:** `GET customer/bookings/`, `GET customer/transactions/`, `GET customer/payments/`, `GET, POST customer/documents/`, `GET, POST customer/kyc/`, `POST customer/cancellations/`, `GET, POST customer/refunds/`

All endpoints are automatically documented in OpenAPI 3.0 at `/api/v1/docs/` and `/api/v1/redoc/`.

---

## 4. Booking & Transaction Workflows

- **Booking Lifecycle:** `draft` → `requested` → `under_review` → `approved` → `confirmed` (or `cancelled` / `expired`). Active booking conflicts (`requested`, `under_review`, `approved`, `confirmed`) for the same `listing`, `asset`, or `project_unit` are blocked inside `transaction.atomic()` with `select_for_update()`. Confirming a booking reserves a linked Division 05 `ProjectUnit` but never marks a sale completed or transfers ownership.
- **Transaction Lifecycle:** `initiated` → `under_verification` → `agreement_pending` → `payment_pending` → `ready_for_completion` (or `disputed` / `cancelled`). Direct status transition to `completed` is blocked; completion is only allowed via `POST /transactions/{id}/complete/`.

---

## 5. Payment & Refund Rules

1. New payments always start `pending` and `is_verified=False`; pending, processing, failed, and cancelled payments never count as received amounts.
2. Only `is_verified=True` and `status in ("successful", "partially_refunded")` non-refund payments count toward `verified_received_amount` and reduce `outstanding_balance`.
3. Duplicate payment submissions are blocked via unique `idempotency_key`; duplicate verifications are blocked via `select_for_update()` and 1:1 `PaymentReceipt`.
4. Refunds are tracked separately in `RefundRequest`, capped by stored-agreement `eligible_refund_amount` and remaining refundable balance on `original_payment`, and update `original_payment.status` to `partially_refunded` or `refunded` while preserving the original payment record.

---

## 6. Document & KYC Security

- File uploads are validated with `validate_document_file` (type and size limits).
- Uploading a document sets `document_status="uploaded"` and `verification_status="pending"`; only employees with `approve` permission on `06.5` can verify or reject documents.
- `GET /documents/{id}/download/` enforces authentication, subsection `06.5` permissions for staff, and strict ownership checks for customers (preventing cross-customer document access).
- KYC endpoints require subsection `06.6` permissions; `identity_number` is masked (`****1234`) unless viewed by Company Admin, a `06.6` approver, or the customer themselves. KYC verification represents internal company document review, not external government verification.

---

## 7. Ownership Transfer & Cross-Division Integration

- **Division 01 (Marketplace):** Completing a `sale` or `customer_to_customer` transaction updates linked `PropertyListing.listing_status` to `sold`.
- **Division 02 (Assets):**
  - Completed `purchase` creates/updates a `company_acquired` `PropertyAsset`, appends `AssetStatusHistory`, and records a `verified_completed` `PropertyAcquisition` (`ready_for_finance`).
  - Completed company `sale` marks linked `PropertyAsset` `disposed` and appends `AssetStatusHistory`.
  - Completed `customer_to_customer` sale **never** creates or mutates a company-owned asset.
- **Division 03 (CRM):** Reuses `CustomerProfile`, `Lead`, and `SalesRecord` (updating `SalesRecord.sale_status` to `handed_over` on booking confirmation / transaction creation).
- **Division 04 (Rentals):** Zero duplication of rental agreements or rental payments.
- **Division 05 (Construction):** Booking confirmation reserves `ProjectUnit` (`reserved`); cancellation releases it (`available`); completed sale marks `ProjectUnit` `sold` with `transaction_reference` and `UnitStatusHistory`.
- **Division 07 (Finance Readiness):** Verified payments (`D06-PAY-...`), completed transactions (`D06-TXN-...`), and completed refunds (`D06-RFD-...`) carry unique `finance_sync_key` and `finance_sync_status="ready_for_finance"`.

---

## 8. Permission Rules

- **Platform Owner / Platform Employees:** Excluded from private company Division 06 records (`403 Forbidden`).
- **Company Admin:** Full company-scope access to subsections `06.1`–`06.10`.
- **Company Employees:** Restricted to granted subsections/actions and `assigned` record scope where configured.
- **Independent Agents:** Forced `assigned` scope (only bookings/transactions assigned to them).
- **Customers / Property Owners:** Blocked from internal endpoints; restricted strictly to their own records via `/api/v1/transactions/customer/...`.

---

## 9. Migrations Applied & Verification Results

- **Incremental Migration Applied:** `transactions.0001_initial` (11 tables, 11 indexes, 12 constraints) applied cleanly to MySQL (`keystone_real_estate`).
- **System Check:** `python manage.py check` → `System check identified no issues (0 silenced).`
- **Automated Tests (`apps.core`, `apps.accounts`, `apps.marketplace`, `apps.assets`, `apps.crm`, `apps.rentals`, `apps.construction`, `apps.transactions`):** All **27/27 tests passed** against MySQL (including all 4 end-to-end Division 06 test suites).

---

## 10. Known Limitations (Intentional Phase 6 Boundaries)

- Live payment gateway integration is intentionally omitted; payments are verified against bank/provider references with idempotency keys.
- External government KYC API integration is intentionally omitted; KYC verification records internal company review.
- Divisions 07–11 remain intact as scaffolds for Phases 7+.
