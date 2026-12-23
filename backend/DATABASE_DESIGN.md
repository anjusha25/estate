# Keystone Real Estate Management Platform — MySQL Database Design

**Database Engine:** MySQL 8.0+ (InnoDB, `utf8mb4` / `utf8mb4_unicode_ci`)  
**ORM:** Django ORM (Django 5.1.7)  
**Scope:** Single Real Estate Company Shared Management Environment with logically separated Platform-level Administration and Company-level Administration.

---

## 1. Architectural Principles & Conventions

1. **Single-Company Shared Environment:**  
   Per Backend Phase 1 requirements, this schema models **one real estate company's shared management environment** rather than a multi-tenant SaaS architecture. Platform-level settings and Platform Employees are logically separated from Company-level branches, departments, and Company Employees via `accounts_user.user_category`, `is_platform_user`, and `is_company_staff`.
2. **Primary Keys:**  
   All tables use `BIGINT UNSIGNED AUTO_INCREMENT` (`BigAutoField`) as surrogate primary keys, supplemented by unique human-readable business codes (e.g., `employee_id`, `listing_code`, `journal_ref`, `booking_code`) where operational tracking is required.
3. **Standard Audit Columns (`TimeStampedModel`):**  
   Every domain table includes `created_at` (`DATETIME(6)`, indexed) and `updated_at` (`DATETIME(6)`).
4. **Soft Deletion (`SoftDeleteModel`):**  
   Core business entities (Users, Properties, Customers, Leases, Projects, Transactions, Financial Accounts, Employees) use `is_deleted` (`BOOLEAN`, default `FALSE`, indexed) and `deleted_at` (`DATETIME(6)`, nullable) instead of destructive hard deletes to preserve audit and financial referential integrity. Immutable logs (audit trails, status histories, journal lines) are append-only and never soft-deleted.
5. **Financial Integrity & Deduplication (Division 07):**  
   Operational financial events originate in Divisions 02, 04, 05, 06, 08, 09, and 11. Division 07 consolidates them via `(source_division, source_record_id, entry_type)` unique constraints so the same operational transaction can never be double-counted. Pending payments/bills are tracked separately from realized income/expenses. Refundable security deposits, landlord settlement funds, and loans are classified as liability/escrow accounts—never as operating revenue.
6. **Status vs. Legal Verification:**  
   Document tables track `upload_status` and `review_status` (`uploaded`, `under_review`, `verified`, `rejected`) separately; uploading a file never automatically sets legal verification to complete.
7. **Implementation Status (Complete — Through Phase 8):**  
   `accounts` (Phases 1–2), `token_blacklist` (Phase 2), and **all 11 operational business divisions** — **01 (`marketplace`)**, **02 (`assets`)**, **03 (`crm`)**, **04 (`rentals`)**, **05 (`construction`)**, **06 (`transactions`)**, **07 (`finance`)**, **08 (`agents`)**, **09 (`marketing`)**, **10 (`analytics`)**, and **11 (`administration`)** — are fully implemented, migrated incrementally in MySQL (`keystone_real_estate`), and verified with automated tests.

---

## 2. Entity-Relationship Diagram (ER Diagram)

```mermaid
erDiagram
    ACCOUNTS_USER ||--o{ ACCOUNTS_USER_DIVISION_PERMISSION : "has permissions"
    ACCOUNTS_USER ||--o| ADMIN_EMPLOYEE_PROFILE : "employment record"
    ACCOUNTS_USER ||--o| AGENTS_PROFILE : "agent profile"
    ACCOUNTS_USER ||--o| CRM_CUSTOMER : "customer portal link"

    ADMIN_COMPANY_PROFILE ||--o{ ADMIN_COMPANY_DOCUMENT : "policies"
    ADMIN_BRANCH ||--o{ ADMIN_EMPLOYEE_PROFILE : "assigns"
    ADMIN_DEPARTMENT ||--o{ ADMIN_EMPLOYEE_PROFILE : "assigns"
    ADMIN_EMPLOYEE_PROFILE ||--o{ ADMIN_ATTENDANCE : "logs"
    ADMIN_EMPLOYEE_PROFILE ||--o{ ADMIN_LEAVE_REQUEST : "requests"
    ADMIN_PAYROLL_RUN ||--o{ ADMIN_PAYSLIP : "contains"
    ADMIN_EMPLOYEE_PROFILE ||--o{ ADMIN_PAYSLIP : "receives"

    ASSETS_PROPERTY ||--o{ ASSETS_ACQUISITION : "acquired via"
    ASSETS_PROPERTY ||--o{ ASSETS_VALUATION : "valued by"
    ASSETS_PROPERTY ||--o{ ASSETS_DOCUMENT : "has docs"
    ASSETS_PROPERTY ||--o{ ASSETS_MAINTENANCE : "maintained via"
    ASSETS_PROPERTY ||--o{ ASSETS_STATUS_HISTORY : "tracks"
    ASSETS_PROPERTY ||--o{ MARKETPLACE_LISTING : "listed as"

    MARKETPLACE_CATEGORY ||--o{ MARKETPLACE_LISTING : "categorizes"
    MARKETPLACE_LISTING ||--o{ MARKETPLACE_LISTING_IMAGE : "displays"
    MARKETPLACE_LISTING }o--o{ MARKETPLACE_AMENITY : "features"
    MARKETPLACE_LISTING ||--o{ MARKETPLACE_LISTING_APPROVAL_LOG : "reviewed in"
    MARKETPLACE_LISTING ||--o{ MARKETPLACE_ENQUIRY : "receives"
    MARKETPLACE_LISTING ||--o{ MARKETPLACE_VISIT_REQUEST : "schedules"
    MARKETPLACE_LISTING ||--o{ MARKETPLACE_FAVOURITE : "saved by"

    MARKETPLACE_ENQUIRY ||--o| CRM_LEAD : "converts to"
    MARKETING_CAMPAIGN ||--o{ CRM_LEAD : "generates"
    CRM_CUSTOMER ||--o{ CRM_LEAD : "initiates"
    CRM_LEAD ||--o{ CRM_FOLLOWUP : "has"
    CRM_LEAD ||--o{ CRM_SITE_VISIT : "schedules"

    ASSETS_PROPERTY ||--o{ RENTALS_LEASE_AGREEMENT : "leased under"
    CRM_CUSTOMER ||--o{ RENTALS_LEASE_AGREEMENT : "tenant/landlord"
    RENTALS_LEASE_AGREEMENT ||--o{ RENTALS_RENT_INVOICE : "bills"
    RENTALS_LEASE_AGREEMENT ||--o{ RENTALS_SECURITY_DEPOSIT : "holds"
    RENTALS_LEASE_AGREEMENT ||--o{ RENTALS_LANDLORD_SETTLEMENT : "settles"

    CONSTRUCTION_PROJECT ||--o{ CONSTRUCTION_LAND_ACQUISITION : "uses land"
    CONSTRUCTION_PROJECT ||--o{ CONSTRUCTION_APPROVAL : "requires"
    CONSTRUCTION_PROJECT ||--o{ CONSTRUCTION_MILESTONE : "tracks"
    CONSTRUCTION_PROJECT ||--o{ CONSTRUCTION_UNIT : "contains"
    CONSTRUCTION_PROJECT ||--o{ CONSTRUCTION_BUDGET_EXPENSE : "incurs"
    CONSTRUCTION_UNIT ||--o| MARKETPLACE_LISTING : "published to"

    CRM_CUSTOMER ||--o{ TRANSACTIONS_BOOKING : "books"
    ASSETS_PROPERTY ||--o{ TRANSACTIONS_BOOKING : "booked for"
    TRANSACTIONS_BOOKING ||--o| TRANSACTIONS_SALE : "progresses to"
    ASSETS_PROPERTY ||--o{ TRANSACTIONS_PURCHASE : "purchased via"
    TRANSACTIONS_SALE ||--o{ TRANSACTIONS_PAYMENT : "collects"
    TRANSACTIONS_SALE ||--o{ TRANSACTIONS_OWNERSHIP_TRANSFER : "transfers"
    TRANSACTIONS_BOOKING ||--o| TRANSACTIONS_CANCELLATION_REFUND : "may cancel"

    AGENTS_PROFILE ||--o{ AGENTS_ASSIGNMENT : "assigned to"
    AGENTS_PROFILE ||--o{ AGENTS_COMMISSION_RECORD : "earns"
    TRANSACTIONS_SALE ||--o{ AGENTS_COMMISSION_RECORD : "triggers"

    FINANCE_ACCOUNT ||--o{ FINANCE_JOURNAL_LINE : "posts to"
    FINANCE_JOURNAL_ENTRY ||--o{ FINANCE_JOURNAL_LINE : "contains"
    FINANCE_BANK_ACCOUNT ||--o{ FINANCE_INCOME : "receives"
    FINANCE_BANK_ACCOUNT ||--o{ FINANCE_EXPENSE : "disburses"
```

