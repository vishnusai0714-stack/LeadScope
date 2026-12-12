# LeadScope — Business Lead Discovery & Enquiry Intelligence Platform

LeadScope is a full-stack application for managing business leads with authentication, role-based access, duplicate detection, structured research, follow-up management, analytics and downloadable reports. A React front-end talks to a Node/Express/TypeScript API backed by PostgreSQL through Prisma.

## Implementation status

| Phase | Scope | Status |
|-------|-------|--------|
| Phase 1 | Authentication, users, RBAC, audit logging | Complete |
| Phase 2 | Lead management, search/filtering, archive, duplicate detection | Complete |
| Phase 3 | Source tracking, research notes, service categorization, research summary | Complete |
| Phase 4 | Lead pipeline, status history, priority and follow-up management | Complete |
| Phase 5 | Analytics and reports | Complete |
| Phase 6 | Security, reliability, deployment readiness and final verification | Complete |

## Visual system

The interface uses a Ferrari-inspired editorial system. The layout, routes, data and accessibility behaviour are unchanged.

- **Canvas:** near-black `#181818`; elevated surfaces `#303030`; hairline borders `#303030` to `#3c3c3c`.
- **Accent:** Rosso Corsa `#da291c`, used only for primary actions, the active navigation item, key metrics and chart highlights.
- **Type:** FerrariSans first, then Inter and the system sans. FerrariSans is licensed and is not bundled. Display text stays at weight 500.
- **Geometry:** sharp 0px corners on buttons, cards and bands. Form inputs use 4px. Pills are reserved for badges.
- **Labels:** navigation, buttons and captions use uppercase type with 1.1px to 1.4px tracking.
- **Visual:** the login and registration pages use a full-bleed lead-intelligence network image under a dark gradient.
- **Charts:** Recharts uses the red, white and grey palette. Accessible chart data tables are unchanged.
- **Mobile:** the top bar keeps the LeadScope mark and the slide-over navigation stays available.

## Phase 6 — security, reliability and deployment readiness

Phase 6 audited the whole application and fixed confirmed security and reliability defects without redesigning the UI or adding a migration. The main changes:

- Logout now reaches the server and revokes the refresh token. The refresh cookie path covers `/api/auth`, so logout receives it.
- CSRF length mismatches return `403`, not `500`. CORS no longer returns a disallowed origin.
- Partial lead updates preserve omitted fields. Websites accept only `http` and `https` URLs, with a matching client-side link guard.
- Archived follow-ups cannot be completed or cancelled. Password changes revoke refresh sessions.
- Refresh rotation uses an atomic claim and handles token reuse.
- Public registration is disabled by default in production. User-management routes are admin-only in the client and server.
- `trust proxy` is opt-in. Login, refresh and report rate limits are deliberate and do not count `/auth/me`.
- Added production environment validation, `/api/health/ready`, security headers review, source-map removal and a production smoke test.
- Added 8 backend security tests and 2 client security tests. No existing test was removed or weakened.
- Created the Phase 6 audit, architecture, deployment, backup and test documents in `docs/`.

Full audit: `docs/SECURITY_AUDIT.md`. Production checklist: `docs/PRODUCTION_READINESS.md`. Deployment: `docs/DEPLOYMENT.md`. Backup and restore: `docs/BACKUP_RESTORE.md`. Test record: `docs/TEST_REPORT.md`.

## Phase 5 — analytics and reports

### Analytics page
- `/analytics` is available to authenticated `ADMIN` and `RESEARCHER` users.
- Twelve KPI cards show total, active, archived and converted leads, conversion rate, high/urgent leads, pending, overdue and completed follow-ups, sources, verified sources and notes.
- Charts use Recharts, which was already a client dependency. Lead, pipeline, follow-up and research sections use real PostgreSQL rows.
- Every chart has a keyboard-accessible “View data table” disclosure and an accessible label.
- Loading skeletons, empty states, error states and mobile layouts are included.
- Filters: last 7/30/90 days, this month, previous month, this year, all time and a custom UTC date range; plus industry, location, lead status, lead priority, service category, lead owner and follow-up status.
- The Analytics item in the sidebar is enabled. The old Reports placeholder was removed because reports are part of the Analytics page.

