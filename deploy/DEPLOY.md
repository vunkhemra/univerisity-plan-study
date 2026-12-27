# Deploying University Hub on a VPS (nginx + PHP-FPM + PostgreSQL)

Target stack: **Ubuntu 24.04 LTS**, **nginx** (static SPA + reverse proxy), **PHP 8.3 FPM**
(plain PHP API), **PostgreSQL 16**, **Let's Encrypt** for TLS.

```
Internet ──▶ nginx :443 ──┬── /            → frontend/dist (React SPA, index.html fallback)
                          └── /api, /api/* → PHP-FPM → backend/index.php (front controller)
                                                          │
                                                          ├─ backend/.env      (secrets, gitignored)
                                                          ├─ backend/uploads/  (private files, not in webroot)
                                                          └─ PostgreSQL :5432  (localhost only)
```

One origin for everything: the frontend calls the API with a relative path (`/api`), so
session cookies (`HttpOnly`, `SameSite=Lax`) and CSRF tokens work with **no CORS**.

Replace throughout:

| Placeholder | Meaning | Example |
| --- | --- | --- |
| `YOUR_DOMAIN` | DNS name pointing at the VPS | `hub.example.com` |
| `YOUR_EMAIL` | contact for Let's Encrypt | `you@example.com` |
| `YOUR_DB_PASSWORD` | password for the `university_hub` DB role | `openssl rand -hex 24` |
| `YOUR_STRONG_PASSWORD` | first login password | from a password manager |

Files provided in `deploy/`:

| File | Purpose |
| --- | --- |
| `deploy/nginx/university-hub.conf` | final TLS site (SPA + `/api` → PHP-FPM) |
| `deploy/nginx/00-acme-bootstrap.conf` | one-time HTTP site to get the first certificate |
| `deploy/backend.env.production.example` | template for `backend/.env` on the server |
| `deploy/DEPLOY.md` | this checklist |

---

## 0. Prerequisites

- VPS (1–2 GB RAM) running Ubuntu 24.04 LTS with SSH + sudo.
- DNS `A` (and `AAAA` if you use IPv6) record for `YOUR_DOMAIN` → the VPS IP (wait until it resolves).
- **Everything you want live must be pushed to git first.** This repo has only one commit
  (`be5a36e`) and lots of uncommitted changes locally — a clone on the server gets the
  committed state only:

```bat
cd university-hub
git status
git add -A
git commit -m "Prepare for deployment"
git push origin main
```

> Ubuntu 22.04 ships PHP 8.1, which is too old (the app needs 8.2+). Either use 24.04
> (PHP 8.3) or, on 22.04, add `ppa:ondrej/php` and install the `php8.3-*` packages instead.

## 1. Install packages (on the VPS)

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx php8.3-fpm php8.3-cli php8.3-pgsql php8.3-mbstring postgresql certbot git

# Node.js only to build the frontend (not needed at runtime)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

php -v          # must be 8.2+
node -v         # must be 20+
```

## 2. Create the database and role

```bash
sudo -u postgres psql <<'SQL'
CREATE ROLE university_hub LOGIN PASSWORD 'YOUR_DB_PASSWORD';
CREATE DATABASE university_hub OWNER university_hub ENCODING 'UTF8';
SQL
```

Notes: keep `YOUR_DB_PASSWORD` free of single quotes `'` (e.g. `openssl rand -hex 24`).
PostgreSQL listens on `127.0.0.1:5432` only by default — no firewall opening needed.

## 3. Get the code

```bash
sudo mkdir -p /var/www/university-hub
sudo chown "$USER:www-data" /var/www/university-hub
git clone https://github.com/vunkhemra/univerisity-plan-study.git /var/www/university-hub
cd /var/www/university-hub
```

## 4. Build the frontend

```bash
cd /var/www/university-hub/frontend
npm ci
npm run build          # outputs frontend/dist
```

> On a 1 GB VPS the Vite build can be OOM-killed — add swap
> (`sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile`)
> or build locally and copy `frontend/dist` up.

## 5. Configure the backend

