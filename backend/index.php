<?php
declare(strict_types=1);

/**
 * University Hub - REST API front controller.
 *
 * Run locally with:
 *   php -S 127.0.0.1:8001 backend/index.php
 *
 * Every request to /api/... is routed to a handler in backend/api/.
 * Nothing outside /api is served from this folder, so uploads stay private.
 */

require __DIR__ . '/config/config.php';
require __DIR__ . '/config/database.php';
require __DIR__ . '/config/helpers.php';
require __DIR__ . '/config/router.php';
require __DIR__ . '/middleware/session_handler.php';
require __DIR__ . '/middleware/auth.php';

date_default_timezone_set((string) config('app.timezone', 'UTC'));
error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');
// PaaS dashboards (Render, ...) only surface the process output, so the
// built-in server logs to stderr; a local run keeps a file inside backend/logs.
ini_set('error_log', PHP_SAPI === 'cli-server' ? 'php://stderr' : __DIR__ . '/logs/php-error.log');

// ---------------------------------------------------------------------------
// CORS (only needed when the frontend is served from another origin).
// In development Vite proxies /api to this server, so requests are same-origin.
// ---------------------------------------------------------------------------
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, (array) config('cors.origins', []), true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Headers: Content-Type, X-CSRF-Token');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// ---------------------------------------------------------------------------
// Convert any uncaught exception into a JSON error instead of an HTML page.
// ---------------------------------------------------------------------------
set_exception_handler(static function (Throwable $e): void {
    $line = '[university-hub] ' . get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine();
    for ($cause = $e->getPrevious(); $cause !== null; $cause = $cause->getPrevious()) {
        $line .= PHP_EOL . '  caused by ' . get_class($cause) . ': ' . $cause->getMessage() . ' @ ' . $cause->getFile() . ':' . $cause->getLine();
    }
    error_log($line);
    if ($e instanceof PDOException && str_starts_with((string) $e->getCode(), '23')) {
        fail('The request conflicts with existing data (duplicate or invalid reference).', 409);
    }
    $debug = (bool) config('app.debug', false);
    fail($debug ? $e->getMessage() : 'An unexpected server error occurred.', 500);
});

start_session();

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

if ($path === '/' || $path === '/api') {
    json_response([
        'name'    => 'University Hub API',
        'version' => '1.0.0',
        'status'  => 'ok',
    ]);
}

if (!str_starts_with($path, '/api/')) {
    fail('Not found.', 404);
}

// CSRF protection for state-changing requests. Login and register are exempt
// because the visitor has no authenticated session yet.
$csrfExempt = ['/api/auth/login', '/api/auth/register'];
if (!in_array($method, ['GET', 'HEAD', 'OPTIONS'], true) && !in_array($path, $csrfExempt, true)) {
    require_csrf();
}

$router = new Router();

require __DIR__ . '/api/shared.php';
require __DIR__ . '/api/auth.php';
require __DIR__ . '/api/academic_years.php';
require __DIR__ . '/api/teachers.php';
require __DIR__ . '/api/subjects.php';
require __DIR__ . '/api/grades.php';
require __DIR__ . '/api/schedules.php';
require __DIR__ . '/api/attachments.php';
require __DIR__ . '/api/assignments.php';
require __DIR__ . '/api/groups.php';
require __DIR__ . '/api/projects.php';
require __DIR__ . '/api/transactions.php';
require __DIR__ . '/api/enrollments.php';
require __DIR__ . '/api/study_planner.php';
require __DIR__ . '/api/notes.php';
require __DIR__ . '/api/achievements.php';
require __DIR__ . '/api/dashboard.php';
require __DIR__ . '/api/reports.php';

$router->dispatch($method, $path);
