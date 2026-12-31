# NRB Hardware Inventory System: Deployment Guide

How to deploy the system to an on-premise **Linux server** with **Docker Compose**.

---

## Architecture

| Container | Role | Reachable from |
|---|---|---|
| `nrb_hardware_frontend` | Nginx. Serves the React app, forwards `/api/`, `/admin/`, and `/static/` to the backend, and applies rate limits | `BIND_IP:FRONTEND_PORT` (port 80 by default) and `127.0.0.1:5173` |
| `nrb_hardware_backend` | Django on Gunicorn with 3 workers | `127.0.0.1:8000` (the server itself only) |
| `nrb_hardware_backup` | Saves the database to `BACKUP_DIR` | Not reachable |
| `nrb_hardware_db` | PostgreSQL 16, with data in the `postgres_data` volume | `127.0.0.1:5432` (the server itself only) |

Users connect only through Nginx, which answers only for the addresses listed in its configuration.

---

## 📋 Prerequisites

Docker Engine 24 or later with Compose V2, and Git. On Ubuntu or Debian:

```bash
sudo apt update
sudo apt install -y git docker.io docker-compose-v2
sudo systemctl enable --now docker

# Optional: run Docker without sudo. Members of this group effectively have root access.
sudo usermod -aG docker $USER
newgrp docker
```

---

## Installation

### Step 1: Clone the repository

Frontend and backend are in one repository:

```bash
sudo mkdir -p /opt/nrb-hardware && sudo chown $USER /opt/nrb-hardware
cd /opt/nrb-hardware
git clone https://github.com/Bijay-Raj-Sigdel/Inventory-Management.git
cd Inventory-Management
```

Run all later commands from this folder.

### Step 2: Create the environment file

```bash
cp .env.example .env
chmod 600 .env
openssl rand -base64 48   # use the output as SECRET_KEY
openssl rand -hex 24      # use the output as POSTGRES_PASSWORD
nano .env
```

Replace `<server-ip>` with the server's address on the NRB network:

```ini
POSTGRES_DB=nrb_hardware_db
POSTGRES_USER=nrb_user
POSTGRES_PASSWORD=<generated password>

SECRET_KEY=<generated key>
DEBUG=False
ALLOWED_HOSTS=<server-ip>,localhost,127.0.0.1,backend
CSRF_TRUSTED_ORIGINS=http://<server-ip>,http://localhost,http://127.0.0.1

BIND_IP=<server-ip>
FRONTEND_PORT=80
VITE_BASE_URL=/api

# First administrator. Put the password in single quotes if it contains $ or #.
DJANGO_SUPERUSER_USERNAME=<admin username>
DJANGO_SUPERUSER_PASSWORD=<strong password>
DJANGO_SUPERUSER_EMAIL=<admin email>

# Only while the site runs over plain HTTP. Remove these when HTTPS is set up.
SECURE_SSL_REDIRECT=False
SESSION_COOKIE_SECURE=False
CSRF_COOKIE_SECURE=False
```

Without the last three lines, the backend redirects API requests to HTTPS, which the default setup does not serve, so sign-in fails.

### Step 3: Set the server address in Nginx

Nginx drops requests for any address it does not know. If the server's address is not `192.0.2.10`, change it in `frontend/nginx.conf`:

```nginx
server_name <server-ip> localhost 127.0.0.1;
```

### Step 4: Build and start

```bash
docker compose up -d --build
docker compose ps
```