---

## 3. Core Authentication & RBAC Tables (`apps.accounts`) — *Implemented in Phase 1*

### 3.1 `accounts_user`
Custom Django user model (`AUTH_USER_MODEL = "accounts.User"`), replacing default `auth.User`.

| Column | Type | Null | Constraints / Indexes | Purpose |
|---|---|---|---|---|
| `id` | `BIGINT` | No | PK, Auto | Surrogate primary key |
| `email` | `VARCHAR(254)` | No | `UNIQUE`, Indexed | Primary login identifier |
| `username` | `VARCHAR(150)` | No | `UNIQUE`, Indexed | Secondary login identifier |
| `password` | `VARCHAR(128)` | No | — | Django PBKDF2/Argon2 password hash |
| `first_name` / `last_name` | `VARCHAR(100)` each | No | `last_name` blank allowed | User's first and last name (`full_name` computed property) |
| `phone` | `VARCHAR(30)` | No | Blank allowed | Contact phone |
| `address` | `TEXT` | No | Blank allowed | Mailing address |
| `avatar_url` | `VARCHAR(500)` | No | Blank allowed | Profile image URL |
| `user_category` | `VARCHAR(32)` | No | Indexed, Choices (6 categories) | `platform_owner`, `platform_employee`, `company_admin`, `company_employee`, `independent_agent`, `customer_owner` |
| `organization_type` | `VARCHAR(24)` | No | Indexed, Choices | `platform`, `company`, `independent`, `customer` (auto-synced from `user_category`) |
| `role_name` | `VARCHAR(120)` | No | Blank allowed | Functional role title |
| `subcategory` | `VARCHAR(120)` | No | Blank allowed | Sub-role / specialization |
| `department_name` | `VARCHAR(120)` | No | Blank allowed | Department name |
| `designation` | `VARCHAR(120)` | No | Blank allowed | Job title / designation |
| `employee_code` | `VARCHAR(40)` | Yes | `UNIQUE` (when non-null) | Platform or company employee code |
| `account_status` | `VARCHAR(20)` | No | Indexed, Choices | `pending`, `active`, `rejected`, `suspended`, `disabled` |
| `status_reason` | `TEXT` | No | Blank allowed | Reason for rejection/suspension/deactivation |
| `is_platform_user` | `BOOLEAN` | No | Indexed | Logical separation: `True` for Platform Owner & Platform Employees |
| `is_company_staff` | `BOOLEAN` | No | Indexed | Logical separation: `True` for Company Admin & Company Employees |
| `assigned_divisions` | `JSON` | No | Default `[]` | Authorized division codes (e.g., `["01", "03"]`) |
| `assigned_subsections` | `JSON` | No | Default `[]` | Authorized subsection codes (e.g., `["03.1", "03.2"]`) |
| `customer_classifications` | `JSON` | No | Default `[]` | Multi-label customer roles: `buyer`, `seller`, `tenant`, `landlord`, `property_owner` |
| `is_active` | `BOOLEAN` | No | Default `True`, Indexed | Django auth active flag |
| `is_staff` | `BOOLEAN` | No | Default `False` | Django Admin access flag |
| `is_superuser` | `BOOLEAN` | No | Default `False` | Django superuser flag |
| `is_deleted` / `deleted_at` | `BOOLEAN` / `DATETIME` | No / Yes | Indexed | Soft delete fields |
| `created_at` / `updated_at` | `DATETIME(6)` | No | Indexed (`created_at`) | Audit timestamps |

### 3.2 `accounts_user_division_permission`
Granular per-division / per-subsection CRUD + Approve + Export RBAC matrix.