### Metric definitions
- Date ranges use UTC calendar days. The end date is included.
- Lead metrics use `leads.createdAt`. Follow-ups use `follow_ups.createdAt`. Research uses source, note or service `createdAt`. The selected lead filters still apply to follow-ups and research.
- Total leads include archived leads. Active leads exclude archived leads. The pipeline excludes archived leads.
- Conversion rate = leads whose current status is `CONVERTED` ÷ total leads in the range × 100. A zero denominator gives 0.
- Leads converted over time uses the first stored `LeadStatusHistory` row with `newStatus = CONVERTED` in the range. Leads with no history are not given invented conversions.
- Stage conversion = leads that reached the target stage ÷ leads that reached the source stage, using stored history. For `NEW`, the denominator is all leads in scope with history.
- Average stage time uses the time between history rows, or until now for the current stage. Only leads with history are included.
- Follow-up completion rate = completed follow-ups ÷ all follow-ups in scope × 100. Overdue means pending and `dueAt < now`; upcoming means pending and `dueAt >= now`.
- A lead with several service categories counts once in each category. Category totals can therefore be larger than the lead total.
- “Lead owner” means the user who created the lead, because LeadScope has no separate lead-assignee field.
- Research totals include archived source and note records.

### Exports
- CSV downloads: lead records, follow-up records and research records, using the active filters.
- CSV supports all matching records or selected lead IDs (`ids` query parameter). A selected export is still intersected with the active filters.
- CSV is UTF-8 with a BOM. Commas, quotes and newlines are escaped. Cells that start with a formula character (`=`, `+`, `-`, `@`, tab or carriage return) get a leading apostrophe to prevent spreadsheet formula execution.
- Lead CSV fields: business name, website, industry, location, description, status, priority, owner name and email, service categories, source counts, verified source count, latest research date, follow-up counts and next due date, archive state, created and updated dates.
- Follow-up CSV fields: lead, follow-up details, status, priority, due date, assignee, creator, completion details, archive state and timestamps.
- Research CSV combines source, note and service rows with record type, lead, name, category, verification, confidence, author, research date and URL.
- PDF reports: Lead Summary, Pipeline Performance, Follow-up, Research Activity and Lead Details. PDFs include the title, generation time, filter summary, KPI summary, tables, page numbers and empty-state text. Pipeline, follow-up and research PDFs also include simple bar charts.
- PDFs use actual filtered database records. Lead selection is a CSV-only feature; a PDF always uses the current filters.

### Phase 5 database note
No database model or migration was needed. Phase 5 reads the existing Phase 1–4 tables through Prisma. There are still five migrations, and no `DROP`, `TRUNCATE` or `DELETE` was used.

## Phase 4 — pipeline and follow-ups

### Lead pipeline
- `/pipeline` groups active leads by the existing `LeadStatus` enum: New, Researching, Reviewed, Contacted, Follow-up Required, Converted and Not Relevant.
- Each stage shows a real database count. Archived leads are excluded.
- Cards show business name, industry, location, assigned service categories, priority, the next pending follow-up and an overdue indicator.
- A status selector on each card changes the stage. A reason can be added from the Lead Details status dialog.
- There is no drag-and-drop. The status selector is the only status control, so it works with keyboard and screen readers.
- A compact priority strip links to the matching filtered lead list.

### Lead status history
- Every real status change creates a `LeadStatusHistory` row with the previous status, new status, optional reason, acting user and timestamp.
- The lead update and history row are written in one database transaction.
- An unchanged status returns `changed: false` and does not create a row.
- The general lead update form also records history when it changes the status.
- Existing leads have no invented history. The first entry appears when a user changes the status.
- History is shown newest first on the Lead Details Overview tab.

### Priority
- New leads start at `MEDIUM`.
- Valid priorities are `LOW`, `MEDIUM`, `HIGH` and `URGENT`.
- Users can change priority from Lead Details with an optional short reason. The reason is stored in `leads.priority_reason`.
- Priority is shown on pipeline cards, the lead list, Lead Details and follow-ups.
- The lead list can filter by priority and sort by priority high to low.

