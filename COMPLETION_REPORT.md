# LeadScope Completion Report — Phases 1 to 6

Date: 12 December 2026
Scope: Complete LeadScope application. Phase 6 covers the final security, reliability, frontend, performance, database, production-configuration and end-to-end audit.
Status: **Phase 1 complete. Phase 2 complete. Phase 3 complete. Phase 4 complete. Phase 5 complete. Phase 6 complete.**

Nothing was committed, pushed, published or deployed. No hosting cost was incurred.

## Phase 6 completion record

### Summary

Phase 6 is the final quality and deployment-preparation phase. It audited authentication, authorization, tokens, validation, exports, headers, rate limiting, database use and every major page. It fixed confirmed defects, added focused regression tests, ran the full suite, built both production bundles, started the production server, took a real database backup and ran a 34-step browser workflow at desktop and mobile sizes.

The application remains functionally the same as Phase 5. The UI design was not redesigned. No database migration was needed. Existing records were preserved.

### Final result

| Requirement | Result |
|-------------|--------|
| Critical security vulnerabilities | None unresolved |
| High-severity findings | 4 found and fixed |
| Medium-severity findings | 8 found and fixed |
| Low-severity findings | 7 addressed |
| All existing features | Passed |
| Backend tests | 209 / 209 passed |
| Frontend tests | 62 / 62 passed |
| Server typecheck and build | Passed |
| Client typecheck and build | Passed |
| Prisma validation | Passed |
| Migration status | 5 migrations, up to date |
| Browser workflows | 34 / 34 passed |
| Desktop 1440×900 | Passed |
| Mobile 390×844 | Passed, no page-level horizontal overflow |
| Production startup smoke test | Passed |
| Backup and archive verification | Passed |
| Documentation | Complete |
| Public deployment | Not performed |

### Security findings fixed

Detailed evidence is in `docs/SECURITY_AUDIT.md`.

| Severity | Finding | Fix |
|----------|---------|-----|
| High | Logout could not receive the refresh cookie because of the cookie path. | Cookie path is `/api/auth`; old and new paths are cleared. |
| High | The client never called the server logout route, so the refresh token stayed valid. | `AuthContext` calls `POST /auth/logout` before clearing local state. |
| High | A CSRF token length mismatch caused a `500`. | Length check returns `403 CSRF_INVALID`. |
| High | Lead websites accepted `javascript:` URLs. | Server accepts only `http`/`https`; client link guard added. |
| Medium | Partial lead `PATCH` cleared omitted fields. | Omitted fields are preserved; only explicit `null` clears. |
| Medium | Archived follow-ups could be completed or cancelled. | `FOLLOW_UP_ARCHIVED` guard on edit, complete and cancel. |
| Medium | Password changes did not revoke refresh sessions. | Active refresh tokens are revoked. |
| Medium | Concurrent refresh requests could issue two token pairs. | Atomic claim; reuse revokes the token family. |
| Medium | CORS returned an allowed origin for disallowed origins. | Origin callback rejects unknown origins. |
| Medium | `trust proxy` was always enabled, allowing rate-limit spoofing. | Opt-in through `TRUST_PROXY=1`. |
| Medium | Report generation had no rate limit. | 60 reports per 15 minutes per client. |
| Medium | Public registration was always available in production. | Disabled by default in production; client hides it. |
| Low | `GET /leads/:id` and duplicate routes lacked explicit role middleware. | Both require `ADMIN` or `RESEARCHER`. |
| Low | Researcher could open admin user pages; `/users/new` had no route. | Admin-only client guard and missing route added. |
| Low | Password minimum differed between forms and API. | 12 characters on Register and New User. |
| Low | Production source maps were published. | Disabled in Vite production build. |
| Low | `x-powered-by` exposed Express. | Disabled. |
| Low | Migrations were ignored by `.gitignore`. | Ignore rule removed. |
| Low | `/auth/me` counted toward the login limit. | Only login, register and refresh count. |

Verified controls include bcrypt hashing, separate JWT secrets, refresh rotation and reuse detection, revocation on logout and password change, HttpOnly/Secure/SameSite cookies, CSRF double-submit validation, strict Zod schemas, Prisma parameterized queries, RBAC on all business routes, the last-admin guard, CSV formula-injection protection, report permission checks and production environment validation.

### Reliability and backend changes