| Column | Type | Null | Constraints / Indexes | Purpose |
|---|---|---|---|---|
| `id` | `BIGINT` | No | PK, Auto | Surrogate key |
| `user_id` | `BIGINT` | No | FK → `accounts_user.id` (CASCADE) | Target user |
| `division_code` | `VARCHAR(40)` | No | Indexed (`"01"`–`"11"`) | Target division |
| `subsection_code` | `VARCHAR(80)` | No | Blank allowed (`""` = whole division) | Target subsection |
| `record_scope` | `VARCHAR(20)` | No | Choices (`all`/`company`/`assigned`/`own`) | Record visibility scope for this division |
| `can_view` | `BOOLEAN` | No | Default `False` | Read access |
| `can_create` | `BOOLEAN` | No | Default `False` | Create access |
| `can_edit` | `BOOLEAN` | No | Default `False` | Update access |
| `can_delete` | `BOOLEAN` | No | Default `False` | Delete/archive access |
| `can_approve` | `BOOLEAN` | No | Default `False` | Approval workflow access |
| `can_export` | `BOOLEAN` | No | Default `False` | Export reports/data access |
| `is_active` | `BOOLEAN` | No | Default `True`, Indexed | Enables/disables permission without losing audit history |
| `granted_by_id` | `BIGINT` | Yes | FK → `accounts_user.id` (`SET NULL`) | Admin who granted/updated the permission (enforces Platform vs. Company management boundary) |
| `created_at` / `updated_at` | `DATETIME(6)` | No | — | Audit timestamps |

**Unique Constraint:** `UNIQUE (user_id, division_code, subsection_code)`

---

## 4. Operational Division Tables Blueprint (Phases 2+)

### Division 01 — Property Marketplace & Listings (`apps.marketplace`) — *Implemented in Phase 3*

| Table | Key Columns & Relationships | Constraints & Indexes | Purpose |
|---|---|---|---|
| `marketplace_property_category` | `id`, `name`, `slug`, `category_group` (`residential`/`commercial`/`land_plots`/`industrial`/`agricultural`), `parent_id` (self-FK), `is_active` | `UNIQUE(slug)`, Index `(category_group)` | Property taxonomy & subtypes |
| `marketplace_property_listing` | `id`, `reference_number`, `title`, `description`, `category_id` (FK), `subtype`, `listing_purpose` (`sale`/`rent`/`lease`), `price`, `is_negotiable`, `location`, `city`, `district`, `state`, `postal_code`, `latitude`, `longitude`, `land_area`, `built_up_area`, `bedrooms`, `bathrooms`, `balconies`, `furnishing_status`, `amenities` (`JSON`), `specifications` (`JSON`), `listing_source`, `created_by_id` (FK), `assigned_agent_id` (FK), `listing_status`, `approval_status`, `rejection_reason`, `is_featured`, `published_at`, `is_deleted` | `UNIQUE(reference_number)`, Index `(listing_status, approval_status, listing_purpose)`, Index `(city, district, price)`, Index `(latitude, longitude)` | Public & internal property listings; only `approved` + `published` appear publicly |
| `marketplace_property_image` | `id`, `listing_id` (FK), `image` (ImageField), `caption`, `sort_order`, `is_primary`, `uploaded_by_id` (FK) | Index `(is_primary)` | Validated listing gallery images (stored via Django storage, not BLOBs) |
| `marketplace_property_document` | `id`, `listing_id` (FK), `document_type`, `title`, `file` (FileField), `verification_status` (default `uploaded`), `uploaded_by_id`, `verified_by_id` | Index `(document_type, verification_status)` | Supporting documents (upload never implies legal verification) |
| `marketplace_listing_approval_history` | `id`, `listing_id` (FK), `previous_status`, `new_status`, `action`, `reason`, `performed_by_id`, `created_at` | Index `(created_at)` | Immutable moderation & publication audit trail |
| `marketplace_featured_promotion` | `id`, `listing_id` (FK), `promotion_type`, `start_date`, `end_date`, `status`, `display_priority`, `created_by_id` | Index `(status, display_priority)` | Featured & promoted listing campaigns |
| `marketplace_property_enquiry` | `id`, `reference_number`, `listing_id` (FK), `customer_id` (FK), `enquirer_name`, `enquirer_email`, `enquirer_phone`, `message`, `assigned_to_id`, `source`, `status`, `follow_up_date`, `idempotency_key` | `UNIQUE(reference_number)`, `UNIQUE(idempotency_key)`, Index `(listing_id, status)` | Marketplace enquiries with atomic auto-sync to `crm_lead` |
| `marketplace_property_visit_request` | `id`, `reference_number`, `listing_id` (FK), `customer_id` (FK), `visitor_name`, `visitor_email`, `visitor_phone`, `assigned_to_id`, `preferred_date`, `preferred_time`, `status`, `notes`, `idempotency_key` | `UNIQUE(reference_number)`, `UNIQUE(idempotency_key)`, Index `(listing_id, preferred_date, status)` | Visit requests synced 1:1 with `crm_site_visit` |
| `marketplace_property_favourite` | `id`, `user_id` (FK), `listing_id` (FK), `created_at` | `UNIQUE(user_id, listing_id)` | Customer saved listings |
| `marketplace_property_activity_log` | `id`, `listing_id` (FK), `activity_type` (`view`/`favourite`/`enquiry`/`visit_request`), `user_id`, `dedup_key`, `created_at` | Index `(listing_id, activity_type, created_at)` | Listing performance metrics with daily view deduplication |

---

### Division 02 — Property & Asset Management (`apps.assets`) — *Implemented in Phase 3*

| Table | Key Columns & Relationships | Constraints & Indexes | Purpose |
|---|---|---|---|
| `assets_property_asset` | `id`, `reference_number`, `title`, `category_group`, `subtype`, `linked_listing_id` (FK → `marketplace_property_listing`, nullable), `ownership_type` (`company_owned`/`company_managed`/`company_acquired`/`external_managed`), `location`, `city`, `area_sqft`, `acquisition_date`, `acquisition_cost`, `current_valuation`, `asset_status`, `managed_by_id` (FK), `is_deleted` | `UNIQUE(reference_number)`, Index `(ownership_type, asset_status)`, Index `(category_group, city)` | Master company property portfolio separate from public listings |
| `assets_property_acquisition` | `id`, `reference_number`, `asset_id` (FK, nullable), `property_title`, `category_group`, `location`, `previous_owner_name`, `current_owner_name`, `purchase_date`, `purchase_amount`, `transaction_reference`, `transfer_status` (`initiated`/`under_verification`/`verified_completed`/`cancelled`), `supporting_document`, `verified_by_id`, `verified_at`, `finance_sync_status` | `UNIQUE(reference_number)`, Index `(transfer_status)` | Only explicit `verified_completed` action creates/upgrades `company_owned` asset |
| `assets_property_valuation` | `id`, `asset_id` (FK), `valuation_amount`, `valuation_date`, `valuation_type`, `valuation_source`, `remarks`, `recorded_by_id` | Index `(valuation_date)` | Append-only historical valuation records |
| `assets_document` | `id`, `asset_id` (FK), `document_type`, `title`, `reference_code`, `file`, `verification_status` (default `uploaded`), `uploaded_by_id`, `verified_by_id`, `verified_at` | Index `(document_type, verification_status)` | Asset documents with explicit authorized verification |
| `assets_maintenance_record` | `id`, `reference_number`, `asset_id` (FK), `title`, `vendor_name`, `expense_category`, `amount`, `payment_status` (`pending`/`approved`/`paid`/`cancelled`), `maintenance_status`, `assigned_staff_id`, `finance_sync_status`, `finance_reference` | `UNIQUE(reference_number)`, Index `(asset_id, payment_status, maintenance_status)` | Maintenance & asset expenses separating pending vs. paid (Division 07 ready) |
| `assets_status_history` | `id`, `asset_id` (FK), `previous_status`, `new_status`, `reason`, `changed_by_id`, `created_at` | Index `(created_at)` | Immutable asset status lifecycle log |

