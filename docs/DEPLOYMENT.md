# LeadScope Deployment Guide

This guide describes a single-origin production deployment. No deployment was performed in Phase 6. All values below are placeholders.

## Recommended topology

```
Internet
  │ HTTPS
  ▼
Nginx or Caddy
  ├─ /            → /srv/leadscope/client/dist (static React build)
  └─ /api/*       → 127.0.0.1:4000 (Node API)
                         └─ PostgreSQL 17 (managed or private network)
```

Use one public hostname, for example `https://app.example.com`. The client calls only relative `/api` paths, so it needs no build-time API URL. A same-origin setup keeps the refresh cookie first-party and makes CORS simple.

A suitable small deployment is one Node process plus managed PostgreSQL. More than one API instance needs a shared rate-limit store; the current limiter is in process memory.

## Prerequisites

- Node.js 20.19 or newer.
- PostgreSQL 17.
- A TLS certificate and a domain.
- A random secret generator (`openssl rand -hex 32`).
- A reverse proxy (Nginx or Caddy).

## 1. Build the release

From the repository root:

```bash
npm ci
npm run build
```

This creates:

- `server/dist/` — compiled API.
- `client/dist/` — static client, no source maps.

Build the client with production settings. If a `client/.env` exists, make sure it does not enable public registration unless you want it:

```dotenv
VITE_ALLOW_PUBLIC_REGISTRATION=false
```

If the variable is omitted, the production build hides public registration.

## 2. Create the server environment file

Copy the template to a file outside the repository, for example `/etc/leadscope/server.env`, with mode `600`:

```bash
sudo install -m 600 -o leadscope -g leadscope /dev/null /etc/leadscope/server.env
```

Contents (replace every placeholder):

```dotenv
NODE_ENV=production
PORT=4000
DATABASE_URL="postgresql://USER:PASSWORD@DB_HOST:5432/leadscope?schema=public&sslmode=require"
CLIENT_ORIGIN="https://app.example.com"

# Set to 1 only when exactly one trusted reverse proxy is in front of the API.
TRUST_PROXY=1

JWT_SECRET="REPLACE_WITH_64_RANDOM_HEX_CHARACTERS"
JWT_ACCESS_TTL="15m"
JWT_REFRESH_SECRET="REPLACE_WITH_A_DIFFERENT_64_RANDOM_HEX_VALUE"
JWT_REFRESH_TTL="7d"

ALLOW_PUBLIC_REGISTRATION=false
```

Rules:

- `CLIENT_ORIGIN` must be the exact HTTPS origin. No path, no trailing slash.
- The two JWT values must differ and each must be at least 32 characters. Use 64 hex characters.
- Use `sslmode=require` or the provider's required TLS mode for a managed database.
- Set `TRUST_PROXY=1` only behind one proxy. Do not set it when the API is directly reachable.
- Do not put `DATABASE_URL`, secrets or bootstrap credentials in the repository.

The server refuses to start in production when the secrets are too short or equal, or when `CLIENT_ORIGIN` is not HTTPS.

## 3. Create the first administrator

For a new empty database, set these temporarily in the environment file:

```dotenv
BOOTSTRAP_ADMIN_EMAIL="admin@example.com"
BOOTSTRAP_ADMIN_NAME="System Administrator"
BOOTSTRAP_ADMIN_PASSWORD="REPLACE_WITH_A_TEMPORARY_PASSWORD_OF_AT_LEAST_12_CHARACTERS"
```

The server creates the admin only when no `ADMIN` user exists. After the first successful start, remove all three bootstrap variables and restart. Change the password after the first login.

## 4. Apply database migrations

Run this against the production database before starting the new release:

```bash
cd server
set -a; . /etc/leadscope/server.env; set +a
npx prisma migrate deploy
npx prisma validate
npx prisma migrate status
```

Expected result: five migrations, database schema up to date.

Run the seed once for the standard service categories. It is idempotent:

```bash
npx prisma db seed
```

Do not run `prisma migrate reset`, `prisma db push --force-reset`, `DROP DATABASE`, or any destructive reset against production.

## 5. Start the API

### systemd example

`/etc/systemd/system/leadscope-api.service`:

```ini
[Unit]
Description=LeadScope API
After=network.target

[Service]
Type=simple
User=leadscope
Group=leadscope
WorkingDirectory=/opt/leadscope/server
EnvironmentFile=/etc/leadscope/server.env
ExecStart=/usr/bin/node dist/server.js
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now leadscope-api
sudo systemctl status leadscope-api
```

