#!/usr/bin/env bash
set -e

echo "==> Running database migrations..."
python manage.py migrate --noinput

echo "==> Loading seed data if the inventory is empty..."
python manage.py seed_data

echo "==> Creating the first superuser if there is none..."
python manage.py ensure_superuser

echo "==> Collecting static files..."
python manage.py collectstatic --noinput

echo "==> Starting backend server..."
exec "$@"