---

### Division 03 — CRM, Sales & Customer Management (`apps.crm`) — *Implemented in Phase 3*

| Table | Key Columns & Relationships | Constraints & Indexes | Purpose |
|---|---|---|---|
| `crm_customer_profile` | `id`, `customer_code`, `user_id` (OneToOne → `accounts_user`, nullable), `full_name`, `email`, `phone`, `address`, `classifications` (`JSON`), `communication_preferences` (`JSON`), `assigned_employee_id`, `status`, `is_deleted` | `UNIQUE(customer_code)`, Index `(email)`, Index `(phone)` | Centralized customer profile without duplicating auth accounts |
| `crm_lead` | `id`, `reference_number`, `customer_id` (FK), `related_listing_id` (FK), `source_enquiry_id` (OneToOne → `marketplace_property_enquiry`, nullable), `lead_source`, `lead_category`, `assigned_employee_id`, `assigned_agent_id`, `status`, `priority`, `expected_budget`, `requirements`, `follow_up_date`, `is_deleted` | `UNIQUE(reference_number)`, `UNIQUE(source_enquiry_id)`, Index `(status, priority)` | Unified CRM lead tracking with DB-enforced enquiry deduplication |
| `crm_sales_pipeline_opportunity` | `id`, `reference_number`, `lead_id` (OneToOne), `customer_id` (FK), `related_listing_id` (FK), `assigned_employee_id`, `stage`, `expected_sale_value`, `expected_closing_date`, `probability_pct`, `is_deleted` | `UNIQUE(reference_number)`, Index `(stage)` | Configurable sales pipeline |
| `crm_pipeline_stage_history` | `id`, `opportunity_id` (FK), `previous_stage`, `new_stage`, `changed_by_id`, `notes`, `created_at` | Index `(created_at)` | Immutable pipeline stage transition audit trail |
| `crm_follow_up` | `id`, `customer_id` (FK), `lead_id` (FK), `assigned_employee_id`, `follow_up_type`, `scheduled_date`, `status`, `notes`, `outcome` | Index `(scheduled_date, status)` | Scheduled follow-up & reminder tracking |
| `crm_site_visit` | `id`, `source_visit_request_id` (OneToOne → `marketplace_property_visit_request`, nullable), `customer_id` (FK), `lead_id` (FK), `related_listing_id` (FK), `assigned_to_id`, `scheduled_at`, `status`, `outcome`, `remarks` | `UNIQUE(source_visit_request_id)`, Index `(scheduled_at, status)` | Site visits synced 1:1 with marketplace visit requests |
| `crm_sales_record` | `id`, `reference_number`, `opportunity_id` (OneToOne), `lead_id` (FK), `customer_id` (FK), `related_listing_id` (FK), `assigned_sales_employee_id`, `assigned_agent_id`, `agreed_amount`, `sale_status`, `expected_closing_date`, `conversion_date`, `transaction_reference` | `UNIQUE(reference_number)` | Converted sales opportunities prepared for Division 06 handover |
| `crm_customer_interaction` | `id`, `customer_id` (FK), `lead_id` (FK), `interaction_type`, `subject`, `details`, `performed_by_id`, `created_at` | Index `(customer_id, interaction_type, created_at)` | Customer support & relationship history log |

---

### Division 04 — Rental, Lease & Tenant Management (`apps.rentals`) — *Implemented in Phase 4*