### Follow-ups
- A lead can have many follow-ups. Each has a title, optional description, due date, priority, status, optional assignee and author.
- Follow-up statuses are `PENDING`, `COMPLETED` and `CANCELLED`. Priorities are `LOW`, `MEDIUM` and `HIGH`.
- New follow-ups always start `PENDING`. Completion is an explicit user action and records `completedAt` and `completedById`.
- Cancelling keeps the row and its history.
- A completed or cancelled follow-up cannot be edited, completed again or cancelled again. It can be archived and restored.
- Archived follow-ups are hidden from default lists but can be retrieved and restored.
- Assignees must be active users. If an assigned user is deactivated later, the existing assignment stays visible as “(inactive)” and can be kept while editing other fields.
- `/follow-ups` shows pending, due today, upcoming, overdue and completed-in-the-last-7-days counts from real rows.
- Filters: status, priority, assigned user, overdue, upcoming, due date range, archived state and pagination.

### Activity
- Phase 4 events use the existing `audit_logs` table under entity `lead_activity`.
- Events: status changed, priority changed, follow-up created, updated, completed, cancelled, archived and restored.
- Metadata records the actor through `userId`, the lead through `entityId`, the action, time, follow-up ID, status and priority where relevant.
- The Lead Details Activity tab merges `lead_research` and `lead_activity` events, newest first.
- The endpoint keeps its Phase 3 path `/api/leads/:leadId/research-activity` for compatibility.

## Phase 3 — research intelligence

Phase 3 adds the research workspace for each lead. The lead list and profile from Phase 2 remain unchanged, and the workspace adds four research areas: sources, notes, services and activity.

### Research sources
- Each lead can have many sources. A source has a name, type, optional URL, description, research date and author.
- Source types are `COMPANY_WEBSITE`, `LINKEDIN`, `BUSINESS_DIRECTORY`, `SEARCH_ENGINE`, `SOCIAL_MEDIA`, `NEWS_ARTICLE`, `REFERRAL` and `OTHER`.
- Verification statuses are `UNVERIFIED`, `VERIFIED` and `NEEDS_REVIEW`.
- A user can edit a source, change its verification, mark it for review, reset it to unverified or archive it.
- Verification records the verifier and verification time. Returning a source to unverified clears that metadata.
- Archived sources remain in the database and are hidden from the default list.
- Source URLs must be valid HTTP or HTTPS URLs.

### Research notes
- A note has a title, content, note type and verification status.
- Note types are `GENERAL`, `BUSINESS_OVERVIEW`, `WEBSITE_OBSERVATION`, `TECHNOLOGY_OBSERVATION`, `SERVICE_OPPORTUNITY` and `VERIFICATION_REQUIRED`.
- Users can create, edit, verify, mark for review and archive notes.
- Edits record the updating user and time. Archived notes are kept and hidden by default.
- Notes and sources are scoped to one lead. A record from another lead returns `404`.

### Service categorization
- The shared catalogue contains four standard service categories.
- A user can assign a category to a lead with a confidence level and verification status.
- Confidence levels are `LOW`, `MEDIUM` and `HIGH`.
- Each category appears once per lead. Users can update an assignment or remove it.
- The catalogue is created by an idempotent seed and is available to both administrators and researchers.

### Research summary and activity
- The Lead Details summary strip shows source count, verified sources, notes, service opportunities, the source-verification percentage and the last research activity.
- Research activity uses the existing `audit_logs` table under entity `lead_research`.
- The Activity tab lists source, note and service events newest first, with the acting user and time.
- Phase 4 later merged pipeline events into the same Activity tab.

### Phase 3 database and migration
- Migration: `server/prisma/migrations/20261210152925_phase3_research_intelligence`.
- It adds `LeadSource`, `ResearchNote` and `LeadService`, plus the `SourceType`, `VerificationStatus`, `NoteType` and `ServiceConfidence` enums.
- It adds indexes for lead, verification, author, archive state and research time.
- Existing users and leads are preserved. The migration is additive and contains no destructive reset.

