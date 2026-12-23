# Backend Phase 3 Report — Divisions 01, 02 & 03 (Marketplace, Assets & CRM)

**Project:** Keystone Real Estate Management Platform  
**Phase:** Backend Phase 3 — Division 01 (Property Marketplace & Listings), Division 02 (Property & Asset Management), and Division 03 (CRM, Sales & Customer Management)  
**Database:** MySQL 8.0.46 (`keystone_real_estate`) — Single-Company Shared Architecture (`backend/` only; `frontend/` untouched)

---

## 1. Implemented Models & Relationships

### Division 01 — `apps.marketplace` (10 Models)
- `PropertyCategory` — Residential, Commercial, Land & Plots, Industrial, Agricultural + parent/subtype support.
- `PropertyListing` — Comprehensive listing model (`BaseDomainModel`) with unique `reference_number`, category/subtype, purpose (`sale`/`rent`/`lease`), price, geo coordinates (`latitude`/`longitude`), category-optional dimensions/bedrooms/bathrooms, `amenities`/`specifications` JSON, `listing_status`, `approval_status`, `rejection_reason`, `is_featured`, `published_at`.
- `PropertyImage` & `PropertyDocument` — Validated file uploads via Django storage (`apps/core/validators.py` + Pillow), never storing binary files in MySQL; document uploads default to `uploaded` (never auto-verified).
- `ListingApprovalHistory` — Immutable moderation & publication history.
- `FeaturedListingPromotion` — Featured/promoted scheduling and display priority.
- `PropertyEnquiry` & `PropertyVisitRequest` — Public/customer submissions with `idempotency_key` deduplication and automatic Division 03 CRM synchronization.
- `PropertyFavourite` — Unique `(user, listing)` customer favourites.
- `PropertyActivityLog` — Daily deduplicated views, favourites, enquiries, and visit counts.

### Division 02 — `apps.assets` (6 Models)
- `PropertyAsset` — Master portfolio distinguishing `company_owned`, `company_acquired`, `company_managed`, and `external_managed` properties independently of Division 01 listings.
- `PropertyAcquisition` — Acquisition & ownership transfer workflow; unverified/initiated purchases **never** create a verified company asset until explicitly approved via `verify_and_complete_acquisition()`.
- `PropertyValuation` — Append-only historical valuations updating `asset.current_valuation` to latest.
- `AssetDocument` — Validated asset documents with explicit authorized verification.
- `AssetMaintenanceRecord` — Maintenance requests, vendors, and expenses strictly separating `pending` vs. `paid` amounts (`finance_sync_status` ready for Division 07).
- `AssetStatusHistory` — Immutable asset status lifecycle log.

### Division 03 — `apps.crm` (8 Models)
- `CustomerProfile` — Linked 1:1 (optional) to `accounts.User` without duplicating auth accounts.
- `Lead` — Linked 1:1 to `marketplace.PropertyEnquiry` (`source_enquiry`) preventing duplicate lead creation.
- `SalesPipelineOpportunity` & `PipelineStageHistory` — Configurable sales pipeline with immutable stage audit log.
- `FollowUp` — Scheduled follow-up & outcome tracking.
- `CRMSiteVisit` — Linked 1:1 to `marketplace.PropertyVisitRequest` (`source_visit_request`) preventing duplicate site visits on updates.
- `SalesRecord` — Converted opportunities (`ready_for_booking`) prepared for Division 06 Transactions handover.
- `CustomerInteraction` — Chronological relationship history (calls, emails, meetings, enquiries, site visits).

---

## 2. API Endpoint Reference (`/api/v1/`)

### OpenAPI 3.0 Documentation (`drf-spectacular`)
- `GET /api/v1/schema/` — OpenAPI 3.0 YAML/JSON schema
- `GET /api/v1/docs/` — Interactive Swagger UI
- `GET /api/v1/redoc/` — ReDoc API reference

### Division 01 — Marketplace (`/api/v1/marketplace/`)
- `GET, POST /api/v1/marketplace/categories/` & `GET, PATCH, DELETE /api/v1/marketplace/categories/{id}/`
- `GET, POST /api/v1/marketplace/properties/` (public search returns ONLY `approved` + `published` listings; supports category, subtype, purpose, min/max price, city, district, bedrooms, bathrooms, area, furnishing, amenity, keyword search, ordering, pagination, and `lat`/`lng`/`radius_km` Haversine nearby filtering)
- `GET, PATCH, DELETE /api/v1/marketplace/properties/{id}/` (soft-archive on delete; daily deduplicated view tracking)
- `POST /api/v1/marketplace/properties/{id}/images/` & `POST /api/v1/marketplace/properties/{id}/documents/`
- `GET /api/v1/marketplace/approvals/` & `POST /api/v1/marketplace/approvals/{id}/review/`
- `GET, POST /api/v1/marketplace/featured/` & `GET, PATCH, DELETE /api/v1/marketplace/featured/{id}/`
- `GET, POST /api/v1/marketplace/enquiries/`
- `GET, POST /api/v1/marketplace/visits/` & `GET, PATCH /api/v1/marketplace/visits/{id}/`
- `GET, POST /api/v1/marketplace/favourites/` & `DELETE /api/v1/marketplace/favourites/{id}/`
- `GET /api/v1/marketplace/performance/`

