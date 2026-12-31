#!/bin/bash
# Saves the database to /backups at startup, every BACKUP_INTERVAL_MINUTES, and at shutdown.
# restore.sh loads the newest of these files when the database is created again.
set -uo pipefail

DIR=/backups
INTERVAL=$(( ${BACKUP_INTERVAL_MINUTES:-10} * 60 ))
KEEP_RECENT=50   # newest backups, whatever their age
KEEP_DAYS=60     # plus the last backup of each of this many days

log() { echo "[backup] $*"; }

# The \restrict lines hold a random token, so they differ between identical dumps.
content() { gunzip -c "$1" | grep -vE '^\\(un)?restrict ' | sha256sum; }

newest() { ls -1 "$DIR"/nrb_*.sql.gz 2>/dev/null | sort | tail -n 1; }

prune() {
  ls -1 "$DIR"/nrb_*.sql.gz | sort -r | awk -v recent="$KEEP_RECENT" -v days="$KEEP_DAYS" '
    { day = $0; sub(/.*nrb_/, "", day); day = substr(day, 1, 8) }
    !(day in seen) { seen[day] = 1; if (++n <= days) next }
    NR > recent { print }
  ' | while IFS= read -r old; do rm -f -- "$old"; done
}

backup() {
  local ready last file tmp="$DIR/.partial.sql.gz"
  ready=$(psql -tAc "SELECT to_regclass('public.django_migrations') IS NOT NULL") || return 1
  if [ "$ready" != "t" ]; then
    log "The database has no tables yet; nothing to save."
    return 0
  fi

  pg_dump --no-owner --no-privileges | gzip -n > "$tmp" || return 1
  last=$(newest)
  if [ -n "$last" ] && [ "$(content "$tmp")" = "$(content "$last")" ]; then
    rm -f "$tmp"
    return 0
  fi

  file="$DIR/nrb_$(date -u +%Y%m%d_%H%M%S).sql.gz"
  # restore.sh runs as the postgres user, so that user must be able to read the file.
  chown postgres "$tmp" 2>/dev/null
  chmod 600 "$tmp" 2>/dev/null
  mv "$tmp" "$file" || return 1
  log "Saved $(basename "$file")."
  prune
}

# The container reports unhealthy while backups are failing.
run() {
  if backup; then touch /tmp/backup-ok; else rm -f /tmp/backup-ok; log "ERROR: backup failed."; fi
}

stopping=
sleeper=
trap 'stopping=1; [ -n "$sleeper" ] && kill "$sleeper" 2>/dev/null' TERM INT

while [ -z "$stopping" ]; do
  run
  [ -n "$stopping" ] && break
  sleep "$INTERVAL" &
  sleeper=$!
  wait "$sleeper"
done

log "Stopping; saving a final backup."
run