- Partial updates no longer erase fields.
- Archived follow-ups reject invalid lifecycle actions.
- Refresh rotation is atomic under concurrency.
- Logout works with an expired access token but a valid refresh cookie.
- Readiness endpoint added at `/api/health/ready`.
- Error responses keep stable codes and request IDs. Unexpected errors return a generic message.
- Report and authentication limits were separated. Session reads no longer exhaust the login limit.
- Production startup rejects weak or duplicate JWT secrets, non-HTTPS origins and short bootstrap passwords.
- No dead code was removed where it could affect compatibility. The existing API paths are unchanged.

### Frontend changes

- User management and user detail routes require an administrator. `/users/new` is registered.
- Register and New User enforce the 12-character password policy.
- External website links are rendered only for HTTP/HTTPS values.
- The session provider verifies the user through `/auth/me`, retries once through the refresh cookie, and sends a server logout.
- Phase 6 preserved the then-current design, page structure, tables, charts, dialogs and mobile sidebar.
- Browser checks covered loading, error, empty and confirmation states across the main pages.
- A later UI refresh replaced the teal palette with a Ferrari-inspired system: near-black canvas, Rosso Corsa accent, sharp corners, uppercase labels and a lead-intelligence network image on the auth pages. Features and routes did not change.

### Performance review

No new optimization was added because the review did not find a measured regression:

- Analytics remains a lazy-loaded route; it is the only large Recharts chunk.
- Lead lists are paginated with a bounded page size.
- Dashboard and lead queries use indexed filters and selected columns.
- The pipeline loads all active leads, which is appropriate at the current data size and remains a documented limit.
- Reports stream into a buffer, not the filesystem; the report rate limit caps expensive generation.
- No premature caching or dependency was introduced.

### Database and backup

- No schema change or migration was needed.
- `prisma validate`: valid.
- `prisma migrate status`: five migrations, database schema up to date.
- No `DROP`, `TRUNCATE`, `DELETE` or reset was used.
- A custom-format `pg_dump` of the development database produced a 57 kB archive with 120 table-of-contents entries. It was listed with `pg_restore -l` and deleted.
- Backup and restore procedures are documented in `docs/BACKUP_RESTORE.md`. A production restore was not performed.

Development database after browser verification:

| Table | Count |
|-------|-------|
| Users | 3 |
| Leads | 8 |
| Sources | 4 |
| Research notes | 4 |
| Service assignments | 4 |
| Follow-ups | 8 |
| Status history | 13 |
| Audit logs | 131 |

The increase comes from the Phase 6 browser workflow, which created its own lead, researcher account, research rows, follow-ups and audit events. No earlier record was deleted.

### Production configuration

- `server/.env.example` and `client/.env.example` contain placeholders only.
- Production requires HTTPS, a real PostgreSQL URL, two independent secrets of at least 32 characters and an exact `CLIENT_ORIGIN`.
- Same-origin deployment behind Nginx or Caddy is documented, with a systemd unit, health checks, migration commands, rollback steps and hosting options.
- The built server started in production mode on `127.0.0.1:4100` with temporary secrets. `/api/health/ready` returned `200`, and CSP, HSTS, frame, referrer and content-type headers were present.
- The client build has source maps disabled and registration hidden by default.
- No public deployment, DNS record, TLS certificate or hosting account was created.

### Test results

| Suite | Result |
|-------|--------|
| Backend full suite | 9 files, 209 tests passed, 100.17 s |
| Frontend full suite | 6 files, 62 tests passed, 11.24 s |
| Server typecheck | Passed, 0 errors |
| Client typecheck | Passed, 0 errors |
| Server build | Passed |
| Client build | Passed |
| Prisma validate | Valid |
| Prisma migrate status | Up to date |

Phase 6 added `server/tests/security.test.ts` (8 tests) and `client/tests/SecurityPhase6.test.tsx` (2 tests). The previous baseline was 201 backend and 60 frontend tests. No test was removed, skipped or weakened.

Browser workflow: 34 checks passed, including admin and researcher login, RBAC, lead create/edit/archive/restore, duplicate warning, source creation and verification, note creation and editing, service assignment, status, priority, follow-up create/edit/complete/cancel, pipeline, follow-ups page, analytics filters, CSV, PDF, user management, profile, logout and refresh revocation, researcher restrictions, and mobile layout. The only non-2xx responses were the intentional `401` refresh-after-logout and `403` researcher users API checks.

### Screenshots

All Phase 6 screenshots are in `verification/phase6/`:

- `phase6-01-dashboard.png`
- `phase6-02-leads.png`
- `phase6-03-lead-details.png`
- `phase6-04-research-sources.png`
- `phase6-05-pipeline.png`
- `phase6-06-followups.png`
- `phase6-07-analytics.png`
- `phase6-08-analytics-7d.png`
- `phase6-09-user-management.png`
- `phase6-10-profile.png`
- `phase6-11-mobile-dashboard.png`
- `phase6-12-mobile-analytics.png`
- `phase6-13-mobile-lead-details.png`
- `phase6-14-research-notes.png`

Desktop is 1440×900. Mobile is 390×844.

### Deliverables

| Deliverable | Location |
|-------------|----------|
| Final security audit | `docs/SECURITY_AUDIT.md` |
| Architecture summary | `docs/ARCHITECTURE.md` |
| Production readiness checklist | `docs/PRODUCTION_READINESS.md` |
| Deployment guide | `docs/DEPLOYMENT.md` |
| Backup and restore guide | `docs/BACKUP_RESTORE.md` |
| Final test report | `docs/TEST_REPORT.md` |
| Known limitations | This report and README |
| Screenshots | `verification/phase6/` |
| Updated README | `README.md` |
| Updated completion report | This file |

### Completion conditions

| Condition | Status |
|-----------|--------|
| No unresolved critical vulnerability | Met |
| All existing features work | Met in local tests and browser run |
| All regression tests pass | Met, 209 backend and 62 frontend |
| TypeScript checks pass | Met |
| Both production builds pass | Met |
| Database migrations valid | Met |
| Browser workflows pass | Met, 34 checks |
| Mobile and desktop layouts work | Met at 1440×900 and 390×844 |
| Documentation complete | Met |
| Deployment instructions verified | Prepared and locally smoke-tested; no public deployment |

### Phase 6 known limitations

- Access tokens remain in `localStorage`. A successful XSS could read them. React escaping, URL validation, a strict CSP recommendation and the HttpOnly refresh cookie reduce the exposure. Moving the access token to memory would require a session-flow change and was not done.
- LeadScope is single-tenant. Every researcher can read and modify every lead by design. Cross-tenant isolation needs a new organization key and scoped queries.
- No MFA. No email-verification enforcement. Public registration is disabled by default in production.
- Rate limits are stored in process memory and are per instance. A multi-instance deployment needs a shared store such as Redis.
- Rate limiting depends on correct proxy trust. Set `TRUST_PROXY=1` only behind one trusted proxy.
- The audit is code and local-runtime based. No external penetration test was performed.
- No production restore was performed; the backup archive was created and validated only.
- No public deployment, DNS, certificate or hosting account was created.
- Phase 6 verification data remains in the development database: `Phase 6 Verification ...` leads and researcher accounts. It was not deleted because the phase required preservation of existing records.

### Phase 6 result

Phase 6 is complete. All required local checks passed, no unresolved critical security issue remains, and the production deployment path is documented and smoke-tested. Nothing was committed, pushed, published or deployed.

## Phase 5 completion record

### Summary

Phase 5 adds a dedicated `/analytics` workspace. It uses real PostgreSQL data for 12 KPI cards and for lead, pipeline, follow-up and research charts. Shared filters apply to every section. CSV and PDF exports use the same filtered data. Phase 5 reuses the existing Phase 1–4 models and adds no database migration.

All Phase 1–4 features remain in place. The full regression suite passed: 201 backend tests and 60 frontend tests. Server and client typechecks and production builds passed. A real browser check passed with 0 console errors and 0 failed API responses.

### Database

- No new table, column, enum, index or migration was needed.
- Phase 5 reads the existing `leads`, `lead_sources`, `research_notes`, `lead_services`, `lead_status_history`, `follow_ups`, `service_categories`, `users` and `audit_logs` tables through Prisma.
- The schema still has 5 migrations. `prisma migrate status` reports that the database schema is up to date.
- No `DROP`, `TRUNCATE`, `DELETE` or database reset was used.
- Read-only counts after verification: 4 leads (2 archived), 1 user, 1 source, 1 research note, 1 service assignment, 3 follow-ups, 9 status-history rows, 4 service categories and 92 audit logs. The Phase 1–4 records remain.

### Analytics KPIs