| Table | Key Columns & Relationships | Constraints & Indexes | Purpose |
|---|---|---|---|
| `rentals_landlord_profile` / `rentals_landlord_document` | `id`, `landlord_code`, `user_id` (OneToOne), `customer_id` (OneToOne), `full_name`, `email`, `id_number`, `bank_*`, `default_management_fee_pct`, `status`, `is_deleted` | `UNIQUE(landlord_code)` | Landlord profiles linked to existing accounts with sensitive field protection |
| `rentals_tenant_profile` / `rentals_tenant_document` | `id`, `tenant_code`, `user_id` (OneToOne), `customer_id` (OneToOne), `full_name`, `email`, `id_number`, `emergency_contact_*`, `status`, `is_deleted` | `UNIQUE(tenant_code)` | Tenant profiles supporting multiple rental history records |
| `rentals_property` | `id`, `reference_number`, `listing_id` (OneToOne → `marketplace_property_listing`), `asset_id` (OneToOne → `assets_property_asset`), `landlord_id` (FK), `is_company_owned`, `monthly_rent`, `security_deposit`, `rental_status`, `assigned_employee_id`, `assigned_agent_id`, `is_deleted` | `UNIQUE(reference_number)`, `UNIQUE(listing_id)`, `UNIQUE(asset_id)`, Index `(rental_status, is_company_owned)` | Rental configuration linked 1:1 to Div 01/02 without duplicating property records |
| `rentals_application` | `id`, `reference_number`, `rental_property_id`, `tenant_id`, `source_enquiry_id`, `source_lead_id`, `proposed_rent`, `proposed_lease_months`, `status`, `rejection_reason`, `reviewed_by_id` | `UNIQUE(reference_number)` | Application & verification workflow (approval never auto-creates an active lease) |
| `rentals_agreement` / `rentals_agreement_history` | `id`, `reference_number`, `rental_property_id`, `landlord_id`, `tenant_id`, `application_id`, `start_date`, `end_date`, `monthly_rent`, `security_deposit`, `management_fee_pct`, `payment_due_day`, `status`, `document_file`, `document_verification_status`, `approved_by_id` | `UNIQUE(reference_number)`, Index `(status, end_date)` | Lease lifecycle & immutable history; activation updates Div 01 listing & Div 02 asset status |
| `rentals_rent_schedule` / `rentals_rent_charge` | `id`, `agreement_id`, `billing_period` (`YYYY-MM`), `due_date`, `amount_due`, `late_fee`, `amount_paid`, `amount_refunded`, `status`, `finance_sync_status`, `finance_sync_key` | `UNIQUE(agreement_id, billing_period)`, `UNIQUE(finance_sync_key)` | Monthly rent generation & charge tracking |
| `rentals_rent_payment` / `rentals_rent_receipt` | `id`, `reference_number`, `charge_id`, `agreement_id`, `tenant_id`, `amount`, `payment_date`, `payment_method`, `transaction_reference`, `status`, `is_refund`, `idempotency_key`, `finance_sync_status` | `UNIQUE(idempotency_key)`, `UNIQUE(transaction_reference)`, Index `(charge_id, status, is_refund)` | Partial/full/failed/refunded rent payments & automatic receipt generation |
| `rentals_security_deposit` / `rentals_deposit_transaction` | `id`, `reference_number`, `agreement_id` (OneToOne), `deposit_amount`, `amount_received`, `total_deductions`, `amount_refunded`, `refund_status`, `finance_sync_status` | `UNIQUE(agreement_id)` | Dedicated deposit ledger separated from company revenue |
| `rentals_lease_renewal` | `id`, `agreement_id`, `proposed_start_date`, `proposed_end_date`, `proposed_monthly_rent`, `status`, `resulting_agreement_id` (OneToOne) | `UNIQUE(resulting_agreement_id)` | Explicit authorization-based lease renewals |
| `rentals_maintenance_request` | `id`, `reference_number`, `rental_property_id`, `agreement_id`, `tenant_id`, `landlord_id`, `maintenance_cost`, `payment_status`, `status`, `linked_asset_maintenance_id` (OneToOne → `assets_maintenance_record`) | `UNIQUE(reference_number)` | Rental maintenance synced with Division 02 asset maintenance |
| `rentals_landlord_settlement` / `rentals_expense` | `id`, `reference_number`, `landlord_id`, `agreement_id`, `settlement_period`, `rent_collected`, `management_fee_pct_applied`, `management_fee_amount`, `maintenance_deductions`, `other_deductions`, `landlord_payable_amount`, `status`, `payment_reference`, `finance_sync_status` | `UNIQUE(agreement_id, settlement_period)` | Agreement-based landlord settlements & rental expenses ready for Division 07 |

---

### Division 05 — Project, Construction & Development Management (`apps.construction`)

| Table | Key Columns & Relationships | Constraints & Indexes | Purpose |
|---|---|---|---|
| `construction_project` | `id`, `project_code`, `name`, `project_type` (`residential`/`commercial`/`mixed_use`), `location`, `developer_name`, `total_budget` (`DECIMAL(16,2)`), `start_date`, `expected_completion_date`, `status`, `completion_pct`, `is_deleted` | `UNIQUE(project_code)`, Index `(status, project_type)` | Master development project portfolio |
| `construction_land_acquisition` | `id`, `project_id` (FK → `construction_project`, nullable), `parcel_ref`, `location`, `area_sqft`, `purchase_cost`, `ownership_info`, `status` | `UNIQUE(parcel_ref)` | Land parcels acquired for development |
| `construction_approval` | `id`, `project_id` (FK), `permit_type`, `authority_name`, `reference_no`, `submission_date`, `approval_status` (`pending`/`approved`/`rejected`), `document_url` | Index `(project_id, approval_status)` | Regulatory permits & building approvals |
| `construction_milestone` | `id`, `project_id` (FK), `stage_name`, `planned_start`, `planned_end`, `actual_end`, `completion_pct`, `delay_reason`, `status` | Index `(project_id, status)` | Construction timeline & delay tracking |
| `construction_contractor` | `id`, `name`, `specialty`, `contact_phone`, `contact_email`, `assigned_project_id` (FK, nullable), `contract_value`, `work_status` | Index `(assigned_project_id)` | Contractors & subcontractors |
| `construction_material_order` | `id`, `project_id` (FK), `material_name`, `supplier_name`, `quantity`, `unit`, `total_cost`, `delivery_status`, `order_date` | Index `(project_id, delivery_status)` | Materials & procurement POs |
| `construction_budget_expense` | `id`, `project_id` (FK), `category` (`contractor`/`material`/`overhead`), `estimated_amount`, `actual_amount`, `payment_status` (`pending`/`paid`), `expense_date` | Index `(project_id, payment_status)` | Project cost control; paid expenses sync to Div 07 |
| `construction_unit` | `id`, `project_id` (FK), `unit_number`, `unit_type`, `floor_number`, `area_sqft`, `price`, `availability_status` (`available`/`reserved`/`booked`/`sold`) | `UNIQUE(project_id, unit_number)`, Index `(availability_status)` | Inventory of apartments/villas/commercial units; links to Div 01 listings |
| `construction_handover` | `id`, `unit_id` (OneToOne → `construction_unit`), `buyer_id` (FK → `crm_customer`), `handover_date`, `warranty_end_date`, `status`, `notes` | Index `(warranty_end_date)` | Buyer handover & warranty tracking |

---

### Division 06 — Booking, Transactions & Documentation (`apps.transactions`) — *Implemented in Phase 6*

