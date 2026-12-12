# LeadScope Phase 6 Test Report

Date: 12 December 2026  
Environment: local Linux, Node 20+, PostgreSQL 17 in Docker, Chromium via Playwright  
Result: **all required checks passed.**

## Summary

| Check | Result |
|-------|--------|
| Backend test suite | 209 passed / 209 |
| Backend TypeScript | Passed, 0 errors |
| Backend production build | Passed |
| Frontend test suite | 62 passed / 62 |
| Frontend TypeScript | Passed, 0 errors |
| Frontend production build | Passed |
| Prisma schema validation | Valid |
| Migration status | 5 migrations, up to date |
| Production startup smoke test | Passed on port 4100 |
| Browser workflow | 34 checks passed |
| Desktop 1440×900 | Passed |
| Mobile 390×844 | Passed, no page-level horizontal overflow |
| Unexpected console errors | 0 |
| Expected security-check responses | 2 (`401` refresh after logout, `403` users API) |
| Authentication rate limit | 20 login attempts returned `401`; the next returned `429` |
| `/auth/me` after the login limit | `401`, not `429` (session reads are not throttled) |
| Backup smoke test | 57 kB custom dump, 120 TOC entries |

## Regression comparison

| Area | Phase 5 baseline | Phase 6 | Change |
|------|------------------|---------|--------|
| Backend | 201 | 209 | +8 security tests |
| Frontend | 60 | 62 | +2 client security tests |

No existing test was removed, skipped or weakened. Phase 6 added:

- `server/tests/security.test.ts` (8 tests).
- `client/tests/SecurityPhase6.test.tsx` (2 tests).

The server suite uses the isolated `leadscope_test` database and truncates it between test files. It does not touch development data.

## Commands and observed output

```text
cd server && npm test && npm run typecheck && npm run build
Test Files  9 passed (9)
Tests       209 passed (209)
Duration    100.17s
typecheck   passed
build       passed

cd client && npx vitest run && npx tsc --noEmit && npm run build
Test Files  6 passed (6)
Tests       62 passed (62)
Duration    11.24s
tsc         passed
build       passed
```

Prisma:

```text
The schema at prisma/schema.prisma is valid
5 migrations found in prisma/migrations
Database schema is up to date!
```

Prisma still prints the inherited warning about `onDelete: SetNull` on the required `Lead.createdBy` relation. It is unchanged from Phase 2 and does not block validation or migration.

## Production build and startup

- Client build output includes a main chunk of about 309.7 kB (98.7 kB gzip) and a lazy Analytics chunk of about 432.7 kB (111.5 kB gzip).
- Source maps are disabled.
- The built server started with `NODE_ENV=production` and temporary random secrets on `127.0.0.1:4100`.
- `/api/health/ready` returned `200`.
- Production response headers included CSP, HSTS, `X-Frame-Options`, `X-Content-Type-Options` and `Referrer-Policy`.
- `x-powered-by` was absent.
- The temporary process was stopped. The temporary secrets were not written to the repository.

## Browser workflow

The Playwright run used the real Vite client, Express API and PostgreSQL. It created a unique verification lead, a researcher account, a source, a note, a service assignment and follow-ups. It did not reset data.

| # | Check | Result |
|---|-------|--------|
| 1 | Admin login | Passed |
| 2 | Leads page and real list | Passed |
| 3 | Duplicate warning | Passed |
| 4 | Create lead | Passed |
| 5 | Edit lead | Passed |
| 6 | Change status | Passed |
| 7 | Change priority | Passed |
| 8 | Refresh persistence | Passed |
| 9 | Archive and restore | Passed |
| 10 | Add research source | Passed |
| 11 | Verify research source | Passed; card showed `Verified` and summary showed 100% |
| 12 | Add research note | Passed |
| 13 | Edit research note | Passed; updated title and content persisted |
| 14 | Assign service category | Passed |
| 15 | Create follow-up | Passed |
| 16 | Edit follow-up | Passed |
| 17 | Complete follow-up | Passed |
| 18 | Cancel follow-up | Passed |
| 19 | Pipeline page | Passed |
| 20 | Follow-ups page | Passed |
| 21 | Analytics date filter | Passed |
| 22 | CSV export | Passed, 2,315 characters |
| 23 | PDF export | Passed, 4,525 bytes |
| 24 | User management page | Passed |
| 25 | Create researcher account | Passed |
| 26 | Profile page | Passed |
| 27 | Admin logout | Passed |
| 28 | Refresh token revoked after logout | Passed, `401` |
| 29 | Researcher login | Passed |
| 30 | Researcher blocked from user management | Passed |
| 31 | Researcher users API blocked | Passed, `403` |
| 32 | Researcher analytics access | Passed |
| 33 | Researcher logout | Passed |
| 34 | Mobile layout | Passed, 390×844, no horizontal overflow |

The two non-2xx responses were intentional negative checks, not failures. They appear in the browser console as failed resource loads.

The narrowed authentication limiter was also checked directly on a temporary production server. Twenty wrong-password logins returned `401`; attempts 21–24 returned `429`. A `GET /api/auth/me` after that still returned `401`, confirming that normal session reads were not counted toward the login limit.

## Screenshots

All are 1440×900 unless marked mobile. Mobile images are 390×844.

| File | Page |
|------|------|
| `verification/phase6/phase6-01-dashboard.png` | Admin dashboard |
| `verification/phase6/phase6-02-leads.png` | Leads list |
| `verification/phase6/phase6-03-lead-details.png` | Lead workspace |
| `verification/phase6/phase6-04-research-sources.png` | Research sources, including a verified source |
| `verification/phase6/phase6-05-pipeline.png` | Pipeline |
| `verification/phase6/phase6-06-followups.png` | Follow-ups |
| `verification/phase6/phase6-07-analytics.png` | Analytics |
| `verification/phase6/phase6-08-analytics-7d.png` | Analytics with 7-day filter |
| `verification/phase6/phase6-09-user-management.png` | User management |
| `verification/phase6/phase6-10-profile.png` | Profile |
| `verification/phase6/phase6-11-mobile-dashboard.png` | Mobile dashboard |
| `verification/phase6/phase6-12-mobile-analytics.png` | Mobile analytics |
| `verification/phase6/phase6-13-mobile-lead-details.png` | Mobile lead workspace |
| `verification/phase6/phase6-14-research-notes.png` | Research notes after editing |

The desktop screenshots were reviewed. The mobile dashboard shows the wide audit table scrolling inside its card without page-level overflow. The mobile lead workspace preserves the header, tabs and summary cards.

## Database state after verification

The isolated test database is separate. The development database now contains verification data added by the Phase 6 browser runs:

| Table | Count |
|-------|-------|
| Users | 3 (1 admin, 2 researchers) |
| Leads | 8 |
| Sources | 4 |
| Notes | 4 |
| Service assignments | 4 |
| Follow-ups | 8 |
| Status history | 13 |
| Audit logs | 131 |

These records were created through the application, not by seed or reset. No Phase 1–5 record was deleted. The extra `Phase 6 Verification …` leads and researcher accounts can be removed manually after review if the workspace should be returned to its earlier demonstration state; this report does not delete them.

## Not tested

- No public deployment, DNS, TLS certificate, managed database or hosting provider.
- No production restore into a live environment; the backup archive was verified only.
- No multi-instance rate-limit behaviour.
- No external penetration test.
- No email, SMS or push delivery because the application has no such feature.