### Phase 3 frontend
- `Research Workspace` in the sidebar opens the lead workspace.
- Lead Details tabs: Overview, Sources, Notes, Services and Activity. Phase 4 later added Follow-ups.
- Each section has loading, empty, error, form-validation and confirmation states.
- The mobile layout stacks the summary and research cards.

## Phase 2 — lead management

Phase 2 turns the Phase 1 account system into a working lead database.

### Lead records
- A lead has a business name, optional website, industry, location, description, status, priority, archive state, creator and updater.
- Business names are trimmed and normalized. A normalized name cannot repeat.
- Websites are normalized to a domain for duplicate checks. Public links must use HTTP or HTTPS.
- Statuses are `NEW`, `RESEARCHING`, `REVIEWED`, `CONTACTED`, `FOLLOW_UP_REQUIRED`, `CONVERTED` and `NOT_RELEVANT`.
- New leads start at `NEW` with `MEDIUM` priority.
- Administrators and researchers can create and edit leads.

### Search, filters and pagination
- Search matches business name and website.
- Filters cover status, priority, industry, location and archive state.
- Sorting options are newest, oldest, priority and name.
- The list is paginated. Page size is limited to 100 rows.
- The lead list shows status, priority, website, industry, location, created date and row actions.
- Dashboard counts come from real lead, user and archive data.

### Duplicate detection
- The API checks for an exact normalized name and an exact normalized domain.
- It also checks similar names and shows a warning before a duplicate is saved.
- A user must explicitly continue past the warning. The `allowDuplicate` flag is set only after that choice.
- A duplicate check can run before create and against an existing lead.
- Exact name and domain matches are the reliable signals. Similar-name matching is a warning, not a hard block.

### Archive and restore
- Archive is a soft delete. The lead row, research records and history are kept.
- Archived leads are hidden by default and can be shown with the archive filter.
- Archived leads can be restored.
- Archived leads do not appear in the pipeline.

### Phase 2 database and migration
- Migration: `server/prisma/migrations/20261209040420_20261209120000_lead_model`.
- It adds the `leads` table, lead status values and lead indexes.
- Existing Phase 1 users and audit records are preserved.
- The Phase 4 migration later added pipeline fields and tables.

## Phase 1 — foundation, authentication and users

Phase 1 builds the account and security foundation for the application.

### Authentication
- `POST /api/auth/register` creates a researcher account while public registration is enabled.
- Public registration can never create an administrator.
- `POST /api/auth/login` returns a short-lived access token and sets an HttpOnly refresh cookie.
- Access tokens use a separate JWT secret. Refresh tokens use a second secret, a unique ID and a stored bcrypt hash.
- Refresh rotation is supported. Reuse of an old refresh token revokes the account's active refresh sessions.
- Logout revokes the refresh token and clears the cookie. Password changes also revoke refresh sessions.
- Passwords are hashed with bcrypt and must meet the password policy. Login errors do not reveal which field is wrong.
- Inactive accounts cannot sign in or refresh a session.

### Users and roles
- Roles are `ADMIN` and `RESEARCHER`.
- Administrators can list users, create users, view user detail, change roles and activate or deactivate accounts.
- A researcher can view and update their own profile, but cannot change their role, email or active state through the admin route.
- The last active administrator cannot be demoted or deactivated.
- User responses never include password hashes or refresh tokens.

### Audit logging and administration
- Login, logout, registration, refresh rotation and user changes write audit events.
- Audit records store the actor, action, entity, entity ID, optional metadata, IP address, user agent and time.
- Administrators can read audit logs and real account statistics through the admin API.
- The dashboard shows workspace totals and recent administrative activity.

### Security foundation
- Protected routes require a valid access token.
- RBAC middleware enforces administrator-only routes.
- Zod schemas validate request bodies and query parameters.
- Prisma parameterized queries protect against SQL injection.
- CSRF protection covers cookie-authenticated mutations.
- Authentication endpoints are rate-limited.
- Security headers are set by the API.

