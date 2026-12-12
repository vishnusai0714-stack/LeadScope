# LeadScope Architecture Summary

## Shape

LeadScope is a two-workspace TypeScript application:

```text
Browser
  └─ React 19 + Vite client (port 5173 in development)
       ├─ /api proxy in development
       └─ HTTPS reverse proxy in production
            └─ Express 5 API (port 4000)
                 └─ Prisma 7
                      └─ PostgreSQL 17
```

The production recommendation is one public origin: the reverse proxy serves the built client and forwards `/api` to the API. This keeps the refresh cookie first-party and avoids cross-site cookie problems.

## Repository layout

```text
LeadScope/
├─ client/                 React, Vite, Tailwind, Recharts
│  ├─ src/pages/           Route pages
│  ├─ src/components/      Shared UI and feature panels
│  ├─ src/context/         Auth and toast state
│  ├─ src/hooks/           Data loaders
│  ├─ src/lib/             API client, types, labels, helpers
│  └─ tests/               Vitest + Testing Library
├─ server/
│  ├─ src/modules/         auth, users, leads, research, followups,
│  │                       pipeline, analytics, reports
│  ├─ src/middleware/      auth, RBAC, CSRF, errors, request ID
│  ├─ src/lib/             config, Prisma, security, CSV, PDF
│  ├─ prisma/              schema, migrations, seed
│  └─ tests/               Vitest + Supertest
├─ docker-compose.yml      Local PostgreSQL 17
├─ docs/                   Phase 6 audit and operations documents
├─ verification/           Phase screenshots
└─ README.md, COMPLETION_REPORT.md
```

## Backend

- **Express 5** with a single `/api` router.
- **Prisma 7** with the `pg` driver adapter.
- Modules own a route file, controller, service, schema and tests.
- Services return data or throw `AppError`; the error handler maps known errors, Zod errors and unknown errors to stable JSON shapes.
- A request ID is attached to every request and returned in error bodies.
- Health: `GET /api/health` is liveness; `GET /api/health/ready` checks `SELECT 1` and returns `503` when the database is unavailable.
- All mutations validate input with Zod. Ownership comes from `req.user`, not the body.
- Lead status changes write the lead update and status history in one transaction.

## Data model

| Table | Purpose |
|-------|---------|
| `users` | Accounts, bcrypt hash, role, active state, login timestamps |
| `refresh_tokens` | Hashed refresh sessions with `jti`, expiry and revocation |
| `audit_logs` | Authentication, user, lead, research and follow-up events |
| `leads` | Business record, status, priority, archive state, owner |
| `lead_status_history` | Each real status change and optional reason |
| `follow_ups` | Scheduled actions, status, priority, assignee, completion, archive |
| `lead_sources` | Research sources with type, URL, verification and confidence |
| `research_notes` | Typed notes with verification |
| `lead_services` | Service-category assignments with confidence and verification |
| `service_categories` | Shared catalogue |

Enums cover lead status, lead priority, follow-up status, follow-up priority, source type, note type, verification status and roles. There are five migrations and no pending migration.

Archived leads and archived follow-ups are soft-deleted using `isArchived`; historical rows remain. No normal application action hard-deletes a lead, user, note, source or follow-up.

## Frontend

- React 19, React Router 7, Vite 8, Tailwind CSS 4.
- `AuthContext` loads the current user, holds the access token, retries a `401` once through `/auth/refresh`, and calls server logout.
- `api.ts` centralises credentials, JSON handling, CSRF headers and error shapes.
- Routes are lazy-loaded where the page bundle is large (analytics).
- Shared components provide dialogs, tables, filters, badges, toasts, skeleton and empty states.
- The visual system is Ferrari-inspired: near-black `#181818`, elevated `#303030`, Rosso Corsa `#da291c`, sharp corners, hairline borders and uppercase labels. FerrariSans is licensed, so the stack uses Inter and system sans as fallbacks.
- The login and registration pages use a full-bleed lead-intelligence network image. Application pages use the same dark editorial treatment without photography.
- Desktop layouts use a persistent sidebar. Mobile uses a compact top bar with the brand mark and a slide-over sidebar at 390 px.

## Authentication flow

1. `POST /api/auth/login` verifies the bcrypt hash and active state.
2. The API returns a 15-minute access token and sets a 7-day refresh cookie (`HttpOnly`, `Secure` in production, `SameSite=Lax`, path `/api/auth`).
3. The client keeps the access token in memory and localStorage; it sends it as a Bearer token.
4. On a `401`, the client calls `POST /api/auth/refresh` with the cookie and the `X-XSRF-TOKEN` header.
5. Refresh rotates the token atomically. Reuse of an old token revokes the account's active refresh sessions.
6. `POST /api/auth/logout` revokes the cookie token and clears both current and legacy cookie paths. It does not require a valid access token.
7. A password change revokes active refresh sessions.

## Authorization

- `ADMIN` and `RESEARCHER` share lead, research, pipeline, follow-up, analytics and export access.
- `ADMIN` alone can list users, create users, change roles or active state, and view user detail.
- A user can update their own profile through `/api/profile`.
- The client hides admin pages from researchers; the server enforces the same rule.
- LeadScope is single-tenant: all researchers see all leads by design.

## Reports

CSV and PDF reports are generated on demand from filtered Prisma queries.

- CSV: leads, follow-ups, research; selected lead IDs are optional and only for leads.
- PDF: Lead Summary, Pipeline Performance, Follow-Up, Research Activity and Lead Details.
- PDFKit builds the documents in memory; nothing is written to disk.
- CSV formula injection and UTF-8 encoding are handled in `server/src/lib/csv.ts`.
- Report routes are authenticated and rate-limited.

## Deployment shape

Recommended baseline:

- One Node process for the API.
- One managed PostgreSQL database with automated backups.
- Static client files served by Nginx, Caddy or a static host.
- HTTPS at the reverse proxy, which also proxies `/api`.
- Single API instance, or a shared rate-limit store if scaled out.

See `docs/DEPLOYMENT.md` and `docs/PRODUCTION_READINESS.md`.
