<?php
declare(strict_types=1);

/**
 * Session authentication + CSRF protection.
 *
 * The browser gets an HttpOnly session cookie after login. Every state-changing
 * request (POST/PUT/PATCH/DELETE) must also send the X-CSRF-Token header that
 * is handed out by /api/auth/me and /api/auth/login.
 */

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $lifetime = max(3600, (int) config('session.lifetime', 86400));
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.gc_maxlifetime', (string) $lifetime);

    session_name((string) config('session.name', 'university_hub_session'));
    session_set_cookie_params([
        'lifetime' => $lifetime,
        'path'     => '/',
        'httponly' => true,
        'secure'   => (bool) config('session.secure', false),
        'samesite' => 'Lax',
    ]);
    session_start();
}

function current_user_id(): ?int
{
    return isset($_SESSION['user_id']) ? (int) $_SESSION['user_id'] : null;
}

/**
 * Returns the id of the signed-in student or stops with 401.
 */
function require_auth(): int
{
    $userId = current_user_id();
    if ($userId === null) {
        fail('Authentication required. Please sign in.', 401);
    }

    $stmt = db()->prepare('SELECT id FROM users WHERE id = :id');
    $stmt->execute(['id' => $userId]);
    if ($stmt->fetch() === false) {
        $_SESSION = [];
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_destroy();
        }
        fail('Your session is no longer valid. Please sign in again.', 401);
    }
    return $userId;
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return (string) $_SESSION['csrf_token'];
}

/**
 * Rejects state-changing requests that do not carry the session CSRF token.
 * Signed-out visitors are ignored here - require_auth() answers them with 401.
 */
function require_csrf(): void
{
    if (empty($_SESSION['user_id'])) {
        return;
    }
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($token) || $token === '' || !hash_equals((string) ($_SESSION['csrf_token'] ?? ''), $token)) {
        fail('Invalid or missing CSRF token.', 403);
    }
}

/** Starts an authenticated session for the given user and returns a fresh CSRF token. */
function login_session(int $userId): string
{
    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf_token'];
}

function logout_session(): void
{
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'],
            $params['domain'],
            $params['secure'],
            $params['httponly']
        );
    }
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_destroy();
    }
}