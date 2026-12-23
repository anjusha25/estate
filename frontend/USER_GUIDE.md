# KEYSTONE REAL ESTATE MANAGEMENT PLATFORM — USER GUIDE

This guide explains how visitors, customers, agents, company staff, company administrators, and platform administrators use the Keystone Real Estate Management Platform.

---

## 1. Public Website & Property Marketplace

1. **Home Page (`/`):** Use the hero search bar to search properties by keyword, location, category, or listing purpose (`For Sale`, `For Rent`, `For Lease`). Browse Featured, Recently Added, Sale, Rent, and Commercial sections, registered companies, featured agents, and submit general enquiries.
2. **Property Marketplace (`/marketplace`):** Filter approved listings by location, all 5 property categories (Residential, Commercial, Land & Plots, Industrial, Agricultural), price range, size, bedrooms, bathrooms, availability, furnishing, and features. Switch between **Grid** and **List** views, sort results, and paginate.
3. **Property Details (`/properties/:propertyId`):** View photo galleries, category-relevant specifications, interactive Leaflet location map, verified listing source details, and submit an **Enquiry** or **Request a Property Visit**. Save listings to **Favourites** (`/favourites`).
4. **Directories (`/companies`, `/agents`):** Explore approved real estate companies and verified independent agents/brokers, view their active listings, branches, and send scoped enquiries.
5. **About & Contact (`/about`, `/contact`):** Learn about platform capabilities and submit categorized general enquiries.

---

## 2. Unified Login & Registration

### 2.1 Common Sign In (`/auth/login`)
All six user categories sign in through **one common login page** using their email or username and password. Your role, organization, and dashboard are identified automatically.

**Demo Passphrase for Seeded Accounts:** `Demo@2026!`

| User Category | Demo Email | Role / Scope |
| --- | --- | --- |
| Platform Owner | `owner@keystone.demo` | Full Platform Governance (`/platform-admin`) |
| Platform Employee (Compliance) | `compliance@keystone.demo` | Company & Agent Approvals (`/platform-employee`) |
| Platform Employee (Support) | `support@keystone.demo` | Listing Moderation & Support (`/platform-employee`) |
| Company A Admin (Meridian) | `admin@meridian.demo` | Meridian Urban Realty Full Admin (`/company-admin`) |
| Company B Admin (Harborstone) | `admin@harborstone.demo` | Harborstone Commercial Full Admin (`/company-admin`) |
| Company Employee (Rentals) | `rentals@meridian.demo` | Meridian Rentals & Properties Only (`/employee`) |
| Company Employee (Finance) | `finance@meridian.demo` | Meridian Finance Only (`/employee`) |
| Company Employee (HR) | `hr@meridian.demo` | Meridian HR Only (`/employee`) |
| Company Employee (Marketing) | `marketing@meridian.demo` | Meridian Marketing Only (`/employee`) |
| Company B Employee (Projects) | `ops@harborstone.demo` | Harborstone Construction & Deals Only (`/employee`) |
| Independent Agent | `claire.agent@agents.demo` | Assigned Listings, Leads & Commissions (`/agent`) |
| Licensed Broker | `marcus.broker@agents.demo` | Commercial Multi-Company Partner (`/agent`) |
| Customer (Buyer/Tenant) | `buyer@customer.demo` | Saved Favourites, Enquiries, Rentals (`/customer`) |
| Property Owner (Owner/Landlord/Seller) | `owner.client@customer.demo` | Owned Properties, Listing Requests, Rentals (`/customer`) |

*(To test account status restrictions, try `pending.company@demo.example`, `pending.agent@demo.example`, `rejected.company@demo.example`, `suspended@demo.example`, or `disabled@demo.example` with `Demo@2026!`.)*

### 2.2 Registration & Password Reset
- **Register (`/auth/register`):** Choose **Company Registration** (creates a `Pending Approval` application with reference number), **Independent Agent / Broker** (`Pending Verification`), or **Customer / Property Owner** (instant activation with multi-select classifications).
- **Check Status (`/auth/registration-status`):** Look up any company or agent application by reference number (e.g., `APP-COMP-2026-0412`) or email.
- **Forgot / Reset Password (`/auth/forgot-password`, `/auth/reset-password`):** Enter your email to generate a demo reset link and test password reset validation.

---

## 3. Using Your Dashboard & Dynamic Sidebar

- **Dynamic Sidebar:** Displays only the dashboards, divisions (1–11), and expandable subsections you are authorized to access.
- **Top Bar:** Includes quick jump-to-division search, interactive **Notifications** popover (mark read / mark all read), and **Profile Dropdown** (My Profile, Workspace Settings, Roles & Permissions for admins, Public Website, Logout).
- **Logout:** Clicking **Logout** clears your session and returns you to the Public Website (`/`).

---

## 4. Quick Guide to the 11 Business Divisions

1. **Division 01 — Marketplace & Listings (`/divisions/properties`):** Add/edit/archive listings, approve/return/reject pending listings (requires approve permission), toggle featured/promoted status, convert enquiries to CRM leads, confirm visits, and inspect performance charts.
2. **Division 02 — Property & Asset Management (`/divisions/companies`):** Track company-owned vs managed/listed assets, review pending vs verified acquisitions, update valuations, attach documents, log maintenance, and view portfolio reports.
3. **Division 03 — CRM, Sales & Customers (`/divisions/customers`):** Manage multi-classification customers, create leads, drag/update deals across the 9-stage sales pipeline, schedule follow-ups, complete site visits, track sales handoffs to Division 06, and resolve support tickets.
4. **Division 04 — Rentals & Leasing (`/divisions/rentals`):** Manage rental units (updating occupancy syncs Division 02 assets), landlords, tenants, lease renewals with escalation, rent receipts, refundable security deposits, maintenance, and landlord settlements synced to Division 07.
5. **Division 05 — Construction & Projects (`/divisions/construction`):** Track projects, land acquisitions, permits, milestones, contractors, procurement POs, pay construction bills (syncs to Division 07), publish project units to Division 01, and track handovers/warranties.
6. **Division 06 — Bookings & Transactions (`/divisions/transactions`):** Confirm bookings, manage sales transactions, verify company purchases (updates Division 02 assets), mark installments paid (syncs to Division 07), upload agreements, review masked KYC, complete transfers, and process refunds.
7. **Division 07 — Finance & Accounting (`/divisions/finance`):** Review consolidated income, expenses, deduplicated general ledger with source division references, budgets, operating vs escrow bank accounts, receivables/payables, taxes, investments/loans, and P&L reports.
8. **Division 08 — Agents & Partners (`/divisions/agents`):** Manage company agents, independent brokers, channel partners, assign properties/leads, approve commission agreements, calculate commissions from approved agreements only, and pay commissions (syncs to Division 07).
9. **Division 09 — Marketing & Services (`/divisions/marketing`):** Create campaigns, advance creative assets to published, sync marketing leads to Division 03 CRM, pay marketing expenses (syncs to Division 07), and request external marketing services.
10. **Division 10 — Analytics & BI (`/divisions/employees`):** View consolidated KPIs (`30D`/`90D`/`YTD`), inspect all 10 division business reports with CSV export demo, and compare Monthly/Quarterly/Yearly trends.
11. **Division 11 — Administration & HR (`/divisions/operations`):** Platform users approve companies, manage subscription plans, platform staff, and global settings; Company Admins/HR manage branches, departments, policies, employees, attendance, leave approvals, and payroll (syncs to Division 07 + Salary Slip preview).
