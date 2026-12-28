# syntax=docker/dockerfile:1
#
# University Hub - single-container image for free PaaS hosting (Render, Koyeb, ...).
# One origin serves both the built React SPA and the PHP REST API:
#   /            -> frontend/dist (React Router fallback to index.html)
#   /api, /api/* -> backend/index.php (front controller)
# The PostgreSQL database is NOT part of this image - point DB_* env vars at
# a hosted database such as Neon (see deploy/render.env.example).

# ---------- Stage 1: build the React SPA ----------
FROM node:22-alpine AS frontend
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---------- Stage 2: PHP 8.3 serves the SPA + API ----------
FROM php:8.3-cli-alpine

# pdo_pgsql (database) and mbstring (input validation, upload filenames).
RUN apk add --no-cache postgresql-dev oniguruma-dev \
 && docker-php-ext-install pdo_pgsql mbstring \
 && printf 'upload_max_filesize = 12M\npost_max_size = 14M\n' > /usr/local/etc/php/conf.d/zz-university-hub.ini

WORKDIR /app
COPY backend ./backend
COPY deploy/router.php ./deploy/router.php
COPY --from=frontend /build/frontend/dist ./frontend/dist

# config.php prefers .env values over real environment variables, so the
# repository example must go - otherwise it would override the platform's
# DB_* / APP_* settings with local development defaults.
RUN rm -f backend/.env backend/.env.example \
 && mkdir -p backend/uploads backend/logs

ENV PHP_CLI_SERVER_WORKERS=4
EXPOSE 10000

CMD ["sh", "-c", "exec php -S 0.0.0.0:${PORT:-10000} -t frontend/dist deploy/router.php"]
