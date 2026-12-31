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
    // Store sessions in PostgreSQL: file sessions live on the container's
    // ephemeral disk and vanish on restarts / spin-downs (Render free tier).
    session_set_save_handler(new PgSessionHandler($lifetime), true);
    session_start();
    // A cleared session row (inactivity, redeploy, reseed) falls back to the
    // long-lived remember cookie instead of asking for the password again.
    remember_login();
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
    issue_remember_token($userId);
    return $_SESSION['csrf_token'];
}

function logout_session(): void
{
    revoke_remember_token();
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

/*
 * "Stay signed in" remember cookie.
 *
 * The session cookie alone signs the student out whenever the `sessions` row
 * disappears (30 days of inactivity, a redeploy with a fresh database, or a
 * `seed.php --reset`). This second cookie lives for a year, holds a random
 * token whose SHA-256 is stored in `remember_tokens`, and signs the browser
 * straight back in so email + password are only typed once.
 */

function remember_cookie_name(): string
{
    return (string) config('session.name', 'university_hub_session') . '_remember';
}

function remember_lifetime(): int
{
    return max(86400, (int) config('session.remember_lifetime', 31536000));
}

/** PDO handle for the token table, created on first use on older databases. */
function remember_db(): PDO
{
    static $ready = false;
    if (!$ready) {
        try {
            db()->query('SELECT 1 FROM remember_tokens LIMIT 1');
        } catch (PDOException $e) {
            if ((string) $e->getCode() !== '42P01') {
                throw $e;
            }
            db()->exec(
                'CREATE TABLE IF NOT EXISTS remember_tokens (
                    token_hash TEXT PRIMARY KEY,
                    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    expires_at TIMESTAMPTZ NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                );
                CREATE INDEX IF NOT EXISTS idx_remember_tokens_user ON remember_tokens (user_id)'
            );
        }
        $ready = true;
    }
    return db();
}

function issue_remember_token(int $userId): void
{
    $pdo = remember_db();
    $token = bin2hex(random_bytes(32));
    $lifetime = remember_lifetime();

    // One token per sign-in: every browser that logged in keeps its own row,
    // so signing in on the phone does not sign the laptop out.
    $pdo->prepare('DELETE FROM remember_tokens WHERE expires_at <= NOW()')->execute();
    $pdo->prepare(
        'INSERT INTO remember_tokens (token_hash, user_id, expires_at)
         VALUES (:hash, :user_id, :expires_at)'
    )->execute([
        'hash'       => hash('sha256', $token),
        'user_id'    => $userId,
        // db() pins the connection to UTC, so gmdate() matches NOW().
        'expires_at' => gmdate('Y-m-d H:i:s', time() + $lifetime),
    ]);

    setcookie(remember_cookie_name(), $token, [
        'expires'  => time() + $lifetime,
        'path'     => '/',
        'secure'   => (bool) config('session.secure', false),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    $_COOKIE[remember_cookie_name()] = $token;
}

function forget_remember_cookie(): void
{
    setcookie(remember_cookie_name(), '', [
        'expires'  => time() - 42000,
        'path'     => '/',
        'secure'   => (bool) config('session.secure', false),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    unset($_COOKIE[remember_cookie_name()]);
}

/** Signs the browser in from a valid remember cookie when the session is empty. */
function remember_login(): void
{
    if (current_user_id() !== null) {
        return;
    }
    $token = $_COOKIE[remember_cookie_name()] ?? '';
    if (!is_string($token) || preg_match('/^[a-f0-9]{64}$/', $token) !== 1) {
        return;
    }

    $stmt = remember_db()->prepare(
        'SELECT user_id FROM remember_tokens WHERE token_hash = :hash AND expires_at > NOW()'
    );
    $stmt->execute(['hash' => hash('sha256', $token)]);
    $userId = $stmt->fetchColumn();

    if ($userId === false) {
        forget_remember_cookie();
        return;
    }
    $_SESSION['user_id'] = (int) $userId;
}

/** Deletes the token this browser presented so logout really signs it out. */
function revoke_remember_token(): void
{
    $token = $_COOKIE[remember_cookie_name()] ?? '';
    if (is_string($token) && $token !== '') {
        remember_db()
            ->prepare('DELETE FROM remember_tokens WHERE token_hash = :hash')
            ->execute(['hash' => hash('sha256', $token)]);
    }
    forget_remember_cookie();
}