### Phase 1 database and migration
- Migration: `server/prisma/migrations/20261208164455_init`.
- It creates `users`, `refresh_tokens` and `audit_logs`.
- A second additive migration adds the indexed refresh-token ID used for rotation and lookup.
- The bootstrap administrator is created only when no administrator exists and bootstrap values are set.

## Database models (Phase 4)

```prisma
enum LeadPriority {
  LOW
  MEDIUM
  HIGH
  URGENT
}

enum FollowUpStatus {
  PENDING
  COMPLETED
  CANCELLED
}

enum FollowUpPriority {
  LOW
  MEDIUM
  HIGH
}

model LeadStatusHistory {
  id             String      @id @default(uuid())
  leadId         String
  previousStatus LeadStatus?
  newStatus      LeadStatus
  reason         String?
  changedById    String
  changedAt      DateTime    @default(now())
}

model FollowUp {
  id            String           @id @default(uuid())
  leadId        String
  title         String
  description   String?
  dueAt         DateTime
  status        FollowUpStatus   @default(PENDING)
  priority      FollowUpPriority @default(MEDIUM)
  assignedToId  String?
  createdById   String
  completedAt   DateTime?
  completedById String?
  isArchived    Boolean          @default(false)
  archivedAt    DateTime?
  createdAt     DateTime         @default(now())
  updatedAt     DateTime         @updatedAt
}
```

The `Lead` model gained `priority` (default `MEDIUM`) and `priorityReason`, plus relations to status history and follow-ups. `User` gained relations for status changes and follow-up assignment, creation and completion. New indexes cover lead, status, priority, due date, assignee, archive state and completed time.

## Migration

The additive migration is `server/prisma/migrations/20261210160941_phase4_pipeline_followups`.

- It creates three enums, two tables and their indexes and foreign keys.
- It adds two nullable/defaulted columns to `leads`.
- It contains no `DROP`, `TRUNCATE` or `DELETE`.
- Existing leads receive `priority = MEDIUM` and `priority_reason = NULL`.
- Existing users, leads, research records, authentication rows and audit logs are preserved.
- `npx prisma migrate status` reports 5 migrations and an up-to-date schema.

## API overview

All API routes are under `/api`. `GET /api/health` is liveness and `GET /api/health/ready` checks the database. Authentication and report routes have rate limits.

### Authentication and accounts

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/login` | Sign in; returns an access token and sets the refresh cookie |
| POST | `/api/auth/register` | Create a researcher account while public registration is enabled |
| POST | `/api/auth/refresh` | Rotate the refresh cookie and return a new access token |
| POST | `/api/auth/logout` | Revoke the refresh cookie token and clear cookies |
| GET | `/api/auth/me` | Current authenticated user |
| GET | `/api/profile` | Current user's profile |
| PATCH | `/api/profile` | Update own name, email or password |
| GET | `/api/users` | List users (admin only) |
| POST | `/api/users` | Create a user (admin only) |
| PATCH | `/api/users/:id` | Update a user; non-admins may change only their own safe profile fields |
| PATCH | `/api/users/:id/status` | Activate or deactivate a user (admin only) |

### Leads and research

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/leads` | Paginated list with search, status, priority, industry, location, archive and sort filters |
| GET | `/api/leads/:id` | Lead profile |
| POST | `/api/leads` | Create a lead; `allowDuplicate` is explicit |
| PATCH | `/api/leads/:id` | Partial update; omitted fields are preserved |
| PATCH | `/api/leads/:id/archive` | Soft archive |
| PATCH | `/api/leads/:id/restore` | Restore an archived lead |
| GET | `/api/leads/check-duplicate` | Check typed values before create |
| GET | `/api/leads/:id/duplicates` | Find similar leads |
| GET/POST | `/api/leads/:id/sources` | List or create research sources |
| GET/PATCH/DELETE | `/api/leads/:id/sources/:sourceId` | Read, edit or archive a source |
| PATCH | `/api/leads/:id/sources/:sourceId/verification` | Set source verification |
| GET/POST | `/api/leads/:id/notes` | List or create research notes |
| GET/PATCH/DELETE | `/api/leads/:id/notes/:noteId` | Read, edit or archive a note |
| GET/POST | `/api/leads/:id/services` | List or assign service categories |
| PATCH/DELETE | `/api/leads/:id/services/:serviceId` | Update or remove an assignment |
| GET | `/api/leads/:id/research-summary` | Research counts and verification summary |
| GET | `/api/leads/:id/research-activity` | Merged research and pipeline activity |
| GET | `/api/service-categories` | Shared service catalogue |

