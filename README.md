# NRB Hardware Inventory System

IT inventory and support system for **Nepal Rastra Bank (NRB)**. It covers:

- **Hardware**: computers, printers, warranty, disposal, and support logs.
- **Systems**: applications, servers, software licenses, resource usage, backups, and disaster recovery (DR).
- **Public help portal**: staff can report and track IT issues without logging in.

| Part | Technology |
|---|---|
| `frontend/` | React 19, TypeScript, Vite, Tailwind CSS, served by Nginx |
| `backend/` | Python 3.12, Django 6.0, Django REST Framework, Gunicorn |
| Database | PostgreSQL 16 |

## Documentation

| Document | Contents |
|---|---|
| [DEPLOYMENT.md](DEPLOYMENT.md) | Server installation, settings, HTTPS, backups, troubleshooting |
| [Database_structure.md](Database_structure.md) | Tables, relationships, constraints, triggers |
| [frontend/README.md](frontend/README.md) | Frontend structure, pages, and conventions |

---

## 🚀 Quick Start with Docker

### 1. Configure the environment

```bash
cp .env.example .env
```

Edit `.env`. To try the production setup on your own machine, set `SECRET_KEY` and `POSTGRES_PASSWORD`, and change `BIND_IP` to `127.0.0.1`. For a real server, follow [DEPLOYMENT.md](DEPLOYMENT.md).

### 2. Start the services

```bash
docker compose up -d --build
```

On each start, the backend applies migrations and collects static files. The first time, it also loads the seed data.

### 3. Create an admin account

The backend creates the first administrator at startup if `DJANGO_SUPERUSER_USERNAME` and `DJANGO_SUPERUSER_PASSWORD` are set in `.env`. To create one by hand instead:

```bash
docker compose exec backend python manage.py createsuperuser
```

### 4. Open in a browser

- **Web application**: `http://localhost/` or `http://localhost:5173/`
- **Django admin**: `http://localhost/admin/`
- **REST API**: `http://localhost/api/`

---

## 🛠️ Development Mode (Hot Reload)

```bash
docker compose -f docker-compose.dev.yml up --build
```

Open `http://localhost:5173/`. Vite forwards `/api` to the backend, which is also available at `http://localhost:8000/`. No `.env` file is needed.

The development and production files use the same container names and database volume, so run only one at a time. The database keeps the password it was first created with. If the development backend cannot log in, the volume was probably created by the production setup.

### Tests and checks

```bash
# Backend tests, with the development stack running
docker compose -f docker-compose.dev.yml exec backend python manage.py test

# Frontend lint and production build
cd frontend
npm ci
npm run lint
npm run build
```

[GitHub Actions](.github/workflows/security.yml) defines security checks: gitleaks, Bandit, pip-audit, Semgrep, and npm audit. To scan for leaked credentials before each commit, run `pre-commit install`.

---

## 📁 Repository Structure

```text
.
├── backend/
│   ├── api/                    # Endpoints, serializers, permissions, API keys, tests
│   ├── inventory/
│   │   ├── models/             # hardware, governance, software, infrastructure, backup_dr
│   │   ├── migrations/         # Schema history, including the license triggers
│   │   └── management/         # Excel/CSV import commands
│   ├── hardware_inventory_management/  # Django settings and root URLs
│   ├── fixtures/               # Seed data for an empty database
│   ├── Dockerfile
│   ├── entrypoint.sh           # Migrate, seed, collect static files, start
│   └── requirements.txt
├── frontend/
│   ├── src/                    # Pages, components, API clients
│   ├── Dockerfile              # Production build served by Nginx
│   ├── Dockerfile.dev          # Vite development server
│   ├── nginx.conf              # HTTP reverse proxy and rate limits
│   └── nginx.ssl.conf.example  # HTTPS template
├── .github/workflows/security.yml
├── docker-compose.yml          # Production
├── docker-compose.dev.yml      # Development
├── .env.example
├── DEPLOYMENT.md
├── Database_structure.md
└── README.md
```

---

## Access Control

| Who | Access |
|---|---|
| Anyone on the network | Report an issue, track issues by staff code |
| Signed-in user | View, add, and edit hardware records and logs; edit their own account |
| IT department staff | The above, plus all systems, monitoring, backup, and DR pages |
| Super Admin | Everything, including deleting records and managing user accounts |

A user counts as IT department staff when one of these is true:

- They are a Super Admin.
- A `staff` record has a `staff_code` equal to their username, and its department is `IT`, `IT Department`, `Information Technology`, `ISD`, or `ITD`.
- No matching `staff` record exists and the account has Django's `is_staff` flag. Accounts created on the User Management page always have it.

---

## API Overview

All endpoints are under `/api/`. Except for sign-in, token, and public endpoints, requests need an `Authorization: Bearer <access-token>` header.

### Sign-in

| Endpoint | Purpose |
|---|---|
| `POST /api/login/` | Returns access and refresh tokens and the user's details; also sets the refresh token as an HttpOnly cookie |
| `POST /api/token/refresh/` | Issues new tokens from the refresh token in the body or cookie; the old refresh token stops working |
| `POST /api/logout/` | Invalidates the refresh token and clears the cookie |

By default, access tokens last 30 minutes and refresh tokens 7 days.

### Public help portal

| Endpoint | Purpose |
|---|---|
| `GET /api/public/devices/` | Search computers (`q`, `limit`) |
| `GET /api/public/departments/` | List department IDs and names |
| `POST /api/public/report-issue/` | Submit an issue; returns the log ID |
| `GET` or `POST /api/public/track-issue/` | Find issues by `staff_code`, or by `name` and `phone` |
| `GET /api/public/staff-lookup/` | Return the contact details last reported under a `staff_code` |

