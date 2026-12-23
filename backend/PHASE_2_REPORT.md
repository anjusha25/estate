# Backend Phase 2 Report — Authentication, User Management & Role-Based Access Control

**Project:** Keystone Real Estate Management Platform  
**Phase:** Backend Phase 2 — Common JWT Authentication, Registration Workflows, Account Status Lifecycle & Granular RBAC  
**Architecture:** Single Real Estate Company Shared Management Environment (`backend/` only; `frontend/` untouched)

---

## 1. Authentication Architecture

All six user categories authenticate through **one common email-and-password authentication system** built on Django REST Framework and SimpleJWT (`djangorestframework-simplejwt==5.5.0`) with database-backed token blacklisting (`rest_framework_simplejwt.token_blacklist`):

- **Primary Login Identifier:** `email` (`USERNAME_FIELD = "email"` on `accounts.User`, case-insensitive normalized lookup).
- **Password Security:** Django's built-in PBKDF2 password hashing (`set_password` / `check_password`) and full `AUTH_PASSWORD_VALIDATORS` enforcement on registration, change-password, and password-reset flows.
- **Automatic User Identification:** Upon authentication, the backend automatically derives and returns `user_category`, `organization_type`, `role`, `account_status`, `assigned_divisions`, `assigned_subsections`, `customer_classifications`, and active `permissions` — no role selector on login.
- **Strict Response Sanitization:** Passwords, password hashes, internal Django `is_superuser`/`groups` fields, and raw reset tokens are never exposed in API responses.

---

## 2. Six User Categories & Role Structure

| User Category | `organization_type` | Provisioning Method | Initial Status | Access & Management Scope |
|---|---|---|---|---|
| **Platform Owner / Super Admin** (`platform_owner`) | `platform` | Secure management command (`create_platform_owner`) | `active` | Manages Platform Employees, platform administration (`11.1`), and account statuses. **Does NOT automatically access private company operational divisions (`02`–`09`).** |
| **Platform Employee** (`platform_employee`) | `platform` | Created by Platform Owner via `POST /api/v1/users/` | `active` | Accesses only assigned platform responsibilities; cannot be granted private company operational divisions (`02`–`09`). |
| **Company Admin** (`company_admin`) | `company` | Initial setup via `POST /api/v1/auth/register/company-admin/` (duplicate-protected) | `pending` (self) / `active` (by Platform Owner) | Manages the real estate company's Company Employees, departments, roles, permissions, and company divisions (`01`–`10`, `11.2`, `11.3`). Cannot access `11.1` Platform Admin or manage Platform Employees. |
| **Company Employee** (`company_employee`) | `company` | Created by Company Admin via `POST /api/v1/users/` | `active` | Accesses **only** explicitly assigned divisions, subsections, and actions (`view`, `create`, `edit`, `delete`, `approve`, `export`) granted by the Company Admin. |
| **Independent Agent / Broker** (`independent_agent`) | `independent` | Public registration via `POST /api/v1/auth/register/agent/` | `pending` | Blocked from login/restricted APIs until approved (`active`). Once active, restricted to `assigned` record scope. |
| **Customer / Property Owner** (`customer_owner`) | `customer` | Public registration via `POST /api/v1/auth/register/customer/` | `active` | Supports multiple simultaneous classifications (`buyer`, `seller`, `tenant`, `landlord`, `property_owner`). Restricted to `own` record scope. |

---

## 3. JWT Authentication & Token Security Details

- **Access Token Lifetime:** `60` minutes (`JWT_ACCESS_TOKEN_LIFETIME_MINUTES`).
- **Refresh Token Lifetime:** `7` days (`JWT_REFRESH_TOKEN_LIFETIME_DAYS`).
- **Custom JWT Claims:** `email`, `user_category`, `organization_type`, `account_status`.
- **Rotation & Blacklisting:** `ROTATE_REFRESH_TOKENS = True`, `BLACKLIST_AFTER_ROTATION = True`, `UPDATE_LAST_LOGIN = True`.
- **Active Account Enforcement on Refresh:** `TokenRefreshValidatedSerializer` checks `user.is_account_accessible` **before** rotating/issuing a new access token, ensuring suspended or disabled accounts are immediately cut off.
- **Logout:** `POST /api/v1/auth/logout/` blacklists the submitted refresh token so it can never be reused.
- **Password Reset:** `POST /api/v1/auth/forgot-password/` generates a cryptographically secure `secrets.token_urlsafe(32)` token, stores only its SHA-256 hash in `accounts_password_reset_token` with a 30-minute expiry (`PASSWORD_RESET_TOKEN_EXPIRY_MINUTES`), invalidates prior unused tokens, dispatches via Django's email backend, and always returns a generic `200 OK` message to prevent email enumeration.