All endpoints require an authenticated `ADMIN` or `RESEARCHER` access token. Mutation requests use the existing CSRF header when they are cookie-authenticated.

### Lead workflow

| Method | Path | Description |
|--------|------|-------------|
| PATCH | `/api/leads/:id/status` | Change status with optional `reason`; transactional history |
| GET | `/api/leads/:id/status-history` | Status history, newest first |
| PATCH | `/api/leads/:id/priority` | Change priority with optional `reason` |
| GET | `/api/pipeline` | Stage counts, cards, priority distribution, overdue/due-today counts |
| GET | `/api/leads?priority=HIGH&sort=priority` | Lead list priority filter and sorting |
| GET | `/api/leads?includeArchived=true` | Lead list including archived rows |

`PATCH /api/leads/:id` remains compatible and records status history when its `status` field changes.

### Follow-ups

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/follow-ups` | List with status, priority, assignee, lead, overdue, upcoming, date range, archive and pagination filters |
| GET | `/api/follow-ups/summary` | Pending, due today, upcoming, overdue and recently completed counts |
| GET | `/api/follow-ups/assignees` | Active users for assignment and filtering |
| POST | `/api/leads/:leadId/follow-ups` | Create a follow-up for a lead |
| GET | `/api/leads/:leadId/follow-ups` | List a lead's follow-ups; `?includeArchived=true` for history |
| GET | `/api/follow-ups/:id` | Get one follow-up |
| PATCH | `/api/follow-ups/:id` | Edit a pending follow-up |
| PATCH | `/api/follow-ups/:id/complete` | Complete a pending follow-up |
| PATCH | `/api/follow-ups/:id/cancel` | Cancel a pending follow-up |
| DELETE | `/api/follow-ups/:id` | Archive a follow-up |
| PATCH | `/api/follow-ups/:id/restore` | Restore an archived follow-up |

Validation uses strict Zod schemas. Unknown fields such as `createdById` are rejected. Due dates must parse to real dates. Editing a completed or cancelled follow-up returns `409 INVALID_STATUS_TRANSITION`. Cross-lead listing is scoped by `leadId`; unknown leads return `404 LEAD_NOT_FOUND`.

### Analytics and reports

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/analytics/overview` | KPI totals |
| GET | `/api/analytics/leads` | Status, priority, industry, location, service category, trend and recent lead data |
| GET | `/api/analytics/pipeline` | Stage counts, high-priority counts, stage conversion and average stage time |
| GET | `/api/analytics/follow-ups` | Status, priority, assignee, completion rate and trend |
| GET | `/api/analytics/research` | Source types, verification, note types, service confidence and trend |
| GET | `/api/analytics/filters` | Available industries, locations, service categories and researchers |
| GET | `/api/reports/leads.csv` | Filtered or selected lead CSV |
| GET | `/api/reports/follow-ups.csv` | Filtered follow-up CSV |
| GET | `/api/reports/research.csv` | Filtered research CSV |
| POST | `/api/reports/pdf` | Generate a PDF report from the filters in the JSON body |

Analytics query parameters: `range`, `from`, `to`, `industry`, `location`, `status`, `priority`, `serviceCategoryId`, `researcherId` and `followUpStatus`. Missing `range` means all time. `range=custom` requires both `from` and `to`. Unknown fields and invalid enum values return `400 VALIDATION_ERROR`.

CSV reports accept the same filters plus optional `ids` as a comma-separated list of up to 500 lead UUIDs. The PDF body is `{ reportType, filters, leadId? }`, where `leadId` is required for `LEAD_DETAILS`.

## Workflows