| Table | Key Columns & Relationships | Constraints & Indexes | Purpose |
|---|---|---|---|
| `transactions_booking` | `id`, `booking_reference`, `booking_type` (`sale`/`purchase`/`other`), `listing_id` (FK → `marketplace_property_listing`), `asset_id` (FK → `assets_property_asset`), `project_unit_id` (FK → `construction_project_unit`), `customer_id` (FK → `crm_customer_profile`), `source_lead_id`, `source_sales_record_id`, `agreed_price`, `booking_amount`, `cancellation_charge_pct`, `cancellation_charge_fixed`, `status`, `is_deleted` | `UNIQUE(booking_reference)`, `ck_tbkg_agreed_positive`, `ck_tbkg_booking_lte_agreed`, Index `(status, booking_type)`, `(customer_id, status)` | Property booking requests, approvals, confirmations, and duplicate active booking guard |
| `transactions_property_transaction` | `id`, `transaction_reference`, `transaction_type` (`sale`/`purchase`/`customer_to_customer`), `booking_id` (OneToOne → `transactions_booking`, nullable), `listing_id`, `asset_id`, `project_unit_id`, `buyer_id`, `seller_id`, `agreed_amount`, `advance_amount`, `status`, `buyer_confirmed`, `seller_confirmed`, `finance_sync_status`, `finance_sync_key`, `is_deleted` | `UNIQUE(transaction_reference)`, `UNIQUE(finance_sync_key)`, `ck_ttxn_agreed_positive`, Index `(status, transaction_type)` | Sale, purchase, and customer-to-customer transactions (remaining balance calculated from verified payments) |
| `transactions_payment` | `id`, `payment_reference`, `idempotency_key`, `booking_id` (FK), `transaction_id` (FK), `customer_id` (FK), `payment_type`, `amount`, `payment_date`, `payment_method`, `external_reference`, `status`, `is_verified`, `finance_sync_status`, `finance_sync_key` | `UNIQUE(payment_reference)`, `UNIQUE(idempotency_key)`, `UNIQUE(finance_sync_key)`, `ck_tpay_has_parent`, Index `(transaction_id, status, is_verified)` | Transaction & booking payments; only verified successful payments count toward received totals |
| `transactions_payment_receipt` | `id`, `receipt_number`, `payment_id` (OneToOne → `transactions_payment`), `issued_date`, `amount`, `issued_by_id` | `UNIQUE(receipt_number)` | Auto-issued receipt upon verified payment confirmation |
| `transactions_document` | `id`, `document_reference`, `booking_id` (FK), `transaction_id` (FK), `document_type`, `title`, `file`, `document_status`, `verification_status`, `uploaded_by_id`, `reviewer_id`, `verified_at`, `expiry_date` | `UNIQUE(document_reference)`, `ck_tdoc_has_parent`, Index `(transaction_id, document_type, verification_status)` | Legal agreements & transaction documents (upload never auto-verifies) |
| `transactions_document_history` | `id`, `document_id` (FK), `action`, `previous_status`, `new_status`, `remarks`, `performed_by_id`, `created_at` | Append-only | Audit trail of document uploads and verification reviews |
| `transactions_customer_kyc` | `id`, `kyc_reference`, `customer_id` (OneToOne → `crm_customer_profile`), `identity_document_type`, `identity_number`, `identity_document_file`, `address_document_type`, `address_document_file`, `status`, `submission_count`, `verified_by_id` | `UNIQUE(kyc_reference)` | Permission-restricted customer identity & address verification with resubmission support |
| `transactions_ownership_transfer` | `id`, `transfer_reference`, `transaction_id` (OneToOne → `transactions_property_transaction`), `asset_id` (FK → `assets_property_asset`, nullable), `previous_owner_name`, `new_owner_name`, `registration_reference`, `transfer_date`, `approved_by_id` | `UNIQUE(transfer_reference)` | Controlled ownership transfer record (1:1 prevents duplicate transfers; `asset_id` null for C2C) |
| `transactions_cancellation_request` | `id`, `cancellation_reference`, `booking_id` (FK), `transaction_id` (FK), `reason`, `status`, `applicable_charge`, `refund_eligible`, `eligible_refund_amount`, `reviewed_by_id` | `UNIQUE(cancellation_reference)`, `ck_tcnl_has_parent` | Booking/transaction cancellation requests using stored agreement charges |
| `transactions_refund_request` | `id`, `refund_reference`, `cancellation_request_id` (FK), `booking_id` (FK), `transaction_id` (FK), `original_payment_id` (FK), `customer_id` (FK), `refund_amount`, `status`, `external_refund_reference`, `completion_date`, `finance_sync_status`, `finance_sync_key` | `UNIQUE(refund_reference)`, `UNIQUE(finance_sync_key)`, `ck_trfd_completed_requires_ref` | Partial and full refund processing preserving original payment records |
| `transactions_activity_log` | `id`, `booking_id` (FK), `transaction_id` (FK), `action`, `entity_type`, `entity_id`, `description`, `metadata` (`JSON`), `performed_by_id`, `created_at` | Index `(transaction_id, created_at)`, `(booking_id, created_at)` | Append-only booking and transaction activity history |

---

### Division 07 — Finance, Accounting & Investment Management (`apps.finance`) — *Implemented in Phase 7*

