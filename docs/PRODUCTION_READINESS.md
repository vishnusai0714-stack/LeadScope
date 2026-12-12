# LeadScope Production Readiness Checklist

Status: **application prepared and verified locally; no public deployment performed.**

## Legend

- **Tested**: verified in this environment by a command, test, build or browser run.
- **Prepared**: configuration and instructions exist, but the production service was not provisioned.
- **External**: needs a provider account, credentials, DNS or approval.

## Application

| Item | Status | Evidence / action |
|------|--------|-------------------|
| All Phase 1–6 features present | Tested | 209 backend tests, 62 frontend tests, browser workflow |
| Server typecheck | Tested | `npm run typecheck` passes |
| Client typecheck | Tested | `npx tsc --noEmit` passes |
| Server production build | Tested | `npm run build` passes |
| Client production build | Tested | `npm run build` passes, source maps off |
| Server production startup | Tested | Built `dist/server.js` started with `NODE_ENV=production` on port 4100 |
| Liveness endpoint | Tested | `GET /api/health` returns 200 |
| Readiness endpoint | Tested | `GET /api/health/ready` returned 200 with the database reachable |
| Security headers | Tested | CSP, HSTS, frame, referrer and content-type headers observed |
| Production env validation | Tested | Rejects short/equal secrets and non-HTTPS origin |
| Public registration disabled by default | Tested | Server gate and client link hidden in production build |
| Authentication rate limit | Tested | Login/register/refresh only; 20 per 15 minutes |
| Report rate limit | Tested | 60 reports per 15 minutes |
| CSRF protection | Tested | Mismatch returns 403 |
| Refresh revocation and reuse detection | Tested | Logout, password change and reuse covered |
| CSV formula-injection protection | Tested | Phase 5 tests |
| PDF generation | Tested | All five report types produce valid PDFs |
| Database schema valid | Tested | `prisma validate` passes |
| Migrations current | Tested | 5 migrations, schema up to date |
| Backup command | Tested | `pg_dump -Fc` produced a 57 kB archive with 120 TOC entries |
| Restore procedure documented | Prepared | `docs/BACKUP_RESTORE.md`; not executed against production |
| Error handling does not leak internals | Tested | Generic 500 body; details only for validation |
| Source maps hidden | Tested | Client production build |
| No secrets in examples | Tested | Placeholder-only `.env.example` files |

## Deployment preparation

| Item | Status | Action |
|------|--------|--------|
| Production environment template | Prepared | `server/.env.example`, `client/.env.example` |
| Production configuration guide | Prepared | `docs/DEPLOYMENT.md` |
| Reverse-proxy configuration | Prepared | Nginx and Caddy examples in `docs/DEPLOYMENT.md` |
| HTTPS | External | Certificate from the hosting provider or Let's Encrypt |
| Managed PostgreSQL | External | Provider account and connection string |
| Database backup schedule | External | Provider automated backups plus the documented dump |
| Log collection | External | Provider log drain or local log rotation |
| Uptime monitoring | External | Point at `/api/health/ready` |
| Secret storage | External | Provider secret manager or environment variables |
| DNS and domain | External | Domain owner |
| SMTP / email delivery | Not implemented | No email feature exists |
| Error tracking | Not implemented | Optional Sentry or equivalent |
| Shared rate-limit store | Not implemented | Needed only for more than one API instance |
| External penetration test | Recommended | Before public launch |

## Hosting recommendation

For this architecture, a small managed setup is appropriate:

1. **API:** one Node 20+ service on Render, Railway, Fly.io or a small VPS. Set the server environment variables and run `prisma migrate deploy` before the new release starts.
2. **Database:** managed PostgreSQL 17 with automated daily backups and point-in-time recovery if available.
3. **Client:** static build (`client/dist`) on the same host behind the reverse proxy, or on a static host with the API on an `api.` subdomain.
4. **Proxy:** Nginx or Caddy terminates TLS and forwards `/api` to the API.

For the simplest cookie and CORS behaviour, use one origin: `https://app.example.com` serves the client and `/api`. Avoid a separate client origin unless you have tested the cookie and CORS setup.

## Go-live gates

Do not open the application to real users until all of these are true:

- [ ] Production database is provisioned and `prisma migrate deploy` completed.
- [ ] Both JWT secrets are independent random values of at least 32 characters.
- [ ] `CLIENT_ORIGIN` is the exact HTTPS origin and there are no trailing slashes.
- [ ] `TRUST_PROXY=1` only if exactly one trusted proxy is in front of the API.
- [ ] Bootstrap admin password is strong and the bootstrap variables are removed after the first login.
- [ ] `ALLOW_PUBLIC_REGISTRATION` is explicitly `false` for a private deployment.
- [ ] TLS is active and HTTP redirects to HTTPS.
- [ ] The client is served with CSP, HSTS, `X-Content-Type-Options` and `Referrer-Policy`.
- [ ] `/api/health/ready` is monitored.
- [ ] A restore has been tested on a non-production database.
- [ ] Logs do not contain request bodies, passwords or tokens.
- [ ] A backup schedule and retention policy are recorded.

## Known blockers to a public launch

None in the application code. The remaining work is external provisioning, credentials, domain/DNS and a restore rehearsal. Those are intentionally outside Phase 6 because deployment requires explicit approval.