```bash
cd /var/www/university-hub
cp deploy/backend.env.production.example backend/.env
nano backend/.env                      # replace every YOUR_* placeholder

sudo chown root:www-data backend/.env  # readable by root + www-data only
sudo chmod 640 backend/.env

# PHP-FPM (www-data) must be able to write uploads and logs:
sudo chown -R www-data:www-data backend/uploads backend/logs
```

Key values: `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://YOUR_DOMAIN`,
`SESSION_SECURE=true`, `DB_*` from step 2, `SEED_USER_*` (real email + strong password).

## 6. Create the schema and the account

**Option A — fresh start with the demo dataset** (dates are generated relative to today):

```bash
cd /var/www/university-hub
sudo -u www-data php backend/database/seed.php --reset
```

`--reset` **drops and recreates every table** — never run it on a database with real data.
For empty tables only (no demo data) use `--schema` and then register the first account on
`https://YOUR_DOMAIN` (registration is open only while `users` is empty).

Run as `www-data` because `backend/.env` is group-readable by `www-data` only.

**Option B — bring your existing local data**

```bat
rem On the Windows dev machine (PostgreSQL 18 bin folder):
set PGPASSWORD=university_hub_local
"C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -h 127.0.0.1 -p 5433 -U postgres ^
  -d university_hub --no-owner --no-privileges -Fp -f university_hub.sql

scp university_hub.sql USER@SERVER:/tmp/
scp -r backend\uploads USER@SERVER:/tmp/uh-uploads
```

```bash
# On the server (database must still be empty - do NOT run seed.php, it wipes tables):
PGPASSWORD='YOUR_DB_PASSWORD' psql -h 127.0.0.1 -U university_hub -d university_hub -f /tmp/university_hub.sql
sudo cp -a /tmp/uh-uploads/. /var/www/university-hub/backend/uploads/
sudo chown -R www-data:www-data /var/www/university-hub/backend/uploads
sudo rm -rf /tmp/uh-uploads /tmp/university_hub.sql
```

After the first successful sign-in: change the password again if it came from
`SEED_USER_PASSWORD`, then clear `SEED_USER_PASSWORD` in `backend/.env`.

## 7. PHP upload limits