### Status change
1. User picks a different value from the seven valid statuses.
2. The backend validates the enum and loads the lead.
3. A transaction updates the lead, inserts the history row and writes one activity event.
4. A no-op change returns the unchanged lead without history or activity.
5. Any valid status can follow any other valid status. This is deliberate so converted or not-relevant leads can be reopened. Unknown values are rejected.

### Follow-up lifecycle
1. Create with a title and due date. Status is `PENDING`, priority defaults to `MEDIUM`.
2. Edit while pending. Completion and cancellation are separate actions.
3. Complete records the user and time. Cancel keeps the row with `CANCELLED`.
4. Completed and cancelled rows remain in the list and in activity history.
5. Archive hides a row from active lists; restore brings it back.

## Permissions

- Unauthenticated requests return `401`.
- `ADMIN` and `RESEARCHER` can view and manage leads, statuses, priorities and follow-ups under the existing permission model.
- Ownership fields (`createdById`, `completedById`, `changedById`) come from the authenticated user.
- Assignee IDs must reference an active user for new assignments.
- Response user objects expose only `id`, `email`, `fullName`, `role` and `isActive`; password hashes and tokens are never selected.
- Archived leads do not appear in the pipeline.

## Frontend routes

| Path | Page |
|------|------|
| `/login` | Sign in |
| `/register` | Register a researcher account |
| `/dashboard` | Dashboard and workspace shortcuts |
| `/pipeline` | Lead pipeline board |
| `/follow-ups` | Follow-up queue, summary and filters |
| `/analytics` | Analytics, filters, charts, reports and exports |
| `/leads` | Lead list with status/priority filters, sorting and archive state |
| `/leads/new` | Add lead |
| `/leads/:id` | Lead workspace (`?tab=overview\|followups\|sources\|notes\|services\|activity`) |
| `/leads/:id/edit` | Edit lead |
| `/users` | User management (admin) |
| `/users/new` | Create a user (admin) |
| `/users/:id` | User detail (admin) |
| `/profile` | Account profile |

The Phase 3 workspace is preserved. Follow-ups are a new tab, and Overview now shows status, priority, the next follow-up, overdue warnings and full status history.

## Migrations and commands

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

`npm run dev` starts the API and the Vite client (default `http://localhost:5173`). Sign in with the bootstrap admin values in `server/.env`.

Never run `prisma migrate reset` against the development database.

## Tests

```bash
cd server && npm test
cd client && npx vitest run
```

Researcher browser test:

```bash
# Start the API and client first, then run one command from the repository root.
npm run test:e2e:researcher
```

The default account is `researchers@example.com` with password `SamplePass123!`. Override it with `E2E_RESEARCHER_EMAIL`, `E2E_RESEARCHER_PASSWORD` and `E2E_BASE_URL`. The test uses Playwright Chromium and needs a running local database, API and Vite client. It checks login, dashboard, leads, lead details and all research tabs, pipeline, follow-ups, analytics, profile, admin-route blocking, session refresh, mobile navigation and logout.

Current totals:

| Phase | Backend | Frontend |
|-------|---------|----------|
| Phase 1 | 48 | 10 |
| Phase 2 | 43 | 0 (no Phase 2 client test file existed) |
| Phase 3 | 43 | 22 |
| Phase 4 | 40 | 17 |
| Phase 5 | 27 | 11 |
| Phase 6 | 8 | 2 |
| Total | 209 | 62 |

The server suite creates and truncates an isolated `*_test` database. It never touches development data. Phase 6 results are in `docs/TEST_REPORT.md`.

## Checks

```bash
cd server && npm test && npm run typecheck && npm run build
cd client && npx vitest run && npx tsc --noEmit && npm run build
cd server && npx prisma validate && npx prisma migrate status
```

All checks passed in Phase 6: 209 backend tests, 62 frontend tests, both typechecks, both production builds, valid schema and five up-to-date migrations. A production server started on a local port with temporary secrets, and a real custom-format database backup was validated. The browser workflow passed 34 checks at 1440×900 and 390×844, including source verification and note editing. See `docs/TEST_REPORT.md`.

## Environment and production