---

## 4. API Endpoint Documentation (`/api/v1/`)

### Authentication Endpoints (`/api/v1/auth/`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/login/` | Public | Email + password login; validates `is_account_accessible`; returns `{ access, refresh, user }` |
| `POST` | `/api/v1/auth/token/refresh/` | Public | Rotates refresh token & returns fresh access token (rejects suspended/disabled/blacklisted) |
| `POST` | `/api/v1/auth/logout/` | Active User | Blacklists refresh token |
| `GET` | `/api/v1/auth/me/` | Active User | Returns authenticated user profile, organization type, role, assigned divisions/subsections, and active permissions |
| `PATCH` | `/api/v1/auth/me/` | Active User | Updates safe personal profile fields, customer multi-classifications, or independent agent onboarding profile/documents (blocks privilege escalation) |
| `POST` | `/api/v1/auth/change-password/` | Active User | Verifies current password, validates new password strength, updates password hash |
| `POST` | `/api/v1/auth/forgot-password/` | Public | Initiates hashed single-use password reset token workflow |
| `POST` | `/api/v1/auth/reset-password/` | Public | Consumes valid single-use reset token and sets new password |

### Registration Endpoints (`/api/v1/auth/register/`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/v1/auth/register/customer/` | Public | Registers Customer / Property Owner with 1+ classifications (`buyer`, `seller`, `tenant`, `landlord`, `property_owner`) |
| `POST` | `/api/v1/auth/register/agent/` | Public | Registers Independent Agent / Broker with `AgentOnboardingProfile`; status stays `pending` until approved |
| `POST` | `/api/v1/auth/register/company-admin/` | Initial Setup / Platform Owner | Creates the single real estate Company Admin; blocks duplicate Company Admins unless explicitly authorized by Platform Owner |

### User Management Endpoints (`/api/v1/users/`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/users/` | Platform Owner / Company Admin | Lists users strictly within caller's administrative scope (supports `?user_category=` & `?account_status=`) |
| `POST` | `/api/v1/users/` | Platform Owner / Company Admin | Creates `platform_employee` (Platform Owner) or `company_employee` (Company Admin); blocks cross-category creation |
| `GET` | `/api/v1/users/{id}/` | Platform Owner / Company Admin | Returns scoped user details + recent `status_history` audit entries |
| `PATCH` | `/api/v1/users/{id}/` | Platform Owner / Company Admin | Updates managed employee's profile/department/designation (prevents modifying `user_category` or `is_superuser`) |
| `PATCH` | `/api/v1/users/{id}/status/` | Platform Owner / Company Admin | Updates `account_status` (`pending`, `active`, `rejected`, `suspended`, `disabled`) and records immutable `AccountStatusHistory` |

### Role & Permission Management Endpoints (`/api/v1/permissions/`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/permissions/catalog/` | Active User | Returns the canonical 11 divisions (`01`–`11`) and subsection definitions |
| `GET` | `/api/v1/permissions/check/` | Active User | Evaluates server-side RBAC for `?division_code=&subsection_code=&action=` (`200` allowed with `record_scope`, or `403`) |
| `GET` | `/api/v1/permissions/` | Platform Owner / Company Admin | Lists scoped employee permission assignments (`?user_id=`, `?division_code=`) |
| `POST` | `/api/v1/permissions/` | Platform Owner / Company Admin | Assigns division/subsection CRUD + `approve` + `export` permission and syncs `assigned_divisions`/`assigned_subsections` |
| `PATCH` | `/api/v1/permissions/{id}/` | Platform Owner / Company Admin | Updates managed employee permission and re-syncs assigned divisions |
| `DELETE` | `/api/v1/permissions/{id}/` | Platform Owner / Company Admin | Revokes managed employee permission and re-syncs assigned divisions |

