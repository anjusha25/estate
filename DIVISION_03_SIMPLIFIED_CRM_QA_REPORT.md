# DIVISION 03 — SIMPLIFIED CRM & CUSTOMER MANAGEMENT QA REPORT
## Keystone Real Estate Management Platform

**Date:** 2026-12-22  
**Architecture:** Single-Company Shared System with 6-Role RBAC  
**Currency:** Indian Rupees (`₹` / `INR` / `en-IN`)  
**Workflow:** `Customer Enquiry (incl. Sales Support) → Review → Approval → Customer Management`

---

## 1. Previous Structure vs. New Simplified Structure

| Aspect | Previous Division 03 | New Simplified Division 03 |
|---|---|---|
| Main Sections | Lead Management, Sales Pipeline, Follow-ups, Site Visits, Sales Support, CRM Reports, Customers | **1. Enquiry Management** and **2. Customer Management** ONLY |
| Workflow | Complex multi-stage leads & pipeline | `New → Under Review → Approved → Customer` (or `Rejected` with reason, NO customer created) |
| Sales Support | Independent concept | Routed directly into **Enquiry Management** (`enquiry_source = 'sales_support'`, endpoint `POST /api/v1/crm/enquiries/support/`) |
| Duplicate Prevention | Manual | Atomic email + mobile matching in `approve_enquiry()`; links to existing `CustomerProfile` instead of duplicating |

---

## 2. Removed Modules & Endpoints
Removed from frontend navigation, UI, and backend `/api/v1/crm/` URL routing (all now return **`404 Not Found`**):
- `/api/v1/crm/leads/` — Lead Management
- `/api/v1/crm/pipeline/` — Sales Pipeline
- `/api/v1/crm/follow-ups/` — Follow-up Management
- `/api/v1/crm/site-visits/` — Site Visit Management
- `/api/v1/crm/sales/` — Sales Support / Sales Records module
- `/api/v1/crm/reports/` — CRM Reports module

*(Legacy FK-referenced tables remain safely intact in MySQL solely so Divisions 01, 04, 05, 06, 07, and 08 foreign keys never break and historical records are preserved.)*

---

## 3. Files Changed
### Backend (`backend/`)
- [models.py](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/backend/apps/crm/models.py) — Added `CRMEnquiry`, `CRMEnquiryStatusHistory`, `CRMEnquiryStatus`, `CRMEnquirySource`, `CRMEnquiryPurpose`, `PreferredContactMethod` (reusing central `CustomerProfile`).
- [services.py](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/backend/apps/crm/services.py) — Added `find_matching_customer()`, `move_enquiry_under_review()`, atomic `approve_enquiry()` (creates or links customer without duplicates), and `reject_enquiry()` (mandatory reason, never creates customer).
- [serializers.py](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/backend/apps/crm/serializers.py) — Added `CRMEnquirySerializer`, `CRMEnquiryReviewSerializer`, `CRMEnquiryStatusHistorySerializer`, and added `approved_enquiries` + `linked_enquiries_count` to `CustomerProfileSerializer`.
- [views.py](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/backend/apps/crm/views.py) & [urls.py](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/backend/apps/crm/urls.py) — Exposed ONLY Enquiry Management and Customer Management endpoints.
- [constants.py](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/backend/apps/accounts/constants.py) — Simplified Division `03` subsections to `03.1 Customer Management` and `03.3 Enquiry Management`.
- [tests.py](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/backend/apps/crm/tests.py) & [tests_qa_e2e.py](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/backend/apps/core/tests_qa_e2e.py) — Updated tests for simplified workflow and 404 checks on removed routes.

### Frontend (`frontend/`)
- [divisions.ts](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/frontend/src/constants/divisions.ts) — Simplified Division 03 to **Enquiry Management** and **Customer Management**.
- [platformApiService.ts](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/frontend/src/services/platformApiService.ts) — Added `listEnquiries`, `createEnquiry`, `createSupportEnquiry`, `updateEnquiry`, `reviewEnquiry`, `listCustomers`, `getCustomer`, `updateCustomer`.
- [Division03CrmPage.tsx](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/frontend/src/pages/divisions/Division03CrmPage.tsx) — Rebuilt with live MySQL-backed **Enquiry Management** and **Customer Management** ONLY (zero dummy data, INR formatting, full search/filter/pagination, atomic review/approval/rejection, linked enquiry history on Customer profile).

---

## 4. Database Migration
- **Applied:** `crm.0002_crmenquiry_crmenquirystatushistory_and_more` (**OK**).
- `CustomerProfile` (`crm_customer_profile`) reused unchanged; all existing customer, rental, construction, transaction, and finance records preserved.

---

## 5. Verification & Live Server Status
| Check | Result | Status |
|---|---|---|
| Django System Check (`manage.py check`) | `0 issues` | **PASS** |
| Migration Drift Check (`makemigrations --check --dry-run`) | `No changes detected` | **PASS** |
| CRM + E2E Backend Tests (`manage.py test apps.crm apps.core.tests_qa_e2e`) | **6 / 6 passed (`OK`, 57.208s)** | **PASS** |
| Frontend Lint (`npm run lint`) | `0 errors` | **PASS** |
| Frontend Unit Tests (`npm run test`) | **4 / 4 passed** | **PASS** |
| Frontend Production Build (`npm run build`) | `2443 modules transformed`, built in `9.56s` | **PASS** |
| Live Frontend Server | `http://localhost:5173` (`200 OK`) | **PASS** |
| Live `/api/v1/crm/enquiries/` & `/api/v1/crm/customers/` | **`200 OK`** | **PASS** |
| Removed `/api/v1/crm/leads/` & `/api/v1/crm/pipeline/` | **`404 Not Found`** | **PASS** |
| MySQL Connection Status | Connected (`keystone_real_estate`, `127.0.0.1:3306`) | **PASS** |
