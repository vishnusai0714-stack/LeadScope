# LeadScope Phase 6 Security Audit

Date: 12 December 2026  
Scope: Complete application (React client, Express API, Prisma/PostgreSQL)  
Result: **No unresolved critical or high-severity vulnerability found in the audited application code.**

This audit reviewed the code and exercised the security controls against the running local application. It did not include a third-party penetration test, a production infrastructure review, or a review of the hosting provider.

## Method

- Read every authentication, authorization, validation, error-handling, report and export path.
- Traced access-token, refresh-token, cookie and CSRF flows from the client to the database.
- Ran focused security tests in `server/tests/security.test.ts` and `client/tests/SecurityPhase6.test.tsx`.
- Ran real requests against the running API for login, refresh, logout, CSRF mismatch, CORS, RBAC and report access.
- Built and started the server in production mode with temporary secrets on `127.0.0.1:4100`.
- Checked response security headers and the health endpoint.
- Took a real PostgreSQL custom-format backup and listed its table of contents.

## Findings fixed in Phase 6

| # | Severity | Finding | Fix | Verification |
|---|----------|---------|-----|--------------|
| 1 | High | Logout could not receive the refresh cookie because the cookie path was `/api/auth/refresh` but logout is `/api/auth/logout`. The session could not be revoked from the browser. | Refresh cookie path is now `/api/auth`; both the current and legacy paths are cleared. Logout no longer requires a valid access token. | Logout test and browser flow; refresh after logout returns `401`. |
| 2 | High | The client cleared local state but never called the server logout route, leaving the refresh token valid. | `AuthContext` calls `POST /api/auth/logout` with the CSRF header before clearing state. | Browser flow: logout reaches `/login`, then refresh is rejected. |
| 3 | High | A CSRF token with a different length caused `timingSafeEqual` to throw and return `500`. | Length is checked before the constant-time comparison; mismatch returns `403 CSRF_INVALID`. | `security.test.ts` mismatch test. |
| 4 | High | Lead websites accepted `javascript:` and other non-HTTP schemes, then rendered them as links. | Server accepts only `http`/`https`; client renders links only through `safeExternalUrl()`. | Schema test, client security test, manual link review. |
| 5 | Medium | A partial lead `PATCH` cleared omitted fields because `undefined` was converted to `null`. | The controller preserves `undefined`; only an explicit `null` clears a field. | Security test for partial update. |
| 6 | Medium | Archived follow-ups could still be completed or cancelled through the API. | Archived rows now return `409 FOLLOW_UP_ARCHIVED` for edit, complete and cancel. | Follow-up tests and security test. |
| 7 | Medium | Changing a password did not revoke existing refresh sessions. | A password change revokes all active refresh tokens for the account. | Security test. |
| 8 | Medium | Two concurrent refresh requests could both rotate and issue token pairs. | The old token is claimed with an atomic `updateMany`; the loser is treated as token reuse and the family is revoked. | Security test and service review. |
| 9 | Medium | CORS returned the allowed origin even when the request origin was different. | Origin callback returns `false` for a disallowed origin. | CORS test. |
| 10 | Medium | `trust proxy` was always enabled, allowing a direct client to spoof `X-Forwarded-For` and evade IP rate limits. | Proxy trust is enabled only when `TRUST_PROXY=1`. | Configuration review; production start. |
| 11 | Medium | Report generation had no dedicated rate limit. | `/api/reports` is limited to 60 requests per 15 minutes per client. | Application review; limiter headers present. |
| 12 | Medium | Public registration was always available in production. | Production defaults `ALLOW_PUBLIC_REGISTRATION` to `false`; the server returns `403 REGISTRATION_DISABLED`, and the client hides the link. | Config review and register test. |
| 13 | Low | `GET /leads/:id` and the duplicate endpoints had no explicit role middleware. | Both now use `authenticate` and `requireAdminOrResearcher`. | Route review and RBAC tests. |
| 14 | Low | The frontend allowed a researcher to open `/users` and `/users/:id`; `/users/new` had no route. | User-management routes are admin-only and `/users/new` is registered. | Client security tests. |
| 15 | Low | Password minimum was 8 on some forms while the API required 12. | Register and New User forms now require 12 characters. | Client test update. |
| 16 | Low | Production builds included source maps. | `client/vite.config.ts` disables source maps for production. | Build review. |
| 17 | Low | `x-powered-by` exposed Express. | Disabled in the app. | Production response check. |
| 18 | Low | A `.gitignore` rule ignored `prisma/migrations/*.sql`, which could hide migration files from version control. | The rule was removed. | Repository review. |
| 19 | Low | Authentication rate limiting also counted `/auth/me`, so normal page loads could exhaust the login limit and break the session check. | Only `POST /login`, `/register` and `/refresh` count; session reads and logout are skipped. | Browser run after the fix. |