`MAX_UPLOAD_MB=10` needs matching PHP limits (Ubuntu's defaults are 2M / 8M).
nginx's `client_max_body_size 12m` is already set in the site config.

```bash
printf 'upload_max_filesize = 12M\npost_max_size = 14M\n' | sudo tee /etc/php/8.3/fpm/conf.d/90-university-hub.ini
sudo systemctl restart php8.3-fpm
```

## 8. nginx + TLS (first certificate)

```bash
cd /var/www/university-hub
sudo mkdir -p /var/www/certbot
sudo rm -f /etc/nginx/sites-enabled/default

# 8a. temporary HTTP-only site that answers the ACME challenge
sudo cp deploy/nginx/00-acme-bootstrap.conf /etc/nginx/sites-available/
sudo ln -sf /etc/nginx/sites-available/00-acme-bootstrap.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# 8b. issue the certificate (webroot challenge; reload nginx after each renewal)
sudo certbot certonly --webroot -w /var/www/certbot -d YOUR_DOMAIN \
  -m YOUR_EMAIL --agree-tos --no-eff-email \
  --deploy-hook "systemctl reload nginx"

# 8c. enable the real site (edit YOUR_DOMAIN in 3 places first)
sudo cp deploy/nginx/university-hub.conf /etc/nginx/sites-available/
sudo nano /etc/nginx/sites-available/university-hub.conf
sudo ln -sf /etc/nginx/sites-available/university-hub.conf /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/00-acme-bootstrap.conf
sudo nginx -t && sudo systemctl reload nginx

# 8d. confirm automatic renewal works
sudo certbot renew --dry-run
```

Certificate files must exist at `/etc/letsencrypt/live/YOUR_DOMAIN/` before
`university-hub.conf` can load — that is what step 8a/8b is for. Renewals are handled by
`certbot.timer` (installed with the package) using the webroot path, which the final
site's port-80 block keeps serving.

## 9. Firewall (if `ufw` is active)

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

## 10. Verify

```bash
curl -sI https://YOUR_DOMAIN | head -1                 # HTTP/2 200
curl -s  https://YOUR_DOMAIN/api                       # {"success":true,...,"status":"ok"}
curl -s  https://YOUR_DOMAIN/api/auth/me               # 401 JSON (not HTML)
sudo tail -n 20 /var/www/university-hub/backend/logs/php-error.log   # should be empty
```

Then in a browser: open `https://YOUR_DOMAIN`, sign in, open **Assignments → add an
attachment** (proves session cookie, CSRF, uploads and PHP limits all work).

## 11. Updating a deployment

```bash
cd /var/www/university-hub
git pull --ff-only
cd frontend && npm ci && npm run build && cd ..
sudo systemctl reload php8.3-fpm        # only needed when PHP files changed
```

No DB migration framework exists: `schema.sql` drops and recreates tables, so apply schema
changes by hand (`psql ... -f`) after taking a backup.

## 12. Backups

```bash
sudo mkdir -p /var/backups/university-hub

sudo tee /usr/local/sbin/backup-university-hub.sh >/dev/null <<'SH'
#!/usr/bin/env bash
set -euo pipefail
APP_DIR=/var/www/university-hub
DEST=/var/backups/university-hub
STAMP=$(date +%F)
sudo -u postgres pg_dump --no-owner --no-privileges university_hub | gzip > "$DEST/db-$STAMP.sql.gz"
tar czf "$DEST/uploads-$STAMP.tar.gz" -C "$APP_DIR/backend" uploads
find "$DEST" -type f -mtime +14 -delete
SH
sudo chmod 700 /usr/local/sbin/backup-university-hub.sh

# daily at 03:15 as root
echo '15 3 * * * root /usr/local/sbin/backup-university-hub.sh' | sudo tee /etc/cron.d/university-hub-backup
```

The script keeps 14 days of DB dumps and the private attachments (`backend/uploads/`).
Copy `/var/backups/university-hub` off the server regularly (rsync/rclone/scp) — a backup
that only lives on the same disk is not a backup.

---

## Troubleshooting

| Symptom | Check |
| --- | --- |
| `nginx -t`: cannot load certificate | Step 8b not done yet, or `YOUR_DOMAIN` in the ssl paths doesn't match the issued cert name (`ls /etc/letsencrypt/live/`). |
| `502 Bad Gateway` on `/api` | PHP-FPM down or socket mismatch: `systemctl status php8.3-fpm`, `ls /run/php/`. Socket path must match `fastcgi_pass` in the site config. |
| `500` on `/api` | `sudo tail -n 50 backend/logs/php-error.log`. Frequent causes: wrong DB credentials in `backend/.env`, or `.env` not readable by `www-data` (`sudo -u www-data cat backend/.env` should print it). |
| `413 Request Entity Too Large` | Upload limits: `client_max_body_size` (nginx), `90-university-hub.ini` (PHP) — then restart php-fpm. |
| Login "succeeds" but you're bounced back to the login page | Must be served via `https://` when `SESSION_SECURE=true`. Check `curl -sI https://YOUR_DOMAIN` and the browser's cookie storage. |
| Refreshing a page shows nginx 404 | The SPA fallback (`try_files $uri $uri/ /index.html;`) is missing — make sure `university-hub.conf` is the enabled site. |
| Old frontend after deploy | `npm run build` not run, or `dist/` not rebuilt. `/assets/*` are cached forever by design — new builds get new hashed names. |

## Security checklist (all covered above)

- [x] `backend/.env` outside the document root, `chmod 640 root:www-data`
- [x] `APP_DEBUG=false` (error messages are never shown to clients)
- [x] HTTPS only, `SESSION_SECURE=true`
- [x] `backend/uploads/` and `backend/logs/` writable by `www-data`, not served by nginx
- [x] seed password is strong and cleared from `.env` after first login
- [x] PostgreSQL bound to localhost, firewall allows only SSH + HTTP(S)