The process listens on `127.0.0.1:4000` behind the proxy. Do not expose port 4000 publicly.

Health checks:

```bash
curl -fsS http://127.0.0.1:4000/api/health
curl -fsS http://127.0.0.1:4000/api/health/ready
```

`/api/health` is liveness. `/api/health/ready` performs `SELECT 1`; use it for readiness and monitoring.

## 6. Serve the client and proxy the API

### Nginx example

```nginx
server {
    listen 80;
    server_name app.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    http2 on;
    server_name app.example.com;

    ssl_certificate     /etc/letsencrypt/live/app.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.example.com/privkey.pem;

    root /srv/leadscope/client/dist;
    index index.html;

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "no-referrer" always;
    add_header Content-Security-Policy "default-src 'self'; base-uri 'self'; font-src 'self' data:; img-src 'self' data:; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'self'; form-action 'self'; upgrade-insecure-requests" always;

    location /api/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
        client_max_body_size 100k;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }

    location ~* \.(js|css|png|svg|woff2)$ {
        expires 7d;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }
}
```

`proxy_pass http://127.0.0.1:4000;` without a trailing URI preserves `/api/...`. The API expects the `/api` prefix.

### Caddy example

```caddyfile
app.example.com {
    root * /srv/leadscope/client/dist
    encode gzip

    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "SAMEORIGIN"
        Referrer-Policy "no-referrer"
        Content-Security-Policy "default-src 'self'; base-uri 'self'; font-src 'self' data:; img-src 'self' data:; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'self'; form-action 'self'; upgrade-insecure-requests"
    }

    handle /api/* {
        reverse_proxy 127.0.0.1:4000
    }

    handle {
        try_files {path} /index.html
        file_server
    }
}
```

Caddy obtains TLS automatically when DNS points at the host.

## 7. Production behaviour to expect

- `Secure` refresh cookies require HTTPS. Login will appear to work over HTTP but refresh will fail; always use TLS.
- `CLIENT_ORIGIN` must match the browser origin exactly, or CORS rejects the request.
- Public registration is hidden in the production client build and blocked by the server unless explicitly enabled.
- Rate limiting behind a proxy requires `TRUST_PROXY=1`; otherwise all clients share the proxy IP.
- The API sends Helmet headers on its own responses. The static client gets headers from the proxy.

## 8. Updating a deployment

```bash
# On the build host
npm ci
npm run build

# On the server, after copying the new release
cd /opt/leadscope/server
set -a; . /etc/leadscope/server.env; set +a
npx prisma migrate deploy
sudo systemctl restart leadscope-api
```

Then check `/api/health/ready`, log in, and open a lead. Keep the previous release until the check passes. Take a database backup before a release that includes a migration.

## 9. Logging and monitoring

- The API logs access lines through Morgan. Production uses the `combined` format: client IP, time, method, path, status, size, referrer and user agent.
- Request bodies, passwords and tokens are not logged by the application.
- Send logs to the provider's log service or configure rotation. A simple `logrotate` policy for the systemd journal is usually enough on a VPS.
- Monitor `/api/health/ready` every minute. Alert after two consecutive failures.
- Monitor disk usage for PostgreSQL and backups.

## 10. Rollback

1. Stop the API.
2. Restore the pre-release database backup to a new database, or use the provider's point-in-time recovery.
3. Point `DATABASE_URL` at the restored database.
4. Deploy the previous application build.
5. Start the API and check readiness.

Do not restore an old dump over the live database without a current backup and an explicit decision. See `docs/BACKUP_RESTORE.md`.

## 11. Hosting options

| Option | Fit | Notes |
|--------|-----|-------|
| Render / Railway | Small team, managed | Web service + managed PostgreSQL; set env vars and a start command |
| Fly.io | Small team, multi-region later | One machine is enough; add a shared limiter before scaling |
| VPS + Nginx + managed PostgreSQL | Full control | Use the systemd and Nginx examples above |
| Static host + separate API host | Possible | Requires a tested cross-origin cookie and CORS setup; same-origin is simpler |

For the static-host option, `CLIENT_ORIGIN` is the client origin, the API needs its own HTTPS hostname, and the browser must send credentials. The current cookie is host-only for the API host and `SameSite=Lax`; this works for same-site subdomains but needs an explicit test. Same-origin remains the recommended deployment.

## 12. Not included

- No deployment was performed.
- No DNS, certificate, database or hosting account was created.
- No email, SMS, queue, object storage or CDN integration exists.
- No external error tracker or uptime service is configured.