## Verified controls

### Passwords and credentials

- Passwords are hashed with bcrypt, cost 10. Plain passwords are never stored or returned.
- Password policy is at least 12 characters with upper case, lower case, number and symbol, maximum 128.
- Login failures return the same message for an unknown user, a missing password hash and a wrong password.
- Inactive accounts cannot sign in.
- Password hashes are not selected by any user, profile, lead, report or export query.

### Access and refresh tokens

- Access tokens are signed JWTs with a separate secret, default TTL 15 minutes, and carry `type: access`.
- Refresh tokens are signed JWTs with a different secret, default TTL 7 days, a random `jti`, and `type: refresh`.
- Refresh tokens are stored as bcrypt hashes. The database stores the `jti` for indexed lookup; the raw token is not stored.
- Refresh rotation is atomic. Reuse of a revoked token revokes every active token for that user and writes `REFRESH_TOKEN_REUSE_DETECTED` to the audit log.
- Login and refresh use a single-active-session model: issuing a new refresh token revokes the account's previous tokens.
- Expired refresh tokens are revoked on use. Inactive users cannot refresh.
- Password change and logout revoke active refresh tokens.
- Access tokens are held in `localStorage`; refresh tokens are held only in an `HttpOnly` cookie and are not exposed to JavaScript.
- Production cookies are `Secure`, `SameSite=Lax`, `HttpOnly` and scoped to `/api/auth`.

### CSRF

- Double-submit cookie protection applies to state-changing cookie-authenticated routes: refresh, logout, users, profile and admin.
- The CSRF cookie is not `HttpOnly` so the client can copy it to `X-XSRF-TOKEN`; the value is random (24 bytes).
- Comparison uses `timingSafeEqual` after a length check.
- Unauthenticated requests still receive the authentication error rather than a CSRF error.
- Other API mutations authenticate with the `Authorization: Bearer` header, so a cross-site form cannot perform them.

### Authorization and RBAC

- All lead, research, pipeline, follow-up, analytics and report routes require authentication and `ADMIN` or `RESEARCHER`.
- User list, user detail, create user, role/status changes and deactivation are admin-only.
- A researcher can read and edit only their own profile through the self-service profile route.
- A non-admin cannot change a role, email or active state through the user route. The controller and service both reject privileged fields.
- Public registration can create only `RESEARCHER` accounts.
- The last active administrator cannot be deactivated or demoted.
- Ownership fields (`createdById`, `completedById`, `changedById`) come from the authenticated user, not the request body.
- Admin-only pages are guarded in the client, but the API is the enforcement point.

### Input validation and injection

- Zod schemas validate bodies, query parameters and UUID route parameters.
- Validation errors return `400` with field details; unknown fields are rejected on sensitive schemas.
- All database access uses Prisma parameterized queries. No raw SQL is built from user input; the readiness probe is a constant `SELECT 1`.
- Pagination is bounded (`limit` maximum 100; lead CSV selection maximum 500 IDs).
- JSON bodies are limited to 100 kB.
- Dates must parse to real dates. Enums are allow-listed. Website URLs must use HTTP or HTTPS.
- Search and filter values are passed to Prisma as values, not concatenated into SQL.

### XSS and link safety

- React escapes rendered strings by default. The application does not use `dangerouslySetInnerHTML`.
- User-supplied websites are rendered only when they parse as `http` or `https`.
- CSV cells are data, not HTML. Excel formula injection is blocked separately.
- The client build is served with a Content Security Policy by the reverse proxy in the documented deployment. The API already sends Helmet's CSP.

### CORS and headers

- CORS allows one configured origin (`CLIENT_ORIGIN`) with credentials, and returns no allow-origin for any other origin.
- Methods and headers are allow-listed; `Content-Disposition` and `X-Request-Id` are exposed.
- Helmet sets `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Strict-Transport-Security` and related headers.
- `x-powered-by` is disabled.
- A production smoke request confirmed the CSP, HSTS, referrer, frame and content-type headers.

### Rate limiting

