<?php
declare(strict_types=1);

/**
 * Router for PHP's built-in web server on a PaaS (Render, Koyeb, ...).
 *
 *   /api, /api/*      -> backend/index.php (REST front controller)
 *   existing file     -> served as a static asset from frontend/dist
 *   missing asset     -> 404 (never index.html, so stale bundles fail loudly)
 *   anything else     -> frontend/dist/index.html (React Router fallback)
 *
 * Mirrors deploy/nginx/university-hub.conf: the SPA and the API share one
 * origin, so session cookies and CSRF tokens work without CORS.
 */

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$path = is_string($path) ? $path : '/';

if ($path === '/api' || str_starts_with($path, '/api/')) {
    require dirname(__DIR__) . '/backend/index.php';
    return true;
}

$dist = dirname(__DIR__) . '/frontend/dist';
$file = $dist . $path;

// Returning false hands the request back to the built-in server, which
// streams the file with the right Content-Type.
if (
    $path !== '/'
    && !str_contains($path, "\0")
    && is_file($file)
    && str_starts_with((string) realpath($file), (string) realpath($dist))
) {
    return false;
}

// A missing file with an extension (hashed /assets/*, /favicon.ico, ...) is
// a real 404 - answering with index.html would break asset loading silently.
if (str_starts_with($path, '/assets/') || preg_match('#/\.[^/]+$#', $path) === 1 || preg_match('#\.[a-z0-9]{2,8}$#i', $path) === 1) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Not found.';
    return true;
}

http_response_code(200);
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
readfile($dist . '/index.html');
return true;