| KPI | Definition |
|-----|------------|
| Total leads | All leads in scope, including archived leads |
| Active leads | Leads in scope that are not archived |
| Archived leads | Archived leads in scope |
| Converted leads | Leads whose current status is `CONVERTED` |
| Conversion rate | Converted leads ÷ total leads in scope × 100; 0 when there are no leads |
| High or urgent | Leads with `HIGH` or `URGENT` priority |
| Pending follow-ups | Follow-ups in scope with status `PENDING` |
| Overdue follow-ups | Pending follow-ups whose `dueAt` is before the current time |
| Completed follow-ups | Follow-ups in scope with status `COMPLETED` |
| Total sources | Source records for leads in scope |
| Verified sources | Sources marked as verified |
| Research notes | Research notes for leads in scope |

### Filters

Shared filters: date range (`7d`, `30d`, `90d`, all time or a custom range), industry, location, lead status, priority, service category, research user and follow-up status. A missing range means all time. A custom range requires both a start date and an end date. Dates use UTC calendar days, and the end date is inclusive.

Unknown fields, invalid dates and reversed custom ranges return `400 VALIDATION_ERROR`. All routes require authentication and the existing `ADMIN` or `RESEARCHER` role.

### Charts and tables

The page uses the existing Recharts dependency. It shows lead status, priority, industry, location and service-category distributions, plus lead and conversion trends. Pipeline charts show stage counts and high-priority stages. Follow-up charts show status, priority, assignee and trend data. Research charts show source types, verification, note types, service confidence and research trend.

Every chart has an accessible label and a keyboard-openable data table. Loading, empty and error states are present. The layout uses the current Ferrari-inspired dark editorial design.

### API endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/analytics/overview` | 12 KPI values |
| GET | `/api/analytics/leads` | Lead distributions, trends and recent leads |
| GET | `/api/analytics/pipeline` | Active stage counts, priority counts, stage conversion and average stage time |
| GET | `/api/analytics/follow-ups` | Status, priority, assignee, completion rate and trend |
| GET | `/api/analytics/research` | Source, verification, note, confidence and trend data |
| GET | `/api/analytics/filters` | Real industries, locations, service categories and researchers |
| GET | `/api/reports/leads.csv` | Filtered lead CSV, or selected leads intersected with filters |
| GET | `/api/reports/follow-ups.csv` | Filtered follow-up CSV |
| GET | `/api/reports/research.csv` | Filtered research CSV |
| POST | `/api/reports/pdf` | PDF report from `{ reportType, filters, leadId? }` |

The PDF report types are `LEAD_SUMMARY`, `PIPELINE_PERFORMANCE`, `FOLLOW_UP`, `RESEARCH_ACTIVITY` and `LEAD_DETAILS`. `LEAD_DETAILS` needs a lead ID that also matches the filters.

### Frontend

- `client/src/pages/AnalyticsPage.tsx` is the analytics page. It has KPI cards, charts, data tables, metric notes and an export panel.
- `AnalyticsFiltersBar.tsx` provides shared filters and validates custom date ranges.
- `KpiGrid.tsx` shows the 12 KPIs with loading skeletons.
- `ChartCard.tsx` handles responsive charts, empty states and accessible data tables.
- `ExportPanel.tsx` selects the report type, optional leads for CSV, previews the report and downloads CSV or PDF files.
- `useAnalytics.ts` loads all analytics sections in parallel and exposes filter options plus error and retry states.
- `client/src/lib/analytics.ts` holds types, labels, query building and report definitions.
- `/analytics` is a lazy route for `ADMIN` and `RESEARCHER`. The sidebar now shows an enabled Analytics item.

### Metric details

- Lead metrics use `leads.createdAt`. Archived leads are included in lead KPIs and distributions. Pipeline metrics exclude archived leads.
- The conversion trend uses the first stored `LeadStatusHistory` row for `CONVERTED` in the selected range. A lead with no conversion history does not create a made-up event.
- Stage conversion uses stored history: leads that reached the target stage ÷ leads that reached the source stage. Leads without history are excluded.
- Average stage time uses the gap between history rows. For the current stage, it uses the time since the last change.
- Follow-up metrics use `follow_ups.createdAt` and the lead filters. Overdue means pending with a due date before now. Upcoming means pending with a due date at or after now.
- Follow-up assignee grouping uses the existing optional assignee. A missing assignee is shown as `Unassigned`.
- Research metrics use source, note and service creation dates. They include archived research records.
- A lead with several service categories counts in each category, so category totals can be larger than the lead total.
- “Lead owner” means the lead creator. The app has no separate lead-assignee field.