- Login, registration and refresh: 20 attempts per 15 minutes per client. A direct check returned `401` for the first 20 wrong-password attempts and `429` for the next four; a session read after that still returned `401`, not `429`.
- Report generation and CSV export: 60 requests per 15 minutes per client.
- Limits use the client IP. With a reverse proxy, set `TRUST_PROXY=1` so the real client IP is used.
- The limiter is in process memory, not shared across instances.

### Sessions and audit logging

- Refresh sessions are rows with expiry and revocation time.
- Login, logout, registration, token rotation, token reuse, user changes, lead changes and research changes are audited.
- Audit metadata stores identifiers and changed field names, not passwords or tokens.
- The application never logs request bodies. Morgan access logs contain method, path, status, size, referrer and user agent.
- Unhandled errors are logged server-side and return a generic message with a request ID.

### Exports and PDFs

- CSV and PDF routes require authentication and a permitted role.
- CSV selects only report fields. Password hashes, tokens and private authentication rows are never selected.
- CSV is UTF-8 with a BOM and CRLF. Quotes, commas and newlines are escaped.
- Cells beginning with `=`, `+`, `-`, `@`, tab or carriage return receive a leading apostrophe to prevent spreadsheet formula execution.
- PDFs are generated by PDFKit from database values. There is no HTML-to-PDF rendering and no file path supplied by the user.
- PDF lead-detail requests must match the active filters; an unmatched lead returns `404`.
- Exports do not write to the server filesystem.

### Secrets and production configuration

- Real secrets are read from environment files that are not committed.
- `.env.example` files contain placeholders only.
- Production startup rejects missing secrets, secrets shorter than 32 characters, identical JWT secrets, a non-HTTPS `CLIENT_ORIGIN`, and a short bootstrap password.
- A production start with temporary random secrets succeeded. The temporary secrets were not written to the repository.
- Source maps are disabled in production.

## Residual risks and accepted limitations

These are not unresolved critical vulnerabilities, but they matter for deployment.

1. **Access token storage.** The access token is in `localStorage`, so any successful XSS could read it. React escaping, URL validation and a strict CSP reduce the risk. Moving to an in-memory access token with refresh-on-load would reduce it further; this was not changed in Phase 6 because it would alter the working session flow.
2. **Single-tenant permission model.** Every authenticated `RESEARCHER` can read and modify every lead. This is the product design, not a cross-lead authorization bug. If customers must be isolated, add an organization/tenant key and scope every query; that is a new feature.
3. **No MFA.** Authentication is email and password only. Add MFA before exposing the application to high-risk users.
4. **Rate limits are per process.** A multi-instance deployment needs a shared store (for example Redis) for consistent login and report limits. The current single-instance recommendation is in `docs/DEPLOYMENT.md`.
5. **No account lockout.** The limiter slows brute force but does not lock an account permanently. This avoids a denial-of-service lockout but is a policy choice.
6. **No virus scanning or uploads.** The application has no file-upload feature, so upload scanning is not applicable.
7. **Email verification is stored but not enforced.** `emailVerified` exists, but login does not require verification. Add a verified-email flow before self-service public registration is enabled.
8. **Static-host headers.** The API sets security headers. The built client must also be served with HTTPS, CSP, HSTS and the other headers in `docs/DEPLOYMENT.md`; the Vite development server does not provide production headers.
9. **Refresh cookie path.** The cookie is sent to all `/api/auth/*` routes, including login and registration, not only refresh and logout. This is acceptable for the current routes, but a narrower path would need separate cookie handling.
10. **No production penetration test.** This audit is code and local-runtime based. A pre-launch external test is recommended.

## Security test evidence

- `server/tests/security.test.ts`: 8 tests, all pass.
  - CSRF length mismatch returns 403, not 500.
  - Disallowed CORS origin receives no allow-origin.
  - Archived follow-up cannot be completed.
  - Partial lead update preserves omitted fields.
  - `javascript:` website is rejected.
  - Logout revokes the refresh token.
  - Password change revokes refresh tokens.
  - Refresh rotation rejects a reused token.
- `client/tests/SecurityPhase6.test.tsx`: 2 tests, all pass.
  - Researcher cannot open user management.
  - Unsafe website URLs are not rendered as links.
- Full backend suite: 209 passed. Full frontend suite: 62 passed.

## Conclusion

The confirmed Phase 6 vulnerabilities were fixed and covered by tests. No unresolved critical or high-severity issue remains in the audited code. The residual items above are deployment hardening and product-scope decisions, not hidden failures. Nothing was committed, pushed, published or deployed.