The backend waits for PostgreSQL, applies migrations, loads the [seed data](#seed-data) into an empty database, creates the first administrator, collects static files, and starts Gunicorn.

### Step 5: Check the first administrator

The backend creates the administrator from the `DJANGO_SUPERUSER_*` values in `.env` when no superuser exists. `docker compose logs backend` shows the result. Changing these values later does not change an existing account. You can remove the password from `.env` once the account exists.

To create an administrator by hand instead:

```bash
docker compose exec backend python manage.py createsuperuser
```

### Step 6: Check the deployment

```bash
curl -I http://<server-ip>/                                # expect 200
curl -i "http://<server-ip>/api/public/devices/?limit=1"   # expect 200 and JSON
```

Then sign in at `http://<server-ip>/login/`. The Django admin is at `http://<server-ip>/admin/`.

---

## Settings

Set these in `.env`, then run `docker compose up -d` to apply them. `VITE_BASE_URL` is built into the frontend, so changing it needs `docker compose up -d --build`.

| Variable | Default | Purpose |
|---|---|---|
| `SECRET_KEY` | Required | Signs sessions and tokens. Changing it signs everyone out |
| `POSTGRES_PASSWORD` | Required | Database password. Applied only when the database volume is first created |
| `POSTGRES_DB`, `POSTGRES_USER` | `nrb_hardware_db`, `nrb_user` | Database name and user |
| `POSTGRES_PORT`, `BACKEND_PORT` | `5432`, `8000` | Ports on `127.0.0.1` |
| `POSTGRES_SSLMODE` | `prefer` | The bundled database has no TLS, so `require` would fail |
| `BACKUP_DIR`, `BACKUP_INTERVAL_MINUTES` | `./backups`, `10` | Folder and interval of the [automatic backups](#automatic-backups) |
| `DJANGO_SUPERUSER_USERNAME`, `DJANGO_SUPERUSER_PASSWORD`, `DJANGO_SUPERUSER_EMAIL` | Empty | First administrator, created at startup only when no superuser exists |
| `DEBUG` | `False` | Keep `False` in production |
| `ALLOWED_HOSTS` | Empty | Comma-separated host names and addresses. Do not use `*` |
| `CSRF_TRUSTED_ORIGINS` | `http://localhost,http://127.0.0.1` | Comma-separated origins, including `http://` or `https://` |
| `CORS_ALLOWED_ORIGINS` | Empty | Needed only if another site calls the API from a browser |
| `BIND_IP`, `FRONTEND_PORT` | `127.0.0.1`, `80` | Address and port of the web application. The address must belong to this server |
| `VITE_BASE_URL` | `/api` | API address used by the frontend |
| `SECURE_SSL_REDIRECT` | `True` | Redirect HTTP requests to HTTPS |
| `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE` | `True` | Send Django admin cookies over HTTPS only |
| `SECURE_HSTS_SECONDS` | `31536000` | How long browsers must insist on HTTPS |
| `DRF_NUM_PROXIES` | `1` | Number of proxies in front of Django, used to find the client address for rate limits |
| `REDIS_URL` | Empty | Shared cache. Without it, each Gunicorn worker counts Django's rate limits separately; Nginx limits are not affected |

### Settings that `.env` does not pass on

Django also reads the variables below, but `docker-compose.yml` does not forward them. To change one, add it to the backend's `environment` list there.

- `JWT_ACCESS_MINUTES` (30) and `JWT_REFRESH_DAYS` (7)
- `THROTTLE_RATE_*`, `MAX_IMPORT_FILE_SIZE_MB` (10), `CONN_MAX_AGE` (600)
- `REFRESH_COOKIE_SECURE` (`True`), `REFRESH_COOKIE_NAME`, `REFRESH_COOKIE_SAMESITE`
- `FIELD_ENCRYPTION_KEY` and `FIELD_ENCRYPTION_KEYS`, which nothing uses yet

`GUNICORN_WORKERS` in `backend/.env.example` has no effect. The worker count is set in `backend/Dockerfile`.

---

## Seed Data

When the inventory is empty, the backend loads `backend/fixtures/brands_departments_models.json` as it starts. The file holds departments, brands, models, and vendors, as well as 87 computers and 31 printers.

Once any of these records exist, even deleted ones, the seed data is not loaded again, so restarts and updates do not change your records.

---

## 🔒 HTTPS

HTTPS is served by the frontend container, using the template `frontend/nginx.ssl.conf.example`. You need a certificate for the site's domain, such as one from the bank's certificate authority.

1. Put the certificate chain and private key on the server:

   ```bash
   sudo mkdir -p /etc/nrb-ims/certs
   sudo cp fullchain.pem privkey.pem /etc/nrb-ims/certs/
   sudo chmod 600 /etc/nrb-ims/certs/privkey.pem
   ```

2. Copy the template and replace `ims.example.com` with your domain in both `server_name` lines:

   ```bash
   sudo cp frontend/nginx.ssl.conf.example /etc/nrb-ims/nginx.conf
   sudo nano /etc/nrb-ims/nginx.conf
   ```

3. Create `docker-compose.override.yml` next to `docker-compose.yml`. Docker Compose reads it automatically:

   ```yaml
   services:
     frontend:
       ports:
         - "${BIND_IP:-127.0.0.1}:443:443"
       volumes:
         - /etc/nrb-ims/nginx.conf:/etc/nginx/conf.d/default.conf:ro
         - /etc/nrb-ims/certs:/etc/nginx/certs:ro
   ```

4. Update `.env`. Remove the three `...=False` lines, and set:

   ```ini
   ALLOWED_HOSTS=<domain>,localhost,127.0.0.1,backend
   CSRF_TRUSTED_ORIGINS=https://<domain>
   ```

5. Apply and check:

   ```bash
   docker compose up -d
   docker compose exec frontend nginx -t
   curl -I https://<domain>/
   ```

After replacing a certificate, run `docker compose exec frontend nginx -s reload`.

The backend tells browsers to use only HTTPS for this domain and its subdomains for one year. Set `SECURE_HSTS_SECONDS=300` until HTTPS is known to work. The Nginx template sends the same header with its own one-year value, so lower that one too.

> Do not put a second HTTPS proxy in front of the default `nginx.conf`. It reports every request to Django as HTTP, which causes an endless redirect.

---

## 🔄 Operations

```bash
docker compose ps                  # status
docker compose logs -f             # logs of all services
docker compose logs -f backend     # logs of one service
docker compose restart             # restart; does not apply .env changes
docker compose down                # stop; data is kept
```

> ⚠️ `docker compose down -v` also deletes the database. The next `docker compose up -d` restores it from the [automatic backups](#automatic-backups).

### Update to the latest version

[Back up the database](#-database-backup-and-restore) first, because migrations run when the backend starts.

```bash
git pull
docker compose up -d --build
docker compose logs -f backend
```

If you changed tracked files, such as `frontend/nginx.conf`, Git may ask you to commit or stash them before pulling.

---

## 💾 Database Backup and Restore

### Automatic backups

The `backup` container saves the database to `BACKUP_DIR` as plain SQL files named by date and time in UTC, such as `nrb_20261231_090146.sql`. It does this when it starts, every 10 minutes, and during `docker compose down`. It skips the save when nothing has changed. It keeps the 50 newest backups, plus the last one of each of the 60 most recent days with backups.

When the database is created again, for example after `docker compose down -v`, PostgreSQL loads the newest backup before the application starts. If that file is damaged, it tries the next older one. An existing database is never overwritten.

- **Keep the folder safe.** Set `BACKUP_DIR` to a folder outside the project, and copy it to another machine regularly. If the folder is deleted, the backups are gone.
- **Move to another machine:** copy the folder there and set `BACKUP_DIR` before the first `docker compose up -d`.
- **Go back to an older backup:** run `docker compose down -v`, move the newer files out of the folder, then run `docker compose up -d`.
- **Start with an empty database:** run `docker compose down -v`, move all files out of the folder, then run `docker compose up -d`.
- **Check it:** `docker compose ps` shows `backup` as unhealthy while backups are failing. `docker compose logs db backup` shows what was saved and restored.

The backups contain user accounts and staff contact details, so never commit them to Git. The development setup (`docker-compose.dev.yml`) has no automatic backups.

The commands below make and load a backup by hand.

If you changed `POSTGRES_USER` or `POSTGRES_DB`, use your values in these commands.

### Back up

```bash
docker compose exec -T db pg_dump -U nrb_user --clean --if-exists nrb_hardware_db \
  > backup_$(date +%Y%m%d_%H%M%S).sql
```

Copy backups to another machine and restrict access to them. They contain user accounts and staff contact details.

### Restore

This replaces the current data. If any statement fails, nothing is changed.

```bash
docker compose stop backend
cat backup_file.sql | docker compose exec -T db \
  psql -U nrb_user -d nrb_hardware_db -v ON_ERROR_STOP=1 --single-transaction
docker compose start backend
```

---

## 🩺 Troubleshooting

| Symptom | Likely cause |
|---|---|
| `POSTGRES_PASSWORD is required` or `SECRET_KEY is required` | `.env` is missing, or the value is empty |
| `cannot assign requested address` | `BIND_IP` is not an address of this server |
| The browser reports an empty response | The address is missing from `server_name` in the Nginx configuration. After editing `frontend/nginx.conf`, rebuild |
| Sign-in fails and API requests redirect to `https://` | The site runs over HTTP without `SECURE_SSL_REDIRECT=False` |
| API returns HTTP 400 for every request | The address is missing from `ALLOWED_HOSTS` |
| Django admin sign-in fails with a CSRF error | The origin is missing from `CSRF_TRUSTED_ORIGINS`, or `CSRF_COOKIE_SECURE` is `True` over HTTP |
| HTTP 429 | A rate limit was reached. Wait a minute and try again |
| `password authentication failed` in the backend logs | `POSTGRES_PASSWORD` changed after the volume was created. Restore the old value, or change the password in PostgreSQL as well |
