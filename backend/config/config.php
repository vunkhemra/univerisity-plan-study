<?php
declare(strict_types=1);

/**
 * Loads backend/.env (key=value pairs) and exposes a small config() helper.
 * Nothing here depends on Composer - the backend is plain PHP + PDO.
 */

function parse_env_file(string $path): array
{
    $vars = [];
    if (!is_file($path)) {
        return $vars;
    }
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
            continue;
        }
        [$key, $value] = explode('=', $line, 2);
        $key = trim($key);
        $value = trim($value);
        if (strlen($value) >= 2) {
            $first = $value[0];
            $last = $value[strlen($value) - 1];
            if (($first === '"' && $last === '"') || ($first === "'" && $last === "'")) {
                $value = substr($value, 1, -1);
            }
        }
        $vars[$key] = $value;
    }
    return $vars;
}

function config(?string $key = null, mixed $default = null): mixed
{
    static $config = null;

    if ($config === null) {
        $root = dirname(__DIR__);
        $env = parse_env_file($root . '/.env.example');
        $env = array_merge($env, parse_env_file($root . '/.env'));

        $get = static function (string $name, string $fallback = '') use ($env): string {
            if (array_key_exists($name, $env) && $env[$name] !== '') {
                return (string) $env[$name];
            }
            $fromProcess = getenv($name);
            if ($fromProcess !== false && $fromProcess !== '') {
                return (string) $fromProcess;
            }
            return $fallback;
        };

        $origins = array_values(array_filter(array_map('trim', explode(',', $get('CORS_ORIGINS', '')))));

        $config = [
            'app' => [
                'env'      => $get('APP_ENV', 'production'),
                'debug'    => filter_var($get('APP_DEBUG', 'false'), FILTER_VALIDATE_BOOLEAN),
                'url'      => $get('APP_URL', ''),
                'timezone' => $get('APP_TIMEZONE', 'Asia/Bangkok'),
            ],
            'db' => [
                'host'    => $get('DB_HOST', '127.0.0.1'),
                'port'    => (int) $get('DB_PORT', '5432'),
                'name'    => $get('DB_NAME', 'university_hub'),
                'user'    => $get('DB_USER', 'postgres'),
                'password' => $get('DB_PASSWORD', ''),
                'sslmode' => $get('DB_SSLMODE', 'prefer'),
            ],
            'session' => [
                'name'     => $get('SESSION_NAME', 'university_hub_session'),
                'lifetime' => (int) $get('SESSION_LIFETIME', '2592000'),
                'secure'   => filter_var($get('SESSION_SECURE', 'false'), FILTER_VALIDATE_BOOLEAN),
                // "Stay signed in": how long the remember cookie can sign the
                // browser back in without typing email + password again.
                'remember_lifetime' => (int) $get('REMEMBER_LIFETIME', '31536000'),
            ],
            'cors' => [
                'origins' => $origins,
            ],
            'uploads' => [
                'dir'    => $root . '/' . trim($get('UPLOAD_DIR', 'uploads'), '/\\'),
                'max_mb' => max(1, (int) $get('MAX_UPLOAD_MB', '10')),
            ],
            'seed' => [
                'name'     => $get('SEED_USER_NAME', 'Alex Rayu'),
                'email'    => $get('SEED_USER_EMAIL', 'student@universityhub.local'),
                'password' => $get('SEED_USER_PASSWORD', 'UniversityHub2026!'),
            ],
        ];
    }

    if ($key === null) {
        return $config;
    }

    $value = $config;
    foreach (explode('.', $key) as $part) {
        if (!is_array($value) || !array_key_exists($part, $value)) {
            return $default;
        }
        $value = $value[$part];
    }
    return $value;
}
