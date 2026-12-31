#!/bin/bash
# PostgreSQL runs this only while creating a new, empty database.
# It loads the newest usable backup from /backups. Without backups it does nothing.

# Older backups are compressed; new ones are plain SQL.
read_dump() { case "$1" in *.gz) gunzip -c "$1" ;; *) cat "$1" ;; esac; }

# The last lines prove that the file is complete. One transaction means all of it loads, or nothing.
restore_file() {
  read_dump "$1" | tail -n 20 | grep -q 'PostgreSQL database dump complete' &&
    read_dump "$1" | psql -q -v ON_ERROR_STOP=1 --single-transaction \
      -U "$POSTGRES_USER" -d "$POSTGRES_DB" > /dev/null
}

restore_newest() {
  local file found=
  while IFS= read -r file; do
    [ -n "$file" ] || continue
    found=1
    echo "[restore] Restoring $(basename "$file")..."
    if restore_file "$file"; then
      echo "[restore] Done. The database is back as it was in $(basename "$file")."
      return 0
    fi
    echo "[restore] WARNING: $(basename "$file") could not be restored; trying an older backup." >&2
  done <<< "$(find /backups -maxdepth 1 -type f \( -name 'nrb_[0-9]*.sql' -o -name 'nrb_[0-9]*.sql.gz' \) | sort -r)"

  if [ -z "$found" ]; then
    echo "[restore] No backups found; starting with a new database."
    return 0
  fi
  return 1
}

if ! restore_newest; then
  echo "[restore] ERROR: backups exist but none could be restored. Not starting with an empty database." >&2
  echo "[restore] To start empty on purpose, move the files out of the backup folder." >&2
  # Clear the half-made database so that the next start tries again.
  pg_ctl -D "$PGDATA" -m immediate -w stop > /dev/null
  rm -rf "${PGDATA:?}"/*
  exit 1
fi
