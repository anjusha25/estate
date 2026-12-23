# DIVISION 02 — UNIFIED PROPERTY & ASSET MANAGEMENT QA REPORT
## Keystone Real Estate Management Platform

**Date:** 2026-12-22  
**Architecture:** Single-Company Shared System with 6-Role RBAC  
**Currency:** Indian Rupees (`₹` / `INR` / `en-IN`)  
**Principle:** **ONE DIVISION → ONE PROPERTY PORTFOLIO → ONE CENTRAL ASSET RECORD → ALL PROPERTY INFORMATION IN ONE PLACE**

---

## 1. Previous Structure vs. New Unified Structure

| Aspect | Previous Structure | New Unified Structure |
|---|---|---|
| Sidebar / Navigation Subsections | 3 separate subsections (`Portfolio Assets`, `Company Approvals`, `Valuations`) | **1 single item:** `Property & Asset Management → Property Portfolio` |
| Frontend Page (`Division02AssetsPage.tsx`) | Multi-tab Redux mock-backed page | Single MySQL-backed **Property Portfolio** page with inline Portfolio Report panel & CSV export |
| Add / Edit Asset | Split forms across separate tabs | **Single unified Add / Edit Asset form** with expandable panels (Basic Info, Ownership & Acquisition, Valuation, Documents, Maintenance & Expenses) |
| Asset Detail Profile | Basic overview only | **One complete Asset Detail Profile** fetched by Asset ID with internal tabs (`Overview`, `Ownership & Acquisition`, `Valuation History`, `Documents`, `Maintenance History`, `Expenses`, `Activity History`) |
| Portfolio Reports | Separate module / tab | Integrated **Portfolio Report** collapsible panel + downloadable **CSV export** (`?export=csv`) inside Property Portfolio |

---

## 2. Files Changed

### Frontend (`frontend/`)
- [divisions.ts](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/frontend/src/constants/divisions.ts) — Simplified Division 02 to a single subsection: `Property Portfolio`.
- [platformApiService.ts](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/frontend/src/services/platformApiService.ts) — Added complete typed Division 02 API methods (`listAssets`, `getAssetProfile`, `createAsset`, `updateAsset`, `updateAssetStatus`, `createAcquisition`, `verifyAcquisition`, `createValuation`, `uploadDocument`, `verifyDocument`, `createMaintenance`, `updateMaintenance`, `getReport`, `exportPortfolioCsv`).
- [Division02AssetsPage.tsx](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/frontend/src/pages/divisions/Division02AssetsPage.tsx) — Completely rebuilt as the single unified Property Portfolio connected live to MySQL-backed Django APIs with zero dummy data and INR (`₹`) formatting.

### Backend (`backend/`)
- [serializers.py](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/backend/apps/assets/serializers.py):
  - Added duplicate asset prevention on `PropertyAssetSerializer.validate()` (checks case-insensitive `title` + `location` + `city`).
  - Added live computed summary fields (`paid_maintenance_total`, `pending_maintenance_total`, `documents_count`, `valuations_count`, `maintenance_count`, `acquisitions_count`).
  - Added `PropertyAssetDetailSerializer` returning nested `acquisitions`, `valuations`, `documents`, `maintenance_records`, and `status_history` under one central Asset ID.
- [views.py](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/backend/apps/assets/views.py):
  - Updated `PropertyAssetDetailView` to use `PropertyAssetDetailSerializer` on `GET` (with `prefetch_related` for all child records).
  - Enhanced `AssetPortfolioReportView` with `category_group`, `city`, `asset_status`, `date_from`, `date_to` filters, `currency: "INR"`, `available_properties`, `occupied_properties`, `by_category_group`, `by_city`, `by_status`, and real CSV export via `?export=csv`.
- [tests.py](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/backend/apps/assets/tests.py) — Added assertions for unified detail profile, duplicate asset prevention, grouped portfolio report fields, and CSV export.

---

## 3. Database Models & Migrations
- **Zero destructive migrations required.** All existing MySQL tables and cross-division foreign keys are preserved cleanly:
  - `assets_property_asset` (central master asset table with unique auto-generated `KST-AST-...` `reference_number`)
  - `assets_property_acquisition` (FK `asset`)
  - `assets_property_valuation` (FK `asset`)
  - `assets_document` (FK `asset`)
  - `assets_maintenance_record` (FK `asset`)
  - `assets_status_history` (FK `asset`)
- `manage.py makemigrations --check --dry-run`: **No changes detected**.

---

## 4. API Endpoints (`/api/v1/assets/`)
- `GET/POST /api/v1/assets/portfolio/` — List (search, filter, sort, paginate) & register asset (duplicate-checked)
- `GET/PATCH/DELETE /api/v1/assets/portfolio/<pk>/` — Complete unified Asset Profile (all nested records) & update/soft-delete
- `PATCH /api/v1/assets/portfolio/<pk>/status/` — Status change with audit history
- `GET/POST /api/v1/assets/acquisitions/` & `POST /api/v1/assets/acquisitions/<pk>/verify/`
- `GET/POST /api/v1/assets/valuations/`
- `GET/POST /api/v1/assets/documents/` & `PATCH /api/v1/assets/documents/<pk>/verify/`
- `GET/POST /api/v1/assets/maintenance/` & `GET/PATCH/DELETE /api/v1/assets/maintenance/<pk>/`
- `GET /api/v1/assets/history/`
- `GET /api/v1/assets/reports/` (supports filters + `?export=csv` downloadable INR CSV)

---

## 5. Cross-Division Integration Status
- **Division 01 (Marketplace):** Separate from company-owned assets; listings do not auto-create assets.
- **Division 03–06 (CRM, Rentals, Construction, Transactions):** All existing foreign keys and references preserved unchanged.
- **Division 07 (Finance):** Paid vs. pending maintenance expenses are strictly separated; marking a bill `paid` sets `finance_sync_status = ready_for_finance`.
- **Removed Divisions 08 & 10:** Not recreated; remain removed (`404`).

---

## 6. Bug Identified & Fixed During QA
- **DRF `?format=csv` Content Negotiation (`404 Not Found`):**
  - During `apps.assets` automated testing, DRF intercepted `?format=csv` before the view executed because no CSV renderer was registered.
  - **Fix:** Switched query parameter to `?export=csv` in `apps/assets/views.py`, `frontend/src/services/platformApiService.ts`, and `apps/assets/tests.py`. Verified `200 OK` with `text/csv` response.

---

## 7. Verification & Live Server Status
| Check | Result | Status |
|---|---|---|
| Django System Check (`manage.py check`) | `0 issues` | **PASS** |
| Migration Drift Check (`makemigrations --check --dry-run`) | `No changes detected` | **PASS** |
| Division 02 Automated Tests (`manage.py test apps.assets`) | **2 / 2 passed (`OK`, 7.593s)** | **PASS** |
| Frontend Lint (`npm run lint`) | `0 errors` | **PASS** |
| Frontend Unit Tests (`npm run test`) | **4 / 4 passed** | **PASS** |
| Frontend Production Build (`npm run build`) | `2443 modules transformed`, built in `10.07s` | **PASS** |
| Live Frontend Server | `http://localhost:5173` (`200 OK`) | **PASS** |
| Live Backend Server | `http://127.0.0.1:8000/api/v1/docs/` (`200 OK`) | **PASS** |
| Live Authenticated Division 02 Endpoints | `/portfolio/`, `/reports/`, `/reports/?export=csv` (`200 OK`) | **PASS** |
| MySQL Connection Status | Connected (`keystone_real_estate`, `127.0.0.1:3306`) | **PASS** |