| Table | Key Columns & Relationships | Constraints & Indexes | Purpose |
|---|---|---|---|
| `finance_account` | `id`, `account_code`, `name`, `account_type` (`asset`/`liability`/`equity`/`income`/`expense`), `account_category`, `parent_id`, `is_active`, `is_system_account` | `UNIQUE(account_code)`, Index `(account_type, is_active)` | Hierarchical Chart of Accounts (separates escrow, landlord payables, loans, and equity from operating revenue) |
| `finance_journal_entry` | `id`, `journal_reference`, `entry_date`, `description`, `source_division`, `source_record_type`, `source_record_id`, `idempotency_key`, `status` (`draft`/`posted`/`reversed`), `reversed_entry_id`, `posted_by_id`, `posted_at` | `UNIQUE(journal_reference)`, `UNIQUE(idempotency_key)`, Index `(status, entry_date)`, `(source_division, source_record_id)` | Immutable double-entry journal header with reversal tracking and idempotent cross-division deduplication |
| `finance_journal_line` | `id`, `journal_entry_id` (FK), `account_id` (FK → `finance_account`), `debit`, `credit`, `property_asset_id`, `project_id`, `customer_id` | `ck_fjline_single_sided_positive`, Index `(account_id, journal_entry_id)` | Balanced debit/credit ledger lines with dimensional tags |
| `finance_bank_account` | `id`, `account_code`, `account_name`, `account_kind` (`cash`/`bank`), `bank_name`, `account_number_masked`, `ledger_account_id`, `opening_balance`, `is_active`, `is_deleted` | `UNIQUE(account_code)`, `UNIQUE(account_name)` | Company cash & bank accounts (balances calculated from cleared transactions; no credentials stored) |
| `finance_bank_transaction` | `id`, `transaction_reference`, `idempotency_key`, `bank_account_id`, `counterparty_account_id`, `transaction_type`, `amount`, `status`, `is_internal_transfer`, `is_reconciled`, `journal_entry_id` | `UNIQUE(transaction_reference)`, `UNIQUE(idempotency_key)`, Index `(bank_account_id, status, transaction_date)` | Deposits, withdrawals, internal transfers (non-income/non-expense), and reconciliation |
| `finance_income` | `id`, `income_reference`, `idempotency_key`, `income_category`, `source_division`, `source_record_id`, `amount`, `income_date`, `payment_status`, `approval_status`, `journal_entry_id` | `UNIQUE(income_reference)`, `UNIQUE(idempotency_key)`, Index `(payment_status, income_date)` | Company-owned income tracker (`pending` excluded from realized totals) |
| `finance_expense` | `id`, `expense_reference`, `idempotency_key`, `expense_category`, `source_division`, `source_record_id`, `amount`, `expense_date`, `payment_status`, `paid_date`, `payment_reference`, `journal_entry_id` | `UNIQUE(expense_reference)`, `UNIQUE(idempotency_key)`, `ck_fexp_paid_requires_details`, Index `(payment_status, expense_date)` | Company expense tracker (`pending`/`approved` excluded from paid totals) |
| `finance_receivable_payable` | `id`, `reference_number`, `idempotency_key`, `entry_kind` (`receivable`/`payable`), `category`, `source_division`, `party_name`, `total_amount`, `settled_amount`, `due_date`, `status` | `UNIQUE(reference_number)`, `UNIQUE(idempotency_key)`, Index `(entry_kind, status, due_date)` | Accounts Receivable & Payable with partial settlement tracking |
| `finance_budget` | `id`, `budget_code`, `name`, `fiscal_year`, `period_type`, `scope_type`, `division_code`, `department_name`, `project_id`, `income_target`, `expense_limit`, `approved_expense_limit`, `status` | `UNIQUE(budget_code)` | Company/division/department/project budgets integrated with Division 05 `ProjectBudget` |
| `finance_tax_rate` / `finance_tax_record` | Configurable tax rules (`rate_pct`, `effective_from`) and period tax liabilities (`taxable_amount`, `tax_amount`, `filing_status`, `due_date`) | `UNIQUE(name)`, `UNIQUE(tax_reference)` | Configurable tax & statutory tracking |
| `finance_investment` | `id`, `investment_reference`, `title`, `investment_type`, `amount_invested`, `expected_return`, `actual_return`, `status`, `journal_entry_id` | `UNIQUE(investment_reference)` | Company investments & owner capital contributions (posted to Equity, never operating income) |
| `finance_loan` / `finance_loan_repayment` | Loan principal, direction (`received`/`given`), rate, maturity, and principal/interest repayments | `UNIQUE(loan_reference)`, `ck_floan_dates` | Loans tracked as liabilities/assets (never operating income) |
| `finance_sync_log` / `finance_audit_log` | Append-only synchronization audit (`UNIQUE(idempotency_key)`) and financial activity logs | `UNIQUE(idempotency_key)` | Retry-safe cross-division sync & full audit trail |

---

### Division 08 — Agent, Broker & Partner Management (`apps.agents`)

| Table | Key Columns & Relationships | Constraints & Indexes | Purpose |
|---|---|---|---|
| `agents_profile` | `id`, `user_id` (OneToOne → `accounts_user`), `agent_code`, `agent_type` (`company_agent`/`independent_agent`/`broker`), `license_number`, `experience_years`, `service_areas` (`JSON`), `verification_status` (`pending`/`verified`/`rejected`/`suspended`), `bio`, `is_public`, `is_deleted` | `UNIQUE(agent_code)`, Index `(agent_type, verification_status)` | Company agents & independent agents/brokers |
| `agents_assignment` | `id`, `agent_id` (FK → `agents_profile`), `property_id` (FK → `assets_property`), `permission_scope` (`view`/`sell`/`rent`), `assigned_by_id` (FK → `accounts_user`), `is_active` | `UNIQUE(agent_id, property_id)` | Controls which properties an independent agent can access |
| `agents_commission_agreement` | `id`, `agent_id` (FK), `deal_type` (`sale`/`rent`), `commission_rate_pct`, `flat_fee` (nullable), `effective_from`, `effective_to`, `is_active` | Index `(agent_id, is_active)` | Commission terms |
| `agents_commission_record` | `id`, `agent_id` (FK), `sale_id` (FK → `transactions_sale`, nullable), `lease_id` (FK → `rentals_lease_agreement`, nullable), `deal_value`, `commission_amount`, `status` (`calculated`/`approved`/`paid`) | Index `(agent_id, status)` | Earned commission records |
| `agents_commission_payout` | `id`, `commission_record_id` (OneToOne → `agents_commission_record`), `payout_date`, `payment_method`, `reference_no`, `status` | `UNIQUE(reference_no)` | Payout tracking (syncs paid commissions to Div 07) |

---

### Division 09 — Marketing, Advertising & Service Marketplace (`apps.marketing`)

| Table | Key Columns & Relationships | Constraints & Indexes | Purpose |
|---|---|---|---|
| `marketing_campaign` | `id`, `campaign_code`, `name`, `campaign_type` (`property`/`project`/`brand`/`service`), `objective`, `target_audience`, `budget`, `actual_spend`, `start_date`, `end_date`, `status` (`draft`/`active`/`paused`/`completed`), `is_deleted` | `UNIQUE(campaign_code)`, Index `(status, start_date)` | Marketing & ad campaigns |
| `marketing_creative_content` | `id`, `campaign_id` (FK → `marketing_campaign`), `listing_id` (FK → `marketplace_listing`, nullable), `title`, `content_type`, `asset_url`, `status` (`draft`/`review`/`approved`/`published`), `scheduled_at` | Index `(campaign_id, status)` | Banners, copy, and promotional media |
| `marketing_budget_expense` | `id`, `campaign_id` (FK), `vendor_name`, `estimated_cost`, `actual_cost`, `payment_status` (`pending`/`paid`), `expense_date` | Index `(campaign_id, payment_status)` | Marketing expenses (syncs paid spend to Div 07) |
| `marketing_service_provider` | `id`, `name`, `service_category`, `contact_email`, `contact_phone`, `rating`, `is_active` | Index `(service_category)` | Photography, digital marketing, branding vendors |
| `marketing_service_request` | `id`, `provider_id` (FK → `marketing_service_provider`), `campaign_id` (FK, nullable), `listing_id` (FK, nullable), `description`, `quoted_cost`, `status` (`requested`/`approved`/`in_progress`/`completed`/`cancelled`) | Index `(status)` | Service bookings & fulfillment |

---

### Division 10 — Analytics & Business Intelligence (`apps.analytics`)