---

## 5. Permission & Account Status Workflows

- **Centralized Server-Side RBAC (`apps/accounts/permissions.py`):**
  - `IsActiveAccount`, `IsPlatformOwner`, `IsCompanyAdmin`, `IsPlatformOwnerOrCompanyAdmin`, and reusable `HasDivisionPermission` (ready for all 11 division apps in Phases 3+).
  - All 11 division codes (`01`–`11`) and their subsections are validated against `apps/accounts/constants.py`.
  - Cross-boundary rules enforced in both serializers and models: Company Admin cannot touch Platform Employees or assign `11.1`; Platform Owner cannot grant Platform Employees access to private company business divisions (`02`–`09`).
- **Account Status Lifecycle:**
  - `pending`, `active`, `rejected`, `suspended`, `disabled`.
  - Only `active` (and `is_active=True`, `is_deleted=False`) accounts pass `IsActiveAccount`, login, and token refresh.
  - Every status transition is persisted in `accounts_status_history` with `previous_status`, `new_status`, `reason`, `changed_by`, and `created_at`.

---

## 6. Database Changes & Incremental Migrations

No existing database or Phase 1 records were reset or deleted. Two incremental migration sets were applied cleanly to MySQL (`keystone_real_estate`):

1. **`accounts.0003_agentonboardingprofile_passwordresettoken_and_more`:**
   - `accounts_agent_onboarding_profile` (OneToOne with `accounts_user`)
   - `accounts_status_history` (FK to `accounts_user` + `changed_by`, composite index `(user, created_at)`)
   - `accounts_password_reset_token` (SHA-256 `token_hash` unique index, `expires_at` index, `used_at`)
2. **`token_blacklist.0001_initial` – `0012_alter_outstandingtoken_user`:**
   - SimpleJWT `token_blacklist_outstandingtoken` and `token_blacklist_blacklistedtoken` tables.

---

## 7. Frontend Integration Contract (Prepared — Frontend Untouched)

The backend responses are aligned with `frontend/src/services/apiClient.ts` and `frontend/src/types/auth.ts`:
- `POST /api/v1/auth/login/` returns `{ access, refresh, user }`.
- `user` includes `id`, `username`, `first_name`, `last_name`, `name`, `email`, `organization_type`, `user_category`, `role`, `subcategory`, `department`, `designation`, `account_status`, `assigned_divisions`, `assigned_subsections`, `customer_classifications`, `agent_profile`, and `permissions`.
- All error responses follow `{ status, code, message, field_errors? }`.
- **Required Frontend Updates During Later Integration Phase:**
  1. Replace mock `authService.ts` / `localStorage` demo login with `POST /api/v1/auth/login/`, `/token/refresh/`, `/logout/`, and `/auth/me/`.
  2. Map `organization_type` (`platform` / `company` / `independent` / `customer`) instead of legacy multi-company `organizationId` / `X-Company-ID`.
  3. Retire `/auth/register/company` (multi-company SaaS registration) in favor of the single-company architecture.
  4. Map division codes `"01"`–`"11"` from `/api/v1/permissions/catalog/` to frontend sidebar routes.

---

## 8. Verification & Test Results

Executed against live **MySQL 8.0.46** (`test_keystone_real_estate` test database):
- `python manage.py check` → `System check identified no issues (0 silenced).`
- `python manage.py test apps.core apps.accounts --verbosity=2` → **11/11 tests passed** (4 Phase 1 foundation tests + 7 comprehensive Phase 2 auth, registration, password reset, status lifecycle, RBAC, and cross-boundary security tests).

---

## 9. Known Limitations (Intentional Phase 2 Boundaries)

- Password reset emails currently use Django's console email backend (`DJANGO_EMAIL_BACKEND`) in local development; SMTP credentials will be configured for staging/production deployment.
- File uploads for agent verification documents currently accept document reference metadata (`document_references`); binary file storage (local media / S3) will be attached when Division 08 / media storage is implemented.
- Detailed operational models and CRUD endpoints for Divisions 01–11 are intentionally deferred to Phases 3+ (all 11 app scaffolds remain intact).