- Copy `server/.env.example` to `server/.env` for local development and replace every placeholder.
- Copy `client/.env.example` to `client/.env` only if the public-registration flag must change.
- Production requires an HTTPS `CLIENT_ORIGIN`, two different JWT secrets of at least 32 characters, and `ALLOW_PUBLIC_REGISTRATION=false` for a private workspace.
- Set `TRUST_PROXY=1` only when exactly one trusted reverse proxy is in front of the API.
- Serve the built client and proxy `/api` from the same HTTPS origin. Full instructions, Nginx/Caddy examples and a systemd unit are in `docs/DEPLOYMENT.md`.
- Use `npx prisma migrate deploy` for production migrations; never reset a database.
- Back up with `pg_dump -Fc` and verify with `pg_restore -l`. See `docs/BACKUP_RESTORE.md`.

## Production status

| Area | Status |
|------|--------|
| Application features | Implemented and tested locally |
| Security fixes | Implemented, tested and documented in `docs/SECURITY_AUDIT.md` |
| Production builds | Verified locally |
| Production configuration | Prepared; requires real secrets, database, domain and TLS |
| Deployment | **Not deployed**; no hosting cost incurred |
| Hosting, DNS, certificates | Requires external credentials and approval |
| Email, SMS, queues, object storage | Not implemented |

## Known limitations

- No drag-and-drop; the per-card status selector is the accessible control.
- Any valid status can move to any other status. There is no configurable transition matrix.
- No email, WhatsApp or background reminder delivery. Due-date visibility is in-app only: pipeline counts, follow-up summary cards and overdue badges.
- Due-today counts use the server's local calendar day. Dates are displayed in the browser's local time.
- Completed and cancelled follow-ups cannot be edited; this protects the completion record. They can be archived and restored.
- Archived follow-ups are hidden by default.
- The pipeline returns all active leads with no board pagination. This is appropriate for the current data size.
- Inactive assignees remain attached to existing follow-ups and are labelled “(inactive)”; new assignments to inactive users are rejected.
- Similar-name duplicate matching still uses the Phase 2 scoring rule. Exact name and domain matches are reliable.
- The activity endpoint is still named `/research-activity` although it now includes pipeline events.
- Prisma warns about `onDelete: SetNull` on the required `Lead.createdBy` relation. This is inherited from Phase 2 and unchanged.
- Analytics uses five section requests per filter change. Each request uses Prisma `count`, `groupBy` and selected columns; there is no server-side response cache.
- Stage history only exists from Phase 4 onward. Earlier leads show no stage conversion or average-stage sample until a status change is recorded.
- The Analytics page is a lazy client chunk of about 432 kB because it includes Recharts. It is only loaded when `/analytics` is opened.
- PDF output uses PDFKit with the standard Helvetica font. Text outside its WinAnsi character set may not render correctly; the web UI and CSV remain UTF-8.
- Lead selection applies to CSV only. PDF reports use the active filters and do not export only selected leads.
- Follow-up assignee grouping is available, but the shared “Lead owner” filter means the lead creator. There is no separate lead assignee model.
- Analytics date ranges use UTC calendar days; other parts of the app display dates in the browser's local time.
- The pipeline analytics endpoint reads all history rows for active leads in scope to calculate stage time and conversions. This is appropriate for the current data size but is not streamed.
- No new migration was required for Phase 5. Existing Phase 4 schema and data remain in place.
- Access tokens are stored in `localStorage`; a successful XSS could read them. React escaping, URL validation and CSP reduce the risk. This was kept to avoid changing the working session flow in Phase 6.
- LeadScope is single-tenant: every researcher can read and modify every lead. Cross-tenant isolation would need an organization key and scoped queries.
- There is no MFA and no email verification enforcement. Public registration is disabled by default in production.
- Rate limits are held in process memory. A multi-instance API needs a shared store such as Redis.
- Rate limiting behind a proxy depends on `TRUST_PROXY=1`; without it, clients share the proxy IP.
- The API audit is code and local-runtime based. No external penetration test or production restore has been performed.
- Phase 6 browser verification added `Phase 6 Verification ...` leads and researcher accounts to the development database. They were not deleted because existing records must be preserved; remove them manually only if that is desired.