Division 10 **does not duplicate operational tables**. It queries aggregated read-only datasets from Divisions 01–09 and Division 11 using Django ORM annotations and SQL views.

| Table (Optional Cache) | Key Columns & Relationships | Constraints & Indexes | Purpose |
|---|---|---|---|
| `analytics_report_snapshot` | `id`, `report_type`, `scope` (`platform`/`company`), `period_start`, `period_end`, `payload` (`JSON`), `generated_by_id` (FK → `accounts_user`), `created_at` | Index `(report_type, scope, created_at)` | Optional saved report snapshots for export auditing |

---

### Division 11 — Administration & HR Management (`apps.administration`)

| Table | Key Columns & Relationships | Constraints & Indexes | Purpose |
|---|---|---|---|
| `admin_platform_setting` | `id`, `key`, `value` (`JSON`), `updated_by_id` (FK → `accounts_user`), `updated_at` | `UNIQUE(key)` | Platform-level branding & system config (Platform Owner only) |
| `admin_company_profile` | `id`, `company_name`, `registration_number`, `email`, `phone`, `address`, `website`, `logo_url`, `settings` (`JSON`) | Single-row company config | Single real estate company profile & internal settings (no multi-tenant company table) |
| `admin_branch` | `id`, `name`, `code`, `address`, `phone`, `manager_id` (FK → `accounts_user`, nullable), `is_active` | `UNIQUE(code)` | Branches of the single real estate company (no redundant `company_id` FK) |
| `admin_department` | `id`, `name`, `code`, `head_id` (FK → `accounts_user`, nullable), `is_active` | `UNIQUE(code)` | Departments of the single real estate company (no redundant `company_id` FK) |
| `admin_company_document` | `id`, `title`, `category`, `file_url`, `version`, `status`, `uploaded_by_id` (FK) | Index `(category, status)` | Internal policies & company documents |
| `admin_employee_profile` | `id`, `user_id` (OneToOne → `accounts_user`), `employee_code`, `scope` (`platform`/`company`), `branch_id` (FK → `admin_branch`, nullable), `department_id` (FK → `admin_department`, nullable), `designation`, `joining_date`, `base_salary` (`DECIMAL(12,2)`), `employment_status` (`active`/`on_leave`/`resigned`/`terminated`), `is_deleted` | `UNIQUE(employee_code)`, Index `(scope, employment_status)` | HR profiles with strict Platform vs. Company scope separation |
| `admin_employee_document` | `id`, `employee_id` (FK → `admin_employee_profile`), `doc_type`, `file_url`, `status`, `uploaded_at` | Index `(employee_id)` | Restricted HR documents |
| `admin_attendance` | `id`, `employee_id` (FK), `work_date`, `check_in`, `check_out`, `status` (`present`/`absent`/`late`/`half_day`/`on_leave`) | `UNIQUE(employee_id, work_date)` | Daily attendance tracking |
| `admin_leave_request` | `id`, `employee_id` (FK), `leave_type`, `start_date`, `end_date`, `reason`, `status` (`pending`/`approved`/`rejected`), `approved_by_id` (FK → `accounts_user`, nullable) | Index `(employee_id, status)` | Employee leave workflow |
| `admin_payroll_run` | `id`, `payroll_month`, `scope` (`platform`/`company`), `total_gross`, `total_deductions`, `total_net`, `status` (`draft`/`approved`/`paid`), `processed_by_id` (FK) | `UNIQUE(payroll_month, scope)` | Monthly payroll batch |
| `admin_payslip` | `id`, `payroll_run_id` (FK → `admin_payroll_run`), `employee_id` (FK → `admin_employee_profile`), `basic_salary`, `allowances`, `deductions`, `net_salary`, `payment_status` (`pending`/`paid`), `paid_at` | `UNIQUE(payroll_run_id, employee_id)` | Individual payslips (syncs paid payroll to Div 07 once per payroll run) |

---

## 5. Relationship Summary

- **One-to-One (`1:1`):**
  - `accounts_user` ↔ `admin_employee_profile`
  - `accounts_user` ↔ `agents_profile`
  - `accounts_user` ↔ `crm_customer` (optional portal link)
  - `assets_property` ↔ `rentals_property`
  - `marketplace_enquiry` ↔ `crm_lead`
  - `crm_lead` ↔ `crm_sales_pipeline`
  - `transactions_booking` ↔ `transactions_sale`
  - `transactions_sale` ↔ `transactions_ownership_transfer`
  - `construction_unit` ↔ `construction_handover`
  - `agents_commission_record` ↔ `agents_commission_payout`
- **One-to-Many (`1:N`):**
  - `accounts_user` → `accounts_user_division_permission`
  - `assets_property` → `assets_valuation`, `assets_document`, `assets_maintenance`, `assets_status_history`, `marketplace_listing`
  - `construction_project` → `construction_milestone`, `construction_unit`, `construction_budget_expense`
  - `rentals_lease_agreement` → `rentals_rent_invoice`, `rentals_security_deposit`, `rentals_landlord_settlement`
  - `finance_journal_entry` → `finance_journal_line`
- **Many-to-Many (`M:N`):**
  - `marketplace_listing` ↔ `marketplace_amenity` (via `marketplace_listing_amenity`)
  - `agents_profile` ↔ `assets_property` (via `agents_assignment`)

---

## 6. Single-Company Role & Access Boundary Matrix

| User Category | `organization_type` | `is_platform_user` | `is_company_staff` | Authorized Scope |
|---|---|---|---|---|
| **Platform Owner / Super Admin** | `platform` | `True` | `False` | Manages platform settings, system configuration, and Platform Employees. **Does NOT automatically receive access to private company operational records.** |
| **Platform Employee** | `platform` | `True` | `False` | Accesses only assigned platform-level responsibilities; cannot access private company operational records or manage company staff. |
| **Company Admin** | `company` | `False` | `True` | Manages the real estate company's profile, branches, departments, Company Employees, roles, permissions, and operational divisions (01–11 company scope). Cannot manage Platform Employees. |
| **Company Employee** | `company` | `False` | `True` | Accesses **only** explicitly assigned divisions, subsections, and permitted CRUD/approve/export actions granted via `accounts_user_division_permission`. |
| **Independent Agent / Broker** | `independent` | `False` | `False` | Accesses only properties, leads, visits, and commission records explicitly assigned or shared via `agents_assignment`. |
| **Customer / Property Owner** | `customer` | `False` | `False` | Accesses public marketplace, own favourites, enquiries, visit requests, bookings, leases, and owned properties according to `customer_classifications`. |
