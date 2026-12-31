# 🏛️ Nepal Rastra Bank — IT Support Management & Hardware Inventory System

A full-featured, production-ready IT Support Management & Hardware Inventory System built for Nepal Rastra Bank's IT Department. This web application tracks every computer, printer, and peripheral across all departments, manages warranty lifecycles, handles hardware disposal workflows, and monitors applications, servers, backups, and disaster recovery. A public portal lets staff report and track issues without logging in.

This document covers the frontend. For the whole system, see the [main README](../README.md), the [deployment guide](../DEPLOYMENT.md), and the [database structure](../Database_structure.md).

---

## Table of Contents

- [Project Overview](#project-overview)
- [Technology Stack](#technology-stack)
- [Architecture Overview](#architecture-overview)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
  - [Running Locally](#running-locally)
  - [Docker Deployment](#docker-deployment)
- [Project Structure](#project-structure)
- [Feature Documentation](#feature-documentation)
  - [1. Authentication & Authorization](#1-authentication--authorization)
  - [2. Dashboard (Overview)](#2-dashboard-overview)
  - [3. Computer Management](#3-computer-management)
  - [4. Printer Management](#4-printer-management)
  - [5. Warranty Tracking](#5-warranty-tracking)
  - [6. Hardware Disposal Management](#6-hardware-disposal-management)
  - [7. Computer Logs & Issue Tracking](#7-computer-logs--issue-tracking)
  - [8. Public Issue Reporting Portal](#8-public-issue-reporting-portal)
  - [9. User Management](#9-user-management)
  - [10. Brand, Model & Department CRUD](#10-brand-model--department-crud)
  - [11. Bulk Import (Excel/CSV)](#11-bulk-import-excelcsv)
  - [12. Dark / Light Theme Toggle](#12-dark--light-theme-toggle)
  - [13. Bilingual Support (English / Nepali)](#13-bilingual-support-english--nepali)
  - [14. Bikram Sambat (BS) Date Conversion](#14-bikram-sambat-bs-date-conversion)
  - [15. Systems, Backup & DR Pages](#15-systems-backup--dr-pages)
  - [16. Resolution Notes Editor with Presets](#16-resolution-notes-editor-with-presets)
  - [17. Reusable UI Component Library](#17-reusable-ui-component-library)
- [API Layer](#api-layer)
- [Routing & Navigation](#routing--navigation)
- [State Management](#state-management)
- [Form Validation](#form-validation)
- [Notification System](#notification-system)
- [My Contributions (Kripa Budhathoki)](#my-contributions-kripa-budhathoki)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

---

## Project Overview

The **Hardware Inventory System** is a React-based single-page application (SPA) that serves as the central IT asset management tool for Nepal Rastra Bank. It replaces manual Excel-based tracking with a modern, real-time web interface that allows the IT department to:

- **Register, edit, and retire** every computer and printer across 50+ departments.
- **Track warranty expiration** with visual indicators (active, expiring, expired).
- **Manage hardware disposal** following NRB's compliance and audit trail requirements.
- **Log every maintenance event** with resolution tracking (Unresolved → In Progress → Resolved → Referred to Disposal).
- **Accept issue reports from any staff member** via the public portal — no login required.
- **Track reported issues** by staff code, without logging in.
- **Monitor systems**: application and server inventory, resource usage, backups, and DR readiness.
- **Import assets in bulk** from Excel/CSV files with validation and error reporting.
- **Operate bilingually** in English and Nepali (नेपाली).

### Who Uses This System?

| Role | Access | Capabilities |
|------|--------|-------------|
| **Super Admin** | Full dashboard (authenticated) | Everything, including deleting records and managing user accounts |
| **IT Support** | Full dashboard (authenticated) | View, add, and edit records; bulk import; systems pages if in the IT department |
| **Any Staff Member** | Public portals (unauthenticated) | Submit and track issue reports |

---

## Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **UI Framework** | React | 19.x | Component-based UI |
| **Language** | TypeScript | 6.x | Type safety |
| **Build Tool** | Vite | 8.x | Dev server, HMR, build |
| **Styling** | Tailwind CSS | 4.x | Utility-first CSS |
| **Routing** | React Router DOM | 7.x | Client-side SPA routing |
| **HTTP Client** | Axios | 1.x | REST API communication |
| **Form Handling** | React Hook Form + Zod | 7.x / 4.x | Declarative forms with schema validation |
| **Notifications** | SweetAlert2 | 11.x | Modals, toasts, confirmations |
| **Icons** | Lucide React | 1.x | SVG icon library |
| **Utilities** | clsx | 2.x | Conditional class names |
| **Containerization** | Docker + Docker Compose | — | One-command deployment |
| **Backend** | Django REST Framework | — | API server, in [`backend/`](../backend/) |

---

## Architecture Overview

```
┌────────────────────────────────────────────────────────────────────┐
│                         Browser (React SPA)                        │
│                                                                    │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌───────────────────┐  │
│  │  Pages   │  │Components│  │  Hooks / │  │  Context Providers│  │
│  │          │  │          │  │  Utils   │  │  (Auth + Theme)   │  │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────────┬──────────┘  │
│       │              │             │                  │             │
│       └──────────────┴─────────────┴──────────────────┘             │
│                              │                                      │
│                    ┌─────────┴──────────┐                           │
│                    │   API Layer        │                           │
│                    │  (axiosClient.ts)  │                           │
│                    │  JWT + Auto-Refresh│                           │
│                    └─────────┬──────────┘                           │
└──────────────────────────────┼──────────────────────────────────────┘
                               │ HTTP (REST)
                    ┌──────────┴──────────┐
                    │  Django Backend     │
                    │  (Port 8000)        │
                    │  PostgreSQL         │
                    └─────────────────────┘
```

---

## Getting Started

### Prerequisites

| Requirement | Minimum Version |
|------------|----------------|
| **Node.js** | 20.19 (required by Vite 8) |
| **npm** | 9+ |
| **Git** | 2.x |
| **Docker** (optional) | 24+ with Compose V2 |

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/Bijay-Raj-Sigdel/Inventory-Management.git
cd nrb-hardware-ims/frontend

# 2. Install dependencies (exact versions from lock file)
npm ci
```

### Environment Variables

To run Vite outside Docker, create `frontend/.env`:

```env
# Base URL of the Django REST API backend
VITE_BASE_URL=http://localhost:8000/api
```

> **Note:** The Docker setups use `/api`, which Nginx or the Vite proxy forwards to the backend. Vite reads this value at build time, so changing it requires a rebuild.

### Running Locally

```bash
# Start the Vite dev server with hot-module reloading
npm run dev
```

The backend must be running on port 8000, with `DEBUG=True` so that it accepts requests from another port. The development stack below provides both. The proxy in `vite.config.ts` points to the Docker host name `backend`, so it works only inside Docker.

The app will be served at **`http://localhost:5173`**. Changes to source files trigger instant browser updates.

#### Other Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server (HMR) |
| `npm run build` | TypeScript check + production build → `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint across the codebase |

### Docker Deployment

Run these from the repository root, not from `frontend/`:

```bash
# Development: Vite with hot reload on http://localhost:5173
docker compose -f docker-compose.dev.yml up --build

# Production: static build served by Nginx
docker compose up -d --build
```

The production setup needs a `.env` file. See the [deployment guide](../DEPLOYMENT.md).

---

## Project Structure

```
frontend/
├── public/                          # Static assets (favicon, images)
├── src/
│   ├── api/                         # REST API client layer
│   │   ├── axiosClient.ts           # Axios instance, JWT interceptors, token refresh
│   │   ├── authApi.ts               # Login endpoint
│   │   ├── computerApi.ts           # Computer CRUD operations
│   │   ├── printerApi.ts            # Printer CRUD operations
│   │   ├── logApi.ts                # Log CRUD + bulk delete + stats
│   │   ├── disposalApi.ts           # Disposal record CRUD
│   │   ├── brandApi.ts              # Brand CRUD
│   │   ├── computerModelApi.ts      # Computer Model CRUD
│   │   ├── printerModelApi.ts       # Printer Model CRUD
│   │   ├── department.ts            # Department CRUD
│   │   ├── dropdownApi.ts           # Shared dropdown options (dept, brand)
│   │   ├── importApi.ts             # Excel/CSV bulk import
│   │   ├── publicApi.ts             # Unauthenticated: device search, report, track, staff lookup
│   │   ├── applicationApi.ts        # Applications (system inventory)
│   │   ├── serverApi.ts             # Servers
│   │   ├── monitoringApi.ts         # Resource snapshots
│   │   ├── backupApi.ts             # Backup policies, runs, restore tests
│   │   ├── drApi.ts                 # DR setups, status logs, drills, issues
│   │   ├── dataCenterApi.ts         # Data centers
│   │   ├── staffApi.ts              # Staff directory
│   │   ├── systemDashboardApi.ts    # Fourteen dashboard indicators
│   │   ├── systemsApiUtils.ts       # Shared list/create/update helpers for the files above
│   │   ├── userApi.ts               # User management (list, create, update, delete, password reset)
│   │   └── index.ts                 # Barrel exports
│   │
│   ├── components/                  # Reusable UI components
│   │   ├── AutofillSuggestions.tsx  # Similar records offered while adding a new one
│   │   ├── Button.tsx               # Styled button variants
│   │   ├── DashboardFilterBanner.tsx # Shows the filter applied by a dashboard link
│   │   ├── DatePicker.tsx           # Custom calendar with BS date badge
│   │   ├── DonutChart.tsx           # SVG donut chart with tooltips
│   │   ├── FilterPanel.tsx          # Active filter tag bar
│   │   ├── Header.tsx               # Page header with breadcrumbs
│   │   ├── ImportModal.tsx          # Excel/CSV import wizard
│   │   ├── Input.tsx                # Form input with label/error
│   │   ├── Modal.tsx                # Animated overlay modal
│   │   ├── OperationalTable.tsx     # Table with search, filters, and paging (systems pages)
│   │   ├── Pagination.tsx           # Page navigator
│   │   ├── ResolutionNotesEditor.tsx # Rich-text resolution editor with presets
│   │   ├── SearchableSelect.tsx     # Combobox dropdown with search
│   │   ├── SearchInput.tsx          # Search bar component
│   │   ├── Select.tsx               # Styled <select> wrapper
│   │   ├── Spinner.tsx              # Loading spinner
│   │   ├── StatusBadge.tsx          # Color-coded status pills
│   │   └── Table.tsx                # Sortable data table
│   │
│   ├── constants/
│   │   └── vendors.ts               # Predefined vendor list
│   │
│   ├── context/                     # React Context providers
│   │   ├── AuthContext.tsx           # Authentication state (login, logout, bootstrap)
│   │   └── ThemeContext.tsx          # Dark/Light theme toggle
│   │
│   ├── layouts/
│   │   └── MainLayout.tsx           # Sidebar + content shell (desktop & mobile)
│   │
│   ├── locales/
│   │   └── reportIssueTranslations.ts # EN/NP translations for Issue Portal
│   │
│   ├── pages/                       # Route-level page components
│   │   ├── Landing.tsx              # Public landing page
│   │   ├── Login.tsx                # Admin login form
│   │   ├── Dashboard.tsx            # Overview with stats & charts
│   │   ├── Computers.tsx            # Computer list + CRUD
│   │   ├── ComputerDetail.tsx       # Single computer detail view
│   │   ├── ComputerForm.tsx         # Add/Edit computer form
│   │   ├── Printers.tsx             # Printer list + CRUD
│   │   ├── PrinterDetail.tsx        # Single printer detail view
│   │   ├── PrinterForm.tsx          # Add/Edit printer form
│   │   ├── Warranty.tsx             # Warranty tracking dashboard
│   │   ├── Disposal.tsx             # Hardware disposal management
│   │   ├── Logs.tsx                 # Log list with filtering & tabs
│   │   ├── LogDetail.tsx            # Single log detail view
│   │   ├── LogDetailModal.tsx       # Log detail in modal overlay
│   │   ├── LogForm.tsx              # Add/Edit log entry form
│   │   ├── Users.tsx                # User list + CRUD
│   │   ├── UserForm.tsx             # Add/Edit user form
│   │   ├── Brand.tsx                # Brand list + CRUD
│   │   ├── BrandForm.tsx            # Add/Edit brand form
│   │   ├── Model.tsx                # Model list + CRUD
│   │   ├── ModelForm.tsx            # Add/Edit model form
│   │   ├── Department.tsx           # Department list + CRUD
│   │   ├── DepartmentForm.tsx       # Add/Edit department form
│   │   ├── SystemsOverview.tsx      # Systems summary, alerts, and recent activity
│   │   ├── SystemInventory.tsx      # Applications and servers
│   │   ├── InfrastructureMonitoring.tsx # RAM and storage usage
│   │   ├── BackupMonitoring.tsx     # Backup policies, runs, restore tests
│   │   ├── DrBcpMonitoring.tsx      # DR setups, status, drills, issues
│   │   ├── ReportIssuePortal.tsx    # ⭐ Public issue reporting
│   │   └── TrackIssuePortal.tsx     # ⭐ Public issue tracking
│   │
│   ├── routes/                      # Routing configuration
│   │   ├── index.tsx                # Route tree (public + protected)
│   │   ├── paths.ts                 # Centralized path constants
│   │   ├── ProtectedRoute.tsx       # Auth guard, with an optional IT-staff check
│   │   └── PublicRoute.tsx          # Public route wrapper
│   │
│   ├── schemas/                     # Zod validation schemas
│   │   ├── auth.schema.ts           # Login form validation
│   │   ├── computerSchema.ts        # Computer form validation (30+ fields)
│   │   ├── printerSchema.ts         # Printer form validation
│   │   ├── brandSchema.ts           # Brand validation
│   │   ├── modelSchema.ts           # Model validation
│   │   ├── departmentSchema.ts      # Department validation
│   │   └── userSchema.ts            # User form validation
│   │
│   ├── services/
│   │   └── api.ts                   # Older Axios client; unused, use src/api/ instead
│   │
│   ├── types/                       # TypeScript type definitions
│   │   ├── auth.ts                  # AuthStatus, User interface
│   │   ├── log.ts                   # LogType, LogStatus, ComputerLog, LogStats
│   │   └── user.ts                  # UserRole, ManagedUser, UserPayload
│   │
│   ├── utils/                       # Utility functions
│   │   ├── accessControl.ts         # IT department check, API error messages
│   │   ├── autofill.ts              # Finds similar records for form autofill
│   │   ├── dashboardFilters.ts      # Links from dashboard figures to filtered pages
│   │   ├── dateFilter.ts            # Date-range filtering helpers
│   │   ├── logUtils.ts              # Log description parser & device resolver
│   │   ├── nepaliDate.ts            # AD ↔ BS (Bikram Sambat) date conversion
│   │   ├── sweetalert.ts            # SweetAlert2 wrapper (success, error, confirm, toast)
│   │   ├── tableFilters.ts          # Filter definitions for OperationalTable
│   │   ├── timeAgo.ts               # Relative times
│   │   └── tokenStorage.ts          # JWT token and user storage
│   │
│   ├── App.tsx                      # Root component (bootstraps auth)
│   ├── App.css                      # Base styles
│   ├── index.css                    # Global CSS + Tailwind imports
│   └── main.tsx                     # Entry point (renders App)
│
├── vite.config.ts                   # Vite + React + Tailwind, /api proxy for Docker
├── tsconfig.json                    # TypeScript config
├── eslint.config.js                 # ESLint rules
├── Dockerfile                       # Production build served by Nginx
├── Dockerfile.dev                   # Vite dev server
├── nginx.conf                       # HTTP server, reverse proxy, rate limits
├── nginx.ssl.conf.example           # HTTPS template
├── package.json                     # Dependencies & scripts
└── README.md                        # ← You are here
```

---

## Feature Documentation

### 1. Authentication & Authorization

**Files:** `AuthContext.tsx`, `axiosClient.ts`, `tokenStorage.ts`, `Login.tsx`, `ProtectedRoute.tsx`

| Aspect | Detail |
|--------|--------|
| **Method** | JWT-based (Access + Refresh tokens) |
| **Login** | Username + password form |
| **Token Storage** | Access token in memory and `sessionStorage`; refresh token in `localStorage`. The backend also sets the refresh token as an HttpOnly cookie. |
| **Auto-Refresh** | Axios response interceptor automatically refreshes expired access tokens using the refresh token. Failed refreshes trigger global logout. |
| **Role Detection** | Two roles, `Super Admin` and `IT Support`, taken from the login response. |
| **IT Staff Check** | `isItDepartmentStaff()` decides who sees the systems pages. The backend applies its own check to every request. |
| **Route Protection** | `<ProtectedRoute>` component wraps all dashboard routes; unauthenticated users are redirected to `/login/`. |
| **Session Persistence** | On app mount, `bootstrapAuth()` checks for a stored refresh token and user object to restore the session. |
| **Logout** | Clears the tokens in the browser. It does not call `authApi.logout()`, so the refresh token stays valid on the server until it expires. |

#### How the Token Refresh Queue Works

When a 401 response is received:
1. The interceptor checks if a refresh is already in progress.
2. If yes, the failed request is queued.
3. When the refresh succeeds, all queued requests are retried with the new access token.
4. If the refresh itself fails, all queued requests are rejected and the user is logged out.

---

### 2. Dashboard (Overview)

**File:** `Dashboard.tsx`

The dashboard is the first page after login. It provides a real-time overview:

- **Summary Cards** — Total computers, printers, departments, brands, and issues.
- **Donut Charts** — Visual breakdown of device statuses (Active / Inactive / Repair / Disposed) using a custom SVG `DonutChart` component.
- **Systems & DR Indicators** — Fourteen indicators as cards and a table, each linking to the matching records. Shown to IT department staff only.
- **Recent Activity Feed** — Latest log entries with time-ago formatting.
- **Quick-Navigation Links** — Direct links to Computers, Printers, Warranty, and Logs.
- **Live Clock** — Updates every second in the header area.
- **Greeting** — Personalized welcome message with user's display name and role.

---

### 3. Computer Management

**Files:** `Computers.tsx`, `ComputerDetail.tsx`, `ComputerForm.tsx`, `computerApi.ts`, `computerSchema.ts`

Full CRUD lifecycle for computer assets:

| Feature | Description |
|---------|-------------|
| **List View** | Paginated, sortable table with search (hostname, IMS code, serial no, IP) |
| **Advanced Filters** | Department, brand, model, status, RAM, storage type, OS, processor |
| **Filter Tags** | Active filters shown as dismissible pills at the top |
| **Add Computer** | Modal form with Zod validation for 30+ fields |
| **Edit Computer** | Pre-populated modal form with PATCH semantics |
| **Delete Computer** | Confirmation dialog via SweetAlert2 |
| **Detail View** | Full-page view with all specs, warranty info, and vendor details |
| **Status Badges** | Color-coded: Active (green), Inactive (gray), Repair (amber), Disposed (red) |
| **CSV Export** | Download filtered results |
| **Bulk Import** | Upload Excel/CSV via `ImportModal` component |

#### Computer Data Fields

```
IMS Code, Hostname, Serial No, Department, Brand, Model, Computer Type,
Processor, RAM, Storage Type, Storage Capacity, IP Address, Operating System,
Domain, Installed Applications, Antivirus, Security Hardening, Hotfix ID,
Hotfix Date, Purchase Date, Warranty End Date, Fiscal Year, Status,
Vendor Name, Contact Person, Office Address, Phone, Vendor Email
```

---

### 4. Printer Management

**Files:** `Printers.tsx`, `PrinterDetail.tsx`, `PrinterForm.tsx`, `printerApi.ts`, `printerSchema.ts`

Mirrors the computer management workflow:

| Feature | Description |
|---------|-------------|
| **List View** | Paginated table with search and status filters |
| **Filters** | Department, brand, model, status, printer function |
| **CRUD** | Add / Edit / Delete with form validation |
| **Detail View** | Full printer specifications page |
| **Bulk Import** | Excel/CSV upload for printers |

#### Printer Data Fields

```
Printer Name, IMS Code, Serial No, Department, Brand, Model,
Printer Function (Print / Scan / Copy / Fax), IP Address,
Hostname, Domain, Purchase Date, Warranty End Date, Fiscal Year,
Status, Vendor Name, Contact Person, Office Address, Phone, Vendor Email
```

---

### 5. Warranty Tracking

**File:** `Warranty.tsx`

A dedicated warranty lifecycle dashboard covering **both computers and printers**:

| Feature | Description |
|---------|-------------|
| **Unified View** | Merges computers and printers into a single warranty timeline |
| **Status Calculation** | Automatic: `ACTIVE`, `EXPIRING_CRITICAL` (≤30 days), `EXPIRING_WARNING` (31–90 days), `EXPIRED`, `UNSPECIFIED` |
| **Tab Filters** | ALL, ACTIVE, EXPIRING, EXPIRED, COMPUTERS, PRINTERS, UNSPECIFIED |
| **Color-Coded Badges** | Green (active), amber (expiring), red (expired), gray (unspecified) |
| **Days Remaining** | Calculated dynamically from `warranty_end_date` |
| **Inline Edit** | Edit warranty dates, the vendor, and fiscal year without leaving the page. Vendor contact details are read-only; edit them in the Django admin |
| **Disposal Referral** | One-click "Refer to Disposal" action for expired/unrepairable assets |
| **Fiscal Year Filter** | Nepali fiscal years (2075/76 – 2084/85) |
| **CSV Export** | Download filtered warranty data |
| **Pagination** | 25 rows per page |

---

### 6. Hardware Disposal Management

**File:** `Disposal.tsx`

Manages the end-of-life process for hardware assets:

| Feature | Description |
|---------|-------------|
| **Disposal Records** | Full CRUD for disposal entries |
| **Asset Linking** | Links disposal records to specific computers or printers |
| **Disposal Methods** | Auction / Sale, E-Waste Recycling, Donation / Transfer, Scrap, Physical Destruction, Write-Off, Return to Vendor |
| **Disposal Reasons** | Obsolete, Beyond Economic Repair, Physical Damage, Replaced, Lost/Stolen |
| **Approval Workflow** | `approved_by` field with options: IT Support, ASMD |
| **Data Sanitization** | Track whether data was sanitized, method used, who performed it, certificate number |
| **Salvage Value** | Record estimated salvage/auction value |
| **Tab Filters** | ALL, COMPUTERS, PRINTERS |
| **Super Admin Gate** | Delete actions restricted to Super Admin role |

---

### 7. Computer Logs & Issue Tracking

**Files:** `Logs.tsx`, `LogDetail.tsx`, `LogDetailModal.tsx`, `LogForm.tsx`, `logApi.ts`, `logUtils.ts`

The centralized log management system for all IT events:

| Feature | Description |
|---------|-------------|
| **Log Types** | `UPDATE`, `ERROR`, `MAINTENANCE`, `ASSIGNMENT`, `SECURITY`, `OTHER` |
| **Resolution Status** | `UNRESOLVED` → `IN_PROGRESS` → `RESOLVED` / `REFERRED_TO_DISPOSAL` |
| **Tab Filters** | ALL, USER_REPORTS, UNRESOLVED, IN_PROGRESS, RESOLVED |
| **Log Stats** | API-driven stats: total logs, critical errors, unresolved count, uptime % |
| **Detail Modal** | Click any log row to open a rich detail overlay |
| **Resolution Notes** | Rich editor with IT-specific presets (see [Section 16](#16-resolution-notes-editor-with-presets)) |
| **CSV Export** | Download filtered log data |
| **User Report Linking** | Logs created from the public portal are tagged with `action_source` |
| **Device Resolution** | Smart algorithm resolves hostname, IMS code, and IP from multiple overlapping fields |

#### Log Data Fields

```
Log ID, Computer (linked), Log Type, Description, Resolution Status,
Action Taken, Authorized By, Performer Role, Assigned User,
Department, IP Address, Action Source, Start Time, End Time, Log Date
```

---

### 8. Public Issue Reporting Portal

**Files:** `ReportIssuePortal.tsx`, `TrackIssuePortal.tsx`, `publicApi.ts`

Two pages that need no login. Both always use the light theme.

#### 8.1 Reporting an Issue (`/report-issue/`)

| Field | Required | Description |
|-------|----------|-------------|
| Staff Code | ✅ | Fills in the name, department, phone, and email from the latest report with the same code |
| Reporter Name | ✅ | Full name of the person reporting |
| Phone Number | ✅ | Contact phone |
| Email | ❌ | Contact email |
| Department | ❌ | Dropdown, loaded from the public API |
| Issue Category | ✅ | Hardware, Software, Network, Printer, Security, Maintenance, Other |
| Urgency | ✅ | Normal (default), High, Critical, Low |
| Description | ✅ | At least 8 characters |

After submission, a confirmation card shows the **Log ID** with a copy button.

The device selection section (inventory search and manual entry) is still in the code but hidden. Set `SHOW_DEVICE_SELECTION` to `true` in `ReportIssuePortal.tsx` to show it again.

#### 8.2 Tracking Issues (`/track-issue/`)

Staff enter their staff code to list the issues reported under it, with the status, the device, and the person handling each one.

---

### 9. User Management

**Files:** `Users.tsx`, `UserForm.tsx`, `userApi.ts`, `userSchema.ts`

Manage IT support staff accounts:

| Feature | Description |
|---------|-------------|
| **User Roles** | `Super Admin`, `IT Support` |
| **User Status** | `ACTIVE`, `INACTIVE` |
| **CRUD** | Create, read, update, delete users |
| **Password Management** | Set password on creation, reset password |
| **Avatar System** | Auto-generated initials with deterministic color palette |
| **Local Cache** | User list cached in localStorage for offline resilience |
| **Department Assignment** | Link users to departments |

---

### 10. Brand, Model & Department CRUD

**Files:** `Brand.tsx`, `BrandForm.tsx`, `Model.tsx`, `ModelForm.tsx`, `Department.tsx`, `DepartmentForm.tsx`

These are the reference-data management pages grouped under "Others" in the sidebar:

| Entity | Fields | Notes |
|--------|--------|-------|
| **Brand** | Name | e.g., Dell, HP, Lenovo, Canon |
| **Model** | Name, Brand (FK) | Links to a Brand |
| **Department** | Name | e.g., "IT", "Banking" |

All three pages follow the same UI pattern: Header → Search → Table → Add/Edit Modal → Delete Confirmation.

---

### 11. Bulk Import (Excel/CSV)

**Files:** `ImportModal.tsx`, `importApi.ts`

Upload hardware data in bulk:

| Feature | Description |
|---------|-------------|
| **File Types** | `.xlsx`, `.xls`, `.csv` |
| **Drag & Drop** | Drop zone with visual feedback |
| **Validation** | Client-side file type check + server-side row validation |
| **Results View** | Shows imported count, skipped rows, and detailed warnings |
| **Template Download** | Download a sample CSV template with the correct column headers |
| **Entity Support** | Separate import for Computers and Printers |

---

### 12. Dark / Light Theme Toggle

**Files:** `ThemeContext.tsx`, `MainLayout.tsx`

| Feature | Description |
|---------|-------------|
| **Toggle** | Sun/Moon icon button in the sidebar footer |
| **Persistence** | Saved in `localStorage` as `nrb_theme` |
| **Default** | Dark mode |
| **Implementation** | Adds/removes `dark` class on `<html>` element; all components use `dark:` Tailwind variants |
| **Override** | Public pages force light mode via `useEffect` |

---

### 13. Bilingual Support (English / Nepali)

**Files:** `reportIssueTranslations.ts`, `ReportIssuePortal.tsx`

The public issue portal supports full English/Nepali switching:

| Feature | Description |
|---------|-------------|
| **Languages** | `en` (English), `np` (Nepali / नेपाली) |
| **Toggle** | Language button in the portal header |
| **Persistence** | Saved in `localStorage` as `nrb_portal_lang` |
| **Coverage** | All labels, placeholders, buttons, error messages, categories, and urgency levels |
| **Translated Options** | Issue categories and urgency levels have both English and Nepali text |

---

### 14. Bikram Sambat (BS) Date Conversion

**Files:** `nepaliDate.ts`, `DatePicker.tsx`

Nepal uses the Bikram Sambat calendar system. This module converts AD dates to BS:

| Feature | Description |
|---------|-------------|
| **AD → BS** | Approximate conversion from Gregorian to BS date |
| **BS Badge** | DatePicker component shows the BS equivalent as a badge |
| **Month Names** | Baisakh, Jestha, Ashadh, ..., Chaitra |
| **Fiscal Year Support** | Nepali fiscal years (e.g., 2080/81) used in warranty and disposal tracking |
| **Display Format** | "15 Bhadra 2083 BS" |

---

### 15. Systems, Backup & DR Pages

Visible to IT department staff only. Other users see an "IT Department Access Only" message.

| Page | File | What it shows | What can be added |
|------|------|---------------|-------------------|
| **Systems Overview** | `SystemsOverview.tsx` | Alerts, dashboard indicators, servers by type, highest resource usage, latest backups, DR status, recent activity | — |
| **Systems Inventory** | `SystemInventory.tsx` | Applications tab and Servers tab, with the last editor and edit time | Applications, servers (both can also be edited) |
| **Infrastructure Monitoring** | `InfrastructureMonitoring.tsx` | Latest RAM and storage usage per server or computer; CPU usage is not collected | Resource snapshots |
| **Backup Monitoring** | `BackupMonitoring.tsx` | Backup policies with their latest run and restore test | Policies, runs, restore tests, staff members |
| **DR / BCP Monitoring** | `DrBcpMonitoring.tsx` | DR setups with sync status, readiness, RPO and RTO against requirements, drills, issues | DR setups, status logs, drills, issues, data centers |

#### Shared Behaviour

- **Table filters** — `OperationalTable` adds search, filters, and paging in the browser. Each page defines its filters with the helpers in `tableFilters.ts`.
- **Dashboard links** — dashboard figures open these pages with a `filter` (and sometimes `tab`) query parameter. `DashboardFilterBanner` names the filter and lets the user clear it. The rules in `dashboardFilters.ts` mirror `SystemsSummaryView` in `backend/api/views.py`; change both together.
- **Usage limits** — storage above 80% and RAM above 85% are highlighted.
- **Autofill** — when adding an application or server, `AutofillSuggestions` offers similar existing records and fills only the fields the user has not changed.

---

### 16. Resolution Notes Editor with Presets

**File:** `ResolutionNotesEditor.tsx`

A specialized rich-text editor for IT resolution documentation:

| Feature | Description |
|---------|-------------|
| **Preset Templates** | Pre-written resolution snippets for common IT tasks |
| **Categories** | Hardware, Software, Network, Security, Printer, Component, Diagnostic |
| **Examples** | RAM Reseating, Thermal Paste, OS Updates, DNS Binding, Antivirus Scan, Toner Replacement |
| **Toolbar** | Bullet list, numbered list, checklist, timestamp, code block |
| **Fullscreen Mode** | Expand editor to full viewport |
| **Preview Mode** | Toggle between edit and preview |
| **Copy / Clear** | One-click copy all text or clear the editor |
| **Search** | Filter presets by keyword |

---

### 17. Reusable UI Component Library

The main reusable components in `src/components/`:

| Component | Description |
|-----------|-------------|
| `AutofillSuggestions` | Offers similar existing records while adding a new one |
| `Button` | Primary, secondary, outline, danger, neutral, and blue variants with loading state |
| `DashboardFilterBanner` | Names the filter applied by a dashboard link, with a button to clear it |
| `DatePicker` | Full calendar popup with month/year navigation, quick presets, BS date badge |
| `DonutChart` | Animated SVG donut with gradient segments, hover tooltips, and center label |
| `FilterPanel` | Active filter tags with dismiss buttons |
| `Header` | Page title + subtitle + action buttons |
| `ImportModal` | Excel/CSV import wizard with drag-drop, validation, results |
| `Input` | Labeled text input with error state |
| `Modal` | Animated overlay with backdrop blur, close button, and configurable width |
| `OperationalTable` | Table with search, configurable filters, and paging |
| `Pagination` | Page navigation with first/prev/next/last buttons |
| `ResolutionNotesEditor` | Rich editor with IT-specific presets |
| `SearchableSelect` | Combobox with search, keyboard navigation, clear button |
| `SearchInput` | Search bar with icon |
| `Select` | Styled native select with label/error |
| `Spinner` | Loading spinner animation |
| `StatusBadge` | Color-coded status pill (Active, Inactive, Repair, etc.) |
| `Table` | Sortable, responsive data table with column definitions |

---

## API Layer

The API layer (`src/api/`) uses a centralized Axios instance with:

- **Base URL** from `VITE_BASE_URL` environment variable (default: `http://localhost:8000/api`).
- **JWT Bearer** token attached to every authenticated request via request interceptor.
- **401 Auto-Refresh** — Response interceptor catches 401 errors, refreshes the access token, retries the request, and queues concurrent failed requests.
- **Auth Failure Handler** — Global callback that triggers logout on unrecoverable auth failures.
- **Public API** — Separate Axios instance (`publicAxios`) without auth headers for the public portal endpoints.

### API Endpoints Summary

| Module | Endpoints | Auth Required |
|--------|----------|:------------:|
| `authApi` | `POST /login/`, `POST /logout/` | ❌ |
| `computerApi` | `GET/POST/PATCH/DELETE /computers/` | ✅ |
| `printerApi` | `GET/POST/PATCH/DELETE /printers/` | ✅ |
| `logApi` | `GET/POST/PATCH/DELETE /logs/`, `POST /logs/bulk_delete/`, `GET /logs/stats/` | ✅ |
| `disposalApi` | `GET/POST/PATCH/DELETE /disposals/` | ✅ |
| `brandApi` | `GET/POST/PATCH/DELETE /brands/` | ✅ |
| `computerModelApi`, `printerModelApi` | `GET/POST/PATCH/DELETE /computer-models/`, `/printer-models/` | ✅ |
| `departmentService` | `GET/POST/PATCH/DELETE /departments/` | ✅ |
| `userApi` | `GET/POST/PATCH/DELETE /users/` | ✅ |
| `importApi` | `POST /computers/import-excel/`, `POST /printers/import-excel/` | ✅ |
| `applicationApi`, `serverApi` | `GET/POST/PATCH /applications/`, `/servers/` | ✅ IT staff |
| `monitoringApi` | `GET/POST /resource-snapshots/` | ✅ IT staff |
| `backupApi` | `GET/POST /backup-records/`, `/backup-runs/`, `/restore-tests/` | ✅ IT staff |
| `drApi` | `GET/POST /dr-setups/`, `/dr-issues/`, `/dr-drills/`, `/dr-status-logs/` | ✅ IT staff |
| `dataCenterApi`, `staffApi` | `GET/POST /data-centers/`, `/staffs/` | ✅ IT staff |
| `systemDashboardApi` | `GET /dashboard/systems-summary/` | ✅ IT staff |
| `publicApi` | `GET /public/devices/`, `GET /public/departments/`, `POST /public/report-issue/`, `POST /public/track-issue/`, `GET /public/staff-lookup/` | ❌ |

The main README lists [all backend endpoints](../README.md#api-overview).

---

## Routing & Navigation

### Route Map

| Path | Component | Access | Description |
|------|-----------|--------|-------------|
| `/` | `Landing` | Public | Landing / home page |
| `/login/` | `Login` | Public | Admin login |
| `/report-issue/` | `ReportIssuePortal` | Public | Issue reporting portal |
| `/track-issue/` | `TrackIssuePortal` | Public | Issue tracking portal |
| `/dashboard/` | `Dashboard` | 🔒 Protected | Overview stats |
| `/computers/` | `Computers` | 🔒 Protected | Computer list |
| `/computers/:id` | `ComputerDetail` | 🔒 Protected | Computer detail |
| `/printers/` | `Printers` | 🔒 Protected | Printer list |
| `/printers/:id` | `PrinterDetail` | 🔒 Protected | Printer detail |
| `/warranty/` | `Warranty` | 🔒 Protected | Warranty tracker |
| `/disposal/` | `Disposal` | 🔒 Protected | Disposal records |
| `/logs/` | `Logs` | 🔒 Protected | Log list |
| `/logs/:id` | `LogDetail` | 🔒 Protected | Log detail |
| `/systems-overview/` | `SystemsOverview` | 🔒 IT staff | Systems summary |
| `/systems-inventory/` | `SystemInventory` | 🔒 IT staff | Applications and servers |
| `/infrastructure-monitoring/` | `InfrastructureMonitoring` | 🔒 IT staff | RAM and storage usage |
| `/backup-monitoring/` | `BackupMonitoring` | 🔒 IT staff | Backups and restore tests |
| `/dr-bcp-monitoring/` | `DrBcpMonitoring` | 🔒 IT staff | DR status, drills, issues |
| `/users/` | `Users` | 🔒 Protected | User management |
| `/departments/` | `Department` | 🔒 Protected | Department CRUD |
| `/brands/` | `Brand` | 🔒 Protected | Brand CRUD |
| `/models/` | `Model` | 🔒 Protected | Model CRUD |
| `/os-keys/` | Coming Soon | 🔒 Protected | OS Keys (placeholder) |
| `/other-devices/` | Coming Soon | 🔒 Protected | Other Devices (placeholder) |
| `/settings/` | Coming Soon | 🔒 Protected | Settings (placeholder) |
| `*` | 404 Page | Public | Not Found |

### Sidebar Navigation

The `MainLayout` sidebar groups routes into:
- **Primary Nav**: Overview, Logs, User Management, Computers, Printers, Warranty, Disposal
- **Systems (IT staff only)**: Systems Overview, Systems Inventory, Infrastructure Monitoring, Backup Monitoring, DR / BCP Monitoring
- **Others (Collapsible)**: Brand, Model, Departments

The sidebar features:
- Active route indicator (purple highlight + right border)
- Collapsible "Others" group with auto-expand
- In-sidebar search to filter nav items
- Dynamic page titles (updates `document.title` on navigation)
- User avatar, name, and role display
- Theme toggle + Logout buttons

---

## State Management

The app uses **React Context** for global state and **local `useState`** for component-level state:

| Context | Purpose | Key Values |
|---------|---------|------------|
| `AuthContext` | Authentication | `user`, `status`, `login()`, `logout()`, `bootstrapAuth()` |
| `ThemeContext` | Theme | `theme`, `setTheme()`, `toggleTheme()` |

No external state management library (Redux, Zustand) is used — the app is intentionally kept simple with Context + local state.

---

## Form Validation

Forms use **React Hook Form** for state management and **Zod** for schema validation:

| Schema | File | Validated Fields |
|--------|------|-----------------|
| Auth | `auth.schema.ts` | username, password |
| Computer | `computerSchema.ts` | 30+ fields with conditional requirements |
| Printer | `printerSchema.ts` | 20+ fields |
| Brand | `brandSchema.ts` | name, status |
| Model | `modelSchema.ts` | name, brand, status |
| Department | `departmentSchema.ts` | name, IP address format, status |
| User | `userSchema.ts` | name, username, email, role, status, password |

The systems pages use controlled inputs with browser validation instead.

---

## Notification System

All user-facing notifications use the `sweetalert.ts` wrapper around SweetAlert2:

| Function | Type | Usage |
|----------|------|-------|
| `showSuccessAlert()` | Centered modal | CRUD success messages |
| `showErrorAlert()` | Centered modal | Error messages |
| `showWarningAlert()` | Centered modal | Warning messages |
| `showConfirmDialog()` | Centered modal | Delete confirmations |
| `showCancelConfirmation()` | Centered modal | Discard-changes confirmation |
| `showTopRightToast()` | Top-right toast | Login/Logout notifications |

All modals are styled to match the app's design system (purple primary, rounded corners, dark mode support).

---

## My Contributions (Kripa Budhathoki)

Below is a detailed breakdown of the features and components I developed or significantly contributed to during this project.

> The network auto-detection features (items 2, 3, 6, and 8) have since been removed from the code, and the device selection section of the portal is hidden. File sizes and line numbers are from the time of writing.

### Features I Built

| # | Feature | Files | Description |
|---|---------|-------|-------------|
| 1 | **Public Issue Reporting Portal** | `ReportIssuePortal.tsx` | Built the complete 1,891-line public portal including device search, form validation, submission flow, and ticket confirmation UI |
| 2 | **Network Auto-Detection System** | `networkIp.ts`, `vite.config.ts` (plugin) | Implemented the multi-layered IP/hostname detection pipeline using dev-server probing, WebRTC ICE candidates, and localStorage fallback |
| 3 | **IP & Hostname Modals** | `ReportIssuePortal.tsx` (modal sections) | Created dual modals for manual hostname/IP entry with validation and virtual-IP filtering |
| 4 | **Toggle All Details Button** | `ReportIssuePortal.tsx` (lines 985–997) | Added the expand/collapse toggle for device specifications in the portal |
| 5 | **Bilingual Translation System** | `reportIssueTranslations.ts` | Authored the complete EN/NP translation file covering all portal labels, form fields, error messages, issue categories, and urgency levels |
| 6 | **Vite Local Network IP Plugin** | `vite.config.ts` | Custom Vite dev-server middleware that exposes OS network interfaces and hostname via `/__local_network_ip` endpoint |
| 7 | **Public API Integration** | `publicApi.ts` | Built the unauthenticated API layer for device search, auto-detection, and issue report submission |
| 8 | **Virtual IP/Hostname Filtering** | `networkIp.ts` | Implemented detection and filtering of Docker, VM, loopback, and link-local addresses |
| 9 | **Log Description Parser** | `logUtils.ts` | Created utilities to extract clean descriptions and contact info from user-submitted portal reports |
| 10 | **Bikram Sambat Date Conversion** | `nepaliDate.ts` | Implemented AD-to-BS date conversion with month name lookup for the Nepali calendar system |

### UI/UX Improvements

- Light-theme enforcement on the public portal for consistent branding.
- Smooth micro-animations on buttons (scale, transitions, hover effects).
- Responsive portal layout that works across desktop and mobile.
- Copy-to-clipboard functionality for ticket IDs.
- Language persistence across sessions via localStorage.
- Accessible ARIA attributes and keyboard navigation.

---

## Development Workflow

### For New Developers

```bash
# 1. Clone
git clone https://github.com/Bijay-Raj-Sigdel/Inventory-Management.git
cd nrb-hardware-ims/frontend

# 2. Install dependencies
npm ci

# 3. Create .env file
echo "VITE_BASE_URL=http://localhost:8000/api" > .env

# 4. Start the dev server
npm run dev

# 5. Open http://localhost:5173 in your browser
```

### Daily Workflow

```bash
# Pull latest changes
git pull origin main

# Install any new dependencies
npm ci

# Start dev server
npm run dev

# Before committing: lint
npm run lint

# Before pushing: build check
npm run build
```

### Branch Naming Convention

| Type | Pattern | Example |
|------|---------|---------|
| Feature | `feat/<short-description>` | `feat/warranty-export` |
| Bugfix | `fix/<short-description>` | `fix/token-refresh-loop` |
| Hotfix | `hotfix/<short-description>` | `hotfix/login-crash` |

---

## Coding Standards

| Rule | Standard |
|------|----------|
| **Language** | TypeScript |
| **Components** | Functional React components with hooks |
| **Styling** | Tailwind CSS utility classes (no inline styles) |
| **State** | `useState` for local, Context for global |
| **Forms** | React Hook Form + Zod schemas |
| **API Calls** | Centralized in `src/api/` — never call Axios directly from components |
| **Types** | All data shapes defined in `src/types/` |
| **Naming** | PascalCase for components, camelCase for functions/variables |
| **File Size** | If a file exceeds ~500 lines, consider splitting into sub-components |
| **Imports** | Use barrel exports (`index.ts`) where possible |

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Port 5173 already in use | Kill the process: `lsof -i :5173` → `kill <PID>` |
| API requests fail or return 404 | Check that `VITE_BASE_URL` points to the backend and ends in `/api` |
| `/api` requests fail with `npm run dev` outside Docker | Set `VITE_BASE_URL=http://localhost:8000/api` in `frontend/.env` |
| Blank page after build | Run `npm run preview` and check the browser console |
| Changes to `VITE_BASE_URL` have no effect | Rebuild the frontend; the value is read at build time |
| `npm ci` fails | Delete `node_modules` and `package-lock.json`, then run `npm install` |

---

## Contributing

1. **Create** a feature branch: `git checkout -b feat/my-feature`.
2. **Install** dependencies: `npm ci`.
3. **Develop** with `npm run dev`.
4. **Lint** your code: `npm run lint`.
5. **Build** to catch type errors: `npm run build`.
6. **Commit** with clear messages: `git commit -m "feat: add warranty CSV export"`.
7. **Push** and open a merge request with a description of the changes.

---

## License

This project is licensed under the **MIT License**.

---

<p align="center">
  <strong>Nepal Rastra Bank</strong> — Hardware Inventory System<br>
  Built with ❤️ by the NRB IT Team
</p>
