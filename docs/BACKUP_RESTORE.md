# LeadScope Backup and Restore Guide

LeadScope stores all application data in PostgreSQL. There are no uploaded files, object-storage buckets or local report files to back up.

## What to back up

- The PostgreSQL database (`leadscope`).
- The server environment file (secrets) in a secret manager, separately from the database.
- The deployed release and its migration files. The source repository is the primary copy; database dumps include the `_prisma_migrations` table.

Do not store database dumps in the repository or in a public bucket. A dump contains personal data, password hashes and refresh-token hashes.

## Backup methods

### Managed PostgreSQL

Use the provider's automated daily backups and point-in-time recovery where available. Set a retention period that matches the business requirement. A common baseline is 14–30 daily backups plus a monthly archive.

Confirm that backups are enabled and that the provider stores them in a different availability zone or region.

### Manual logical backup

Use the PostgreSQL 17 client tools. The custom format is compressed and supports selective restore.

```bash
# Direct connection. Prefer a .pgpass file or the provider's secret injection,
# so the password is not in shell history.
pg_dump "$DATABASE_URL" --format=custom --file="leadscope-$(date -u +%Y%m%dT%H%M%SZ).dump"
```

For the local Docker database used in development:

```bash
docker exec leadscope-db \
  pg_dump -U leadscope -d leadscope -Fc \
  > "leadscope-$(date -u +%Y%m%dT%H%M%SZ).dump"
```

Verify the archive before moving it:

```bash
pg_restore --list leadscope-YYYYMMDDTHHMMSSZ.dump | head
```

With only the Docker image available:

```bash
cat leadscope-YYYYMMDDTHHMMSSZ.dump \
  | docker exec -i leadscope-db pg_restore -l | head
```

A valid archive lists a header such as `Archive created at`, a database name and a table-of-contents entry count.

For a plain SQL copy that is easy to inspect:

```bash
pg_dump "$DATABASE_URL" --format=plain --no-owner --no-privileges \
  --file="leadscope-$(date -u +%Y%m%dT%H%M%SZ).sql"
```

Plain SQL is larger and slower to restore. Prefer custom format for normal backups.

### Encryption and storage

- Encrypt backups at rest, either with the provider's encryption or `age`/GPG before upload.
- Store at least one copy outside the database host.
- Restrict access to the backup bucket and record who can restore.
- Set a retention schedule and delete expired copies deliberately.
- Test a restore at least quarterly and after a major schema change.

## Restore procedure

Restoring replaces data. Treat it as a destructive operation and get explicit approval.

### Rehearsal into a temporary database (recommended)

This proves the backup works without touching production.

```bash
# 1. Create an empty database on a non-production server.
createdb -h DB_HOST -U DB_USER leadscope_restore_test

# 2. Restore the archive.
pg_restore \
  --host=DB_HOST --username=DB_USER --dbname=leadscope_restore_test \
  --no-owner --no-privileges --exit-on-error \
  leadscope-YYYYMMDDTHHMMSSZ.dump

# 3. Check the important tables.
psql -h DB_HOST -U DB_USER -d leadscope_restore_test -c \
  'SELECT (SELECT count(*) FROM users) AS users,
          (SELECT count(*) FROM leads) AS leads,
          (SELECT count(*) FROM follow_ups) AS follow_ups,
          (SELECT count(*) FROM audit_logs) AS audit_logs;'

# 4. Point a temporary API instance at the restored database and open a lead.
# 5. Drop the temporary database only after the check is complete.
```

### Production restore

1. Announce a maintenance window and stop application writes.
2. Take a fresh backup of the current production database, even if it looks damaged.
3. Restore to a new empty database, not over the live one.
4. Verify row counts, the newest audit row and a login.
5. Switch `DATABASE_URL` to the restored database.
6. Start the API and check `/api/health/ready`.
7. Keep the old database until the restored instance is accepted.

If the dump is from an older application version, run `npx prisma migrate deploy` after restore.

## Migration safety

Before any release with a migration:

```bash
cd server
set -a; . /etc/leadscope/server.env; set +a
pg_dump "$DATABASE_URL" -Fc -f "pre-release-$(date -u +%Y%m%dT%H%M%SZ).dump"
npx prisma migrate status
npx prisma migrate deploy
```

Phase 1–6 migrations are additive. They do not contain `DROP`, `TRUNCATE` or `DELETE` against application tables. Do not use `prisma migrate reset` outside an isolated test database.

## Restore verification checklist

- [ ] `pg_restore --list` succeeds.
- [ ] The archive timestamp is the expected one.
- [ ] `users`, `leads`, `follow_ups`, `lead_sources`, `research_notes`, `lead_services` and `audit_logs` have rows.
- [ ] An administrator can sign in.
- [ ] A lead, its research records and its follow-ups open.
- [ ] `prisma migrate status` reports an up-to-date schema.
- [ ] The restored instance has no connection errors in its log.

## Phase 6 local verification

A custom-format dump of the development database was created with `pg_dump -Fc`. It was 57 kB and its table of contents listed 120 entries. The archive was validated with `pg_restore -l` inside the PostgreSQL container, then deleted. No restore was performed against the development database, and no existing record was deleted or reset.