### Hardware and users

| Endpoint | Purpose |
|---|---|
| `/api/computers/`, `/api/printers/` | Assets |
| `/api/computer-models/`, `/api/printer-models/`, `/api/brands/`, `/api/departments/` | Reference data |
| `/api/logs/` | Support logs; also `GET /api/logs/stats/` and `POST /api/logs/bulk_delete/` |
| `/api/disposals/` | Disposal records |
| `/api/users/` | User accounts; also `POST /api/users/bulk_delete/` |
| `POST /api/computers/import-excel/`, `POST /api/printers/import-excel/` | Import `.xlsx`, `.xls`, or `.csv` files up to 10 MB |

Computers and printers return their vendor's details as `vendor_name`, `contact_person`, `office_address`, `phone`, and `vendor_email`. Sending `vendor_name`, in a request or an import, links the vendor with that name and creates it if needed. Vendors are shared between devices, so this never changes an existing vendor. Edit vendors in the Django admin.

### Systems, backup, and DR (IT department staff only)

| Resource | Endpoint | Exact-match filters |
|---|---|---|
| Software | `/api/softwares/` | `type`, `is_open_source` |
| Software versions | `/api/software-versions/` | `software`, `status` |
| Licenses | `/api/licenses/` | `software`, `vendor`, `license_type`, `status` |
| Installations | `/api/installations/` | `server`, `software_version`, `license`, `compliance_status` |
| Installation history | `/api/installation-histories/` | `installation`, `change_type` |
| Projects | `/api/projects/` | None |
| Applications | `/api/applications/` | `business_criticality` |
| Data centers | `/api/data-centers/` | None |
| Staff | `/api/staffs/` | `department`, `role` |
| Approvals | `/api/approvals/` | `subject_type`, `decision`, `requested_by`, `approved_by` |
| Audit logs | `/api/audit-logs/` | `entity_type`, `action`, `staff` |
| Servers | `/api/servers/` | `department`, `vendor`, `server_type`, `environment`, `status` |
| IP addresses | `/api/ip-addresses/` | `server`, `ip_type` |
| Repositories | `/api/repositories/` | `department`, `vendor`, `visibility`, `status` |
| Project repositories | `/api/project-repositories/` | `project`, `repository` |
| Deployments | `/api/deployments/` | `repository`, `server` |
| Access grants | `/api/access-grants/` | `repository`, `server`, `vendor` |
| APIs | `/api/apis/` | `department`, `vendor`, `repository`, `server`, `environment`, `status` |
| API consumers | `/api/api-consumers/` | `api`, `repository`, `server` |
| Resource snapshots | `/api/resource-snapshots/` | `server`, `computer` |
| Support visits | `/api/support-visits/` | `vendor`, `staff`, `visit_type` |
| Backup records | `/api/backup-records/` | `server`, `application`, `responsible_officer`, `backup_category`, `offsite_status`, `immutable_status` |
| Backup runs | `/api/backup-runs/` | `backup_record`, `status` |
| Restore tests | `/api/restore-tests/` | `backup_record`, `result` |
| DR setups | `/api/dr-setups/` | `application`, `primary_dc`, `dr_dc`, `primary_server`, `dr_server` |
| DR issues | `/api/dr-issues/` | `dr_setup`, `status`, `responsible_officer` |
| DR drills | `/api/dr-drills/` | `dr_setup`, `result` |
| DR status logs | `/api/dr-status-logs/` | `dr_setup`, `sync_status`, `failover_readiness` |

These endpoints, like the hardware ones, support create, read, update, and delete, plus `?search=` and `?ordering=`. Lists are not paginated.

### Validation rules

- A purchased license requires a vendor.
- Software that is not open source needs a matching, active license with a free seat. The database enforces this too.
- A license cannot be decommissioned, or reduced below its seats in use, while installations use it.
- A resource snapshot belongs to exactly one server or computer; an access grant to exactly one repository or server; an API consumer is exactly one repository, server, or external name.
- A DR setup needs different primary and DR data centers, and different primary and DR servers.
- An application's used storage cannot exceed its total storage.

Applications and servers also return `edited_at` and `edited_by`, which change only when an update alters the record.

### Dashboard summary

`GET /api/dashboard/systems-summary/` (alias: `/api/systems-summary/`) returns fourteen indicators and an `updated_at` time. IT department staff only.

```bash
curl -H "Authorization: Bearer <access-token>" \
  http://localhost/api/dashboard/systems-summary/
```

Each indicator has `name`, `current_value`, `previous_month`, `status`, and `remarks`:

1. Total applications
2. Total production servers
3. Total virtual machines
4. Operational systems
5. Systems with critical issues
6. Systems with warning status
7. Backup success rate, current month
8. DR synchronization compliance
9. Systems with storage above 80%
10. Systems with RAM above 85%
11. Open critical incidents
12. Pending maintenance activities
13. Overdue action items
14. DR drill compliance, last 90 days

Only the backup, synchronization, and drill rates have a real previous value. For drills, it covers the preceding 90 days. The other indicators repeat the current value in `previous_month`.

---

## Security

- **Rate limits**: Nginx and Django both limit requests, most strictly for sign-in and issue reports. Exceeding a limit returns HTTP 429.
- **Audit logs**: passwords, tokens, and similar values are redacted when an audit log is saved through the API.
- **Not in use yet**: service API keys (`manage.py create_service_api_key`) and field encryption (`api/crypto.py`) are implemented, but no endpoint accepts the keys and no field is encrypted.