### CSV exports

- CSV files are generated on the server from the filtered Prisma queries.
- Files use UTF-8 with a BOM and CRLF line endings.
- Commas, quotes and newlines are escaped.
- Text that starts with `=`, `+`, `-`, `@`, tab or carriage return gets a leading apostrophe to block spreadsheet formula execution.
- Lead selection uses up to 500 lead UUIDs and is intersected with the active filters. Selection applies to CSV only.
- No password hash, refresh token or private authentication field is selected.
- Empty results return the correct header row only.

### PDF reports

- PDFKit generates the PDFs on the server. Reports include a title, generation time, applied filters, KPI cards, tables, charts, page numbers and empty-state rows.
- Page breaks repeat table headers. Footers show the report name and `Page X of Y`.
- All five report types produce valid PDF files. PDFs use all filtered data and do not use the CSV-only lead selection.
- Standard Helvetica is used. Characters outside its WinAnsi set may not render correctly.

### Dependencies

- Added `pdfkit@0.17.2` to server runtime dependencies.
- Added `@types/pdfkit` to server dev dependencies.
- Recharts was already installed and is now used by the analytics page.
- No other dependency was added.

### Test results

- Backend: 27 Phase 5 tests passed in `server/tests/analytics.test.ts`. They cover authentication and roles, filter validation, KPI totals, archived handling, conversion rate, distributions, date ranges, history-based conversion and stage timing, follow-up classification and grouping, research metrics, filter options, CSV headers and escaping, formula protection, selected and filtered CSV export, empty CSV, all five PDF types, empty PDF, and invalid PDF requests.
- Frontend: 11 Phase 5 tests passed in `client/tests/AnalyticsPhase5.test.tsx`. They cover loading and KPI values, accessible chart tables, date and custom-range changes, filter options, empty and error states, selected-lead CSV download, PDF download, Lead Details defaults and a 390 px mobile render.
- Full suite: **201 backend tests** and **60 frontend tests**, all passing. This includes all Phase 1–4 tests. No test was removed or weakened.

### TypeScript and build results

- Server `npm run typecheck`: passed, 0 errors.
- Client `npx tsc --noEmit`: passed, 0 errors.
- Server `npm run build`: passed.
- Client `npm run build`: passed.
- The largest lazy chunk is `AnalyticsPage` at about 432.7 kB (111.6 kB gzip). The main client chunk is about 308 kB. The analytics page loads only when `/analytics` is opened.
- No `any` was added in Phase 5 code. TypeScript settings were not changed.

### Browser verification

A real headless Chromium session used the running Vite client, Express API and PostgreSQL. Login used the existing bootstrap admin values from `server/.env`.

| Step | Result |
|------|--------|
| 1. Log in | Passed; reached the dashboard. |
| 2. Open Analytics from the sidebar | Passed; `/analytics` loaded real data. |
| 3. Check KPI cards | Passed; 4 leads, 2 active, 2 archived, 0 converted, 0% conversion, 1 high or urgent, 1 pending follow-up, 1 overdue follow-up, 1 completed follow-up, 1 source, 1 verified source and 1 research note. |
| 4. Check chart sections | Passed; lead, pipeline, follow-up and research charts rendered. |
| 5. Use the 7-day filter | Passed; the analytics requests used `range=7d`. |
| 6. Use an industry filter | Passed; the filtered response updated the page. |
| 7. Reset filters | Passed; the page returned to the last 30 days. |
| 8. Apply a custom range | Passed; `2026-01-01` to `2026-12-31` loaded. |
| 9. Download lead CSV | Passed; UTF-8 BOM, correct headers, 1,249 bytes and no password fields. |
| 10. Download Lead Summary PDF | Passed; valid `%PDF`, 4,271 bytes. |
| 11. Download follow-up CSV | Passed; correct headers and real rows. |
| 12. Download research CSV | Passed; correct headers and real rows. |
| 13. Download Lead Details PDF | Passed; valid `%PDF`, 3,774 bytes. |
| 14. Mobile at 390×844 | Passed; no horizontal overflow and all sections present. |
| 15. Console errors | 0. |
| 16. Failed API responses | 0. |

The PDF pages were rendered to images and reviewed. KPI rows, tables, footers and Lead Details sections are readable. Mobile KPI labels wrap without clipping.

### Screenshots

Screenshots are in `verification/`:

- `verification/phase5-01-analytics-desktop.png`
- `verification/phase5-02-analytics-leads.png`
- `verification/phase5-03-analytics-pipeline.png`
- `verification/phase5-04-analytics-followups.png`
- `verification/phase5-05-analytics-research.png`
- `verification/phase5-06-analytics-exports.png`
- `verification/phase5-07-analytics-mobile.png`
- `verification/phase5-08-analytics-mobile-kpis.png`

Desktop screenshots use 1440×900. Mobile screenshots use 390×844.

### Known limitations

- Analytics makes five data requests for each filter change. There is no server-side response cache.
- Stage history starts in Phase 4. Leads with no history do not have stage metrics until a status change is recorded.
- “Lead owner” means the lead creator. There is no separate lead-assignee model.
- Archived leads are included in lead KPIs and distributions but excluded from pipeline metrics.
- Research metrics include archived research records.
- A lead with several service categories counts in each category.
- Lead selection applies to CSV only. PDF reports use all filtered data.
- PDFs use standard Helvetica, so some characters may not render.
- Analytics uses UTC calendar days. Other pages use browser-local dates.
- The Analytics chunk is large because it bundles Recharts. It is lazy-loaded.
- The inherited Prisma warning about `onDelete: SetNull` on the required `Lead.createdBy` relation remains. Phase 5 did not change the schema.
- Reminder delivery is still in-app only. Phase 5 adds no email, push or background scheduler.

### Phase 5 result

Phase 5 is complete. Its record is preserved here. Phase 6 later completed the final audit and deployment preparation. Nothing was committed, pushed, published or deployed.

## Phase 4 completion record (preserved)

### Phase 4 database models and enums created

