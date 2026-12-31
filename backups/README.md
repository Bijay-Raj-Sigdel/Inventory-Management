# SQL backups

The `backup` container saves the database here as plain SQL files, named by date and time in UTC:

```
nrb_20261231_090146.sql
```

When the database is created from scratch, the newest file is loaded automatically before the application starts. An existing database is never overwritten.

- To load a file from somewhere else, give it a name in the same format, with the newest date, and put it here before the first `docker compose up -d`.
- If `BACKUP_DIR` is set in `.env`, that folder is used instead of this one.
- The files contain user accounts and contact details. Git ignores them; keep them private.

See "Automatic backups" in `DEPLOYMENT.md` for more.