### Division 02 — Assets (`/api/v1/assets/`)
- `GET, POST /api/v1/assets/portfolio/` & `GET, PATCH, DELETE /api/v1/assets/portfolio/{id}/`
- `PATCH /api/v1/assets/portfolio/{id}/status/`
- `GET, POST /api/v1/assets/acquisitions/` & `GET, PATCH /api/v1/assets/acquisitions/{id}/`
- `POST /api/v1/assets/acquisitions/{id}/verify/`
- `GET, POST /api/v1/assets/valuations/`
- `GET, POST /api/v1/assets/documents/` & `PATCH /api/v1/assets/documents/{id}/verify/`
- `GET, POST /api/v1/assets/maintenance/` & `GET, PATCH, DELETE /api/v1/assets/maintenance/{id}/`
- `GET /api/v1/assets/history/`
- `GET /api/v1/assets/reports/`

### Division 03 — CRM (`/api/v1/crm/`)
- `GET, POST /api/v1/crm/customers/` & `GET, PATCH, DELETE /api/v1/crm/customers/{id}/`
- `GET, POST /api/v1/crm/leads/` & `GET, PATCH, DELETE /api/v1/crm/leads/{id}/`
- `GET /api/v1/crm/enquiries/`
- `GET, POST /api/v1/crm/pipeline/` & `GET, PATCH, DELETE /api/v1/crm/pipeline/{id}/` & `PATCH /api/v1/crm/pipeline/{id}/stage/`
- `GET, POST /api/v1/crm/follow-ups/` & `GET, PATCH, DELETE /api/v1/crm/follow-ups/{id}/`
- `GET, POST /api/v1/crm/site-visits/` & `GET, PATCH, DELETE /api/v1/crm/site-visits/{id}/`
- `GET, POST /api/v1/crm/sales/` & `GET, PATCH, DELETE /api/v1/crm/sales/{id}/`
- `GET, POST /api/v1/crm/interactions/`
- `GET /api/v1/crm/reports/`

---

## 3. Cross-Division Workflows & RBAC Enforcement

- **Marketplace → CRM (Atomic):** Submitting a `PropertyEnquiry` runs inside `transaction.atomic()`, enforces `idempotency_key`, creates/reuses `CustomerProfile`, creates a 1:1 `Lead` (`source_enquiry`), assigns it to the listing's agent/employee, and logs a `CustomerInteraction`. Submitting or updating a `PropertyVisitRequest` syncs 1:1 to `CRMSiteVisit` via `update_or_create`.
- **Marketplace → Assets Separation:** Creating a listing never creates a `PropertyAsset`. Only explicit authorized verification of a `PropertyAcquisition` creates/upgrades a `company_owned` asset.
- **RBAC Enforcement:** Every endpoint enforces Phase 2 `HasDivisionPermission` (`01`, `02`, `03` + subsections + action flags) and record-level queryset scoping:
  - Platform Owner / Platform Employees are blocked (`403`) from private company Divisions `02` and `03`.
  - Company Employees access only assigned divisions/subsections and permitted actions (e.g., `can_approve` required for listing moderation and acquisition/document verification).
  - Independent Agents see only assigned listings, enquiries, leads, and visits.
  - Customers see only their own favourites, enquiries, visits, CRM profile, and interactions.

---

## 4. Database Migrations Applied (Incremental — No Reset)

- `marketplace.0001_initial` (10 tables + 8 composite indexes + 1 unique constraint)
- `assets.0001_initial` (6 tables + 3 composite indexes)
- `crm.0001_initial` (8 tables + 4 composite indexes + 1:1 deduplication FKs)

---

## 5. Verification & Test Results

Executed against **MySQL 8.0.46**:
- `python manage.py check` → `System check identified no issues (0 silenced).`
- `python manage.py test apps.core apps.accounts apps.marketplace apps.assets apps.crm --verbosity=2` → **17/17 tests passed** (Phase 1 core: 4, Phase 2 accounts/RBAC: 7, Phase 3 Marketplace: 3, Assets: 2, CRM: 1 covering all required scenarios and cross-division workflows).

---

## 6. Known Limitations & Frontend Integration Notes

- File uploads currently use local `MEDIA_ROOT` storage (`backend/media/`); switch `DEFAULT_FILE_STORAGE` / `STORAGES` to S3 or GCS for production without model changes.
- Frontend integration in a later phase will connect `frontend/` marketplace, asset portfolio, and CRM slices to `/api/v1/marketplace/`, `/api/v1/assets/`, and `/api/v1/crm/` using the OpenAPI schema at `/api/v1/docs/`.
- Divisions 04–11 remain intact as scaffolds for Phases 4+.