| Item | Purpose |
|------|---------|
| `LeadStatusHistory` | One row per real status change: previous status, new status, reason, actor, timestamp |
| `FollowUp` | A scheduled action for a lead: title, description, due date, status, priority, assignee, author, completion details, archive state |
| `LeadPriority` enum | `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| `FollowUpStatus` enum | `PENDING`, `COMPLETED`, `CANCELLED` |
| `FollowUpPriority` enum | `LOW`, `MEDIUM`, `HIGH` |

Changes to existing models:

- `Lead` gained `priority` (default `MEDIUM`), `priorityReason` (nullable) and relations to `statusHistory` and `followUps`.
- `User` gained relations for status changes and follow-up assignment, creation and completion.
- The existing `LeadStatus` enum was reused unchanged.
- The existing `audit_logs` table stores Phase 4 activity under entity `lead_activity`.
- New indexes cover lead, status, priority, due date, assignee, archive state and completed time.

### Phase 4 migration

- `server/prisma/migrations/20261210160941_phase4_pipeline_followups/migration.sql`
- Additive only: creates three enums, two tables, indexes and foreign keys, and adds two defaulted/nullable columns to `leads`.
- The SQL contains no `DROP`, `TRUNCATE` or `DELETE`.
- Existing leads received `priority = MEDIUM`; `priority_reason` is null.
- Existing leads, users, authentication rows, research records and audit logs remain.
- `prisma validate`: schema is valid.
- `prisma migrate status`: 5 migrations found, database schema is up to date.
- No database reset was used.

Data after verification: 4 leads (2 archived), 1 user, 1 source, 1 note, 1 service assignment, 3 follow-ups (completed, cancelled and pending) and the existing audit history. Phase 1–3 records were not removed.

### Phase 4 API endpoints

#### Phase 4 lead workflow

| Method | Endpoint |
|--------|----------|
| PATCH | `/api/leads/:id/status` |
| GET | `/api/leads/:id/status-history` |
| PATCH | `/api/leads/:id/priority` |
| GET | `/api/pipeline` |
| GET | `/api/leads` (extended with `priority`, `sort`, `includeArchived`) |
| PATCH | `/api/leads/:id` (extended to record status and priority history) |

#### Phase 4 follow-ups

| Method | Endpoint |
|--------|----------|
| GET | `/api/follow-ups` |
| GET | `/api/follow-ups/summary` |
| GET | `/api/follow-ups/assignees` |
| POST | `/api/leads/:leadId/follow-ups` |
| GET | `/api/leads/:leadId/follow-ups` |
| GET | `/api/follow-ups/:id` |
| PATCH | `/api/follow-ups/:id` |
| PATCH | `/api/follow-ups/:id/complete` |
| PATCH | `/api/follow-ups/:id/cancel` |
| DELETE | `/api/follow-ups/:id` (archive) |
| PATCH | `/api/follow-ups/:id/restore` |

All routes use the existing `authenticate` and `requireAdminOrResearcher` middleware. List filters cover status, priority, assignee, lead, upcoming, overdue, date range, archived state and pagination. Strict Zod schemas reject unknown ownership fields. Status changes, follow-up writes and audit rows stay consistent.

### Phase 4 frontend pages and components

| File | Purpose |
|------|---------|
| `client/src/pages/PipelinePage.tsx` | Pipeline board with real counts, priority strip and overdue/due-today summary |
| `client/src/pages/FollowUpsPage.tsx` | Follow-up queue with summary cards, filters, pagination and actions |
| `client/src/components/pipeline/PipelineBoard.tsx` | Stage columns, lead cards, follow-up and service details, accessible status selectors |
| `client/src/components/pipeline/PriorityBadge.tsx` | Priority indicator shared by leads, pipeline and follow-ups |
| `client/src/components/followups/FollowUpDialog.tsx` | Create/edit dialog with lead picker, date validation, priority and assignee |
| `client/src/components/followups/FollowUpsPanel.tsx` | Lead Details follow-up tab with create, edit, complete, cancel, archive and restore |
| `client/src/components/followups/FollowUpStatusBadge.tsx` | Pending, completed, cancelled and overdue badge |
| `client/src/components/leads/StatusHistoryList.tsx` | Status history timeline with previous/new status, reason, actor and time |
| `client/src/components/leads/StatusUpdateDialog.tsx` | Status change with optional reason |
| `client/src/components/leads/PriorityDialog.tsx` | Priority change with optional reason |
| `client/src/hooks/usePipeline.ts` | Pipeline, Lead Details workflow and assignee data loaders |
| `client/src/lib/pipeline.ts` | Phase 4 types, labels, due-date helpers and query builder |

Supporting changes:

- `LeadDetails.tsx` now has six tabs: Overview, Follow-ups, Sources, Notes, Services and Activity. Phase 3 tabs and research sections remain.
- Overview shows current status, priority, next follow-up, overdue warning and full status history.
- Activity now merges research, status, priority and follow-up events with different icons.
- Sidebar has Pipeline and an enabled Follow-ups item. The mobile sidebar now opens and closes correctly.
- Dashboard shortcuts replace the stale “coming later” cards.
- Leads page displays priority, filters by priority, sorts by priority and queries the API with the correct archived flag. Its summary counts now come from the pipeline and real totals, not the current page.
- `Button` now applies its base styles to links rendered with `asChild`, fixing unstyled link-buttons.

### Phase 4 test results

#### Phase 1
- Backend: 48 passed.
- Frontend: 10 passed.

#### Phase 2
- Backend: 43 passed.
- Frontend: no Phase 2 test file existed.

#### Phase 3
- Backend: 43 passed.
- Frontend: 22 passed.

#### Phase 4
- Backend: 40 tests passed in `server/tests/pipeline.test.ts`:
  - status update, previous/new status, actor, timestamp and reason
  - unchanged status creates no history
  - invalid status and unauthenticated requests rejected
  - general lead update keeps history
  - history ordering and per-lead isolation
  - default priority, priority update with reason, invalid priority, priority filter and sort, RBAC
  - follow-up create, list, retrieve, edit, complete, cancel, archive, restore
  - completion and cancellation transition guards
  - edit lock after completion
  - invalid dates, missing fields and forged ownership fields
  - unknown/inactive assignee rejection and safe handling of a deactivated assignee
  - upcoming, overdue, status, priority, assignee, lead and date-range filters
  - pagination and summary counts from stored rows
  - activity for status, priority, creation, completion, cancellation and persistence after archive
  - pipeline stage counts, archived exclusion, priority distribution, next follow-up and overdue flag
  - unauthenticated pipeline access
- Frontend: 17 tests passed in `client/tests/PipelinePhase4.test.tsx`:
  - priority badges, overdue badge and status history
  - status and priority dialogs
  - follow-up list, completion, cancellation and empty state
  - follow-up creation with validation
  - pipeline rendering and status selector
  - activity timeline for pipeline events
  - dashboard loading, summary, rows, overdue filter, completion and error state

Totals: 174 backend tests and 49 frontend tests, all passing. No existing test was removed or weakened. The Phase 3 activity empty-state label was kept unchanged.

### Phase 4 TypeScript and build results

- Server `npx tsc --noEmit`: passed, 0 errors.
- Client `npx tsc --noEmit`: passed, 0 errors.
- Server `npm run build`: passed.
- Client `npm run build`: passed. Lazy page chunks; largest about 307 kB.
- No `any` was added in Phase 4 code. TypeScript settings were not changed.

### Phase 4 browser end-to-end results

A real Chromium session used the development server, PostgreSQL and the Playwright dependency. Screenshots are in `verification/phase4-*.png`.

| Step | Result |
|------|--------|
| 1. Login | Passed; form login reached `/dashboard`. |
| 2. Open Pipeline | Passed; stage counts, cards and priority strip loaded from the API. |
| 3. Change lead status | Passed; card moved after reload and the value stayed `CONTACTED`. |
| 4. Confirm status history | Passed; Overview showed `New → Contacted` with actor and time. |
| 5. Change priority | Passed; `URGENT` badge and reason persisted. |
| 6. Create follow-up | Passed; dialog created a pending follow-up. |
| 7. Edit follow-up | Passed; title and details updated. |
| 8. Complete follow-up | Passed; completion badge, actor and timestamp appeared. |
| 9. Cancel another follow-up | Passed; row stayed with a cancelled status. |
| 10. Open Follow-ups dashboard | Passed; summary and list loaded real data. |
| 11. Filter overdue/upcoming | Passed; overdue showed only the overdue item; upcoming showed the empty state. |
| 12. Open Lead Details | Passed; Follow-ups tab and pending count loaded. |
| 13. Verify activity history | Passed; status, priority, created, updated, completed and cancelled events appeared. |
| 14. Refresh persistence | Passed; history and follow-up states remained after reload. |

Additional browser checks:

- Leads page: priority column, priority filter from the URL and correct summary counts.
- Dashboard shortcuts.
- Mobile at 390×844: no page-level horizontal overflow, sidebar opened via the menu button, pipeline and follow-ups rendered.
- Console errors: 0.
- Failed network responses: 0 (excluding intentional unauthenticated probes before login).
- Screenshots: `phase4-01-pipeline.png`, `phase4-02-lead-followups.png`, `phase4-03-followups.png`, `phase4-04-activity.png`, `phase4-05-mobile-pipeline.png`, `phase4-06-mobile-followups.png`, `phase4-07-leads-priority.png`.

The Desktop preview panel cannot capture its own screenshots, so the browser checks ran in headless Chromium against the same local servers.

### Phase 4 known limitations

- No drag-and-drop. The status selector is the only status control and is keyboard accessible.
- Any of the seven statuses can move to any other valid status. Unknown values are rejected, but there is no configurable transition matrix.
- Reminder delivery is in-app only. There is no email, WhatsApp, background scheduler or push notification.
- Due-today counts use the server's local calendar day; displayed dates use the browser's local time.
- Completed and cancelled follow-ups cannot be edited. They can be archived and restored. This protects the completion record.
- Archived follow-ups are hidden by default.
- The pipeline loads all active leads without board pagination.
- Existing follow-ups can keep a deactivated assignee; the UI labels the user “(inactive)”. New assignments to inactive users are rejected.
- Similar-name duplicate detection still uses the Phase 2 rule; exact name and domain matches are the reliable signals.
- The activity endpoint keeps the `/research-activity` path for compatibility, although it now includes pipeline events.
- Prisma still warns about `onDelete: SetNull` on the required `Lead.createdBy` relation, inherited from Phase 2. It was not changed to avoid altering existing lead rows.
- Verification data remains in the development database: Northstar Studio, Harbor Legal Phase 4, and three follow-ups (pending overdue, completed, cancelled).

## Commands to start the application

```bash
# From the repository root
npm install
npm run db:up
npm run db:wait
npm run db:deploy
npm run db:generate
npm run db:seed
npm run dev
```

Open `http://localhost:5173` and sign in with the bootstrap admin values in `server/.env`.

Checks:

```bash
cd server && npm test && npm run typecheck && npm run build
cd client && npx vitest run && npx tsc --noEmit && npm run build
cd server && set -a && . ./.env && set +a && npx prisma validate && npx prisma migrate status
```

## Phase status

- Phase 1: complete.
- Phase 2: complete.
- Phase 3: complete.
- Phase 4: complete.
- Phase 5: complete.
- Phase 6: **COMPLETE**.

Nothing was committed, pushed, published or deployed. No hosting cost was incurred.
