<?php
declare(strict_types=1);

/**
 * Small helper functions shared by every API endpoint:
 * JSON responses, request input parsing and a tiny field validator.
 */

function iso_timestamps(mixed $value): mixed
{
    if (is_array($value)) {
        foreach ($value as $key => $item) {
            $value[$key] = iso_timestamps($item);
        }
        return $value;
    }
    // PostgreSQL returns TIMESTAMPTZ values as "YYYY-MM-DD HH:MM:SS+00".
    // Convert them to ISO-8601 UTC so JavaScript can parse them reliably.
    if (is_string($value) && preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?([+-]\d{2}(:?\d{2})?)?$/', $value)) {
        try {
            return (new DateTimeImmutable($value, new DateTimeZone('UTC')))
                ->setTimezone(new DateTimeZone('UTC'))
                ->format('Y-m-d\TH:i:s\Z');
        } catch (Exception) {
            return $value;
        }
    }
    return $value;
}

/**
 * Send a successful JSON response: { "success": true, "data": ... }
 */
function json_response(mixed $data, int $status = 200): never
{
    if (!headers_sent()) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: no-store');
    }
    echo json_encode(
        ['success' => true, 'data' => iso_timestamps($data)],
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );
    exit;
}

/**
 * Stop the request with an error JSON response:
 * { "success": false, "message": "...", "errors": { field: message } }
 */
function fail(string $message, int $status = 400, ?array $errors = null): never
{
    if (!headers_sent()) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: no-store');
    }
    $payload = ['success' => false, 'message' => $message];
    if ($errors !== null && $errors !== []) {
        $payload['errors'] = $errors;
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Decode a JSON request body into an associative array.
 */
function json_input(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function query_str(string $key, ?string $default = null): ?string
{
    if (!isset($_GET[$key])) {
        return $default;
    }
    $value = trim((string) $_GET[$key]);
    return $value === '' ? $default : $value;
}

function query_int(string $key): ?int
{
    if (!isset($_GET[$key]) || $_GET[$key] === '') {
        return null;
    }
    return filter_var($_GET[$key], FILTER_VALIDATE_INT) === false ? null : (int) $_GET[$key];
}

function now_utc(): string
{
    return gmdate('Y-m-d H:i:s');
}

/**
 * Validates request fields and keeps a clean, typed copy of them.
 *
 * Usage:
 *   $in = new Input(json_input());
 *   $in->string('title', 200, true)->enum('priority', ['low', 'medium', 'high'], false, 'medium');
 *   if ($in->fails()) fail('Please check the highlighted fields.', 422, $in->errors());
 *   $data = $in->validated();
 */
final class Input
{
    private array $errors = [];
    private array $clean = [];

    public function __construct(private array $data)
    {
    }

    public function addError(string $key, string $message): void
    {
        $this->errors[$key] = $message;
    }

    private function label(string $key): string
    {
        return ucfirst(str_replace('_', ' ', $key));
    }

    private function isBlank(mixed $value): bool
    {
        return $value === null || (is_string($value) && trim($value) === '');
    }

    /** Handles empty values for optional/required fields. Always returns null so callers can `return`. */
    private function blank(string $key, string $label, bool $required, mixed $default): ?self
    {
        if ($required) {
            $this->errors[$key] = "{$label} is required.";
        } else {
            $this->clean[$key] = $default;
        }
        return null;
    }

    public function string(string $key, int $max = 255, bool $required = false, int $min = 1): self
    {
        $value = $this->data[$key] ?? null;
        $label = $this->label($key);
        if ($this->isBlank($value)) {
            $this->blank($key, $label, $required, null);
            return $this;
        }
        if (!is_string($value) && !is_int($value) && !is_float($value)) {
            $this->errors[$key] = "{$label} must be text.";
            return $this;
        }
        $value = trim((string) $value);
        $length = mb_strlen($value);
        if ($length < $min) {
            $this->errors[$key] = "{$label} must be at least {$min} characters.";
            return $this;
        }
        if ($length > $max) {
            $this->errors[$key] = "{$label} must be at most {$max} characters.";
            return $this;
        }
        $this->clean[$key] = $value;
        return $this;
    }

    public function email(string $key, bool $required = true, int $max = 160): self
    {
        $value = $this->data[$key] ?? null;
        $label = $this->label($key);
        if ($this->isBlank($value)) {
            $this->blank($key, $label, $required, null);
            return $this;
        }
        $value = trim((string) $value);
        if (!filter_var($value, FILTER_VALIDATE_EMAIL) || mb_strlen($value) > $max) {
            $this->errors[$key] = 'Please enter a valid email address.';
            return $this;
        }
        $this->clean[$key] = strtolower($value);
        return $this;
    }

    public function int(string $key, ?int $min = null, ?int $max = null, bool $required = false, ?int $default = null): self
    {
        $value = $this->data[$key] ?? null;
        $label = $this->label($key);
        if ($this->isBlank($value)) {
            $this->blank($key, $label, $required, $default);
            return $this;
        }
        if (is_bool($value) || filter_var($value, FILTER_VALIDATE_INT) === false) {
            $this->errors[$key] = "{$label} must be a whole number.";
            return $this;
        }
        $int = (int) $value;
        if ($min !== null && $int < $min) {
            $this->errors[$key] = "{$label} must be at least {$min}.";
            return $this;
        }
        if ($max !== null && $int > $max) {
            $this->errors[$key] = "{$label} must be at most {$max}.";
            return $this;
        }
        $this->clean[$key] = $int;
        return $this;
    }

    public function number(string $key, ?float $min = null, ?float $max = null, bool $required = false, ?float $default = null): self
    {
        $value = $this->data[$key] ?? null;
        $label = $this->label($key);
        if ($this->isBlank($value)) {
            $this->blank($key, $label, $required, $default);
            return $this;
        }
        if (is_bool($value) || !is_numeric($value)) {
            $this->errors[$key] = "{$label} must be a number.";
            return $this;
        }
        $number = (float) $value;
        if ($min !== null && $number < $min) {
            $this->errors[$key] = "{$label} must be at least {$min}.";
            return $this;
        }
        if ($max !== null && $number > $max) {
            $this->errors[$key] = "{$label} must be at most {$max}.";
            return $this;
        }
        $this->clean[$key] = $number;
        return $this;
    }

    public function bool(string $key, bool $default = false): self
    {
        $value = $this->data[$key] ?? null;
        $label = $this->label($key);
        if ($value === null || $value === '') {
            $this->clean[$key] = $default;
            return $this;
        }
        if (is_bool($value)) {
            $this->clean[$key] = $value;
            return $this;
        }
        $parsed = filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
        if ($parsed === null) {
            $this->errors[$key] = "{$label} must be true or false.";
            return $this;
        }
        $this->clean[$key] = $parsed;
        return $this;
    }

    public function enum(string $key, array $allowed, bool $required = false, ?string $default = null): self
    {
        $value = $this->data[$key] ?? null;
        $label = $this->label($key);
        if ($this->isBlank($value)) {
            $this->blank($key, $label, $required, $default);
            return $this;
        }
        if (!is_string($value) || !in_array($value, $allowed, true)) {
            $this->errors[$key] = "{$label} must be one of: " . implode(', ', $allowed) . '.';
            return $this;
        }
        $this->clean[$key] = $value;
        return $this;
    }

    /** Accepts YYYY-MM-DD. */
    public function date(string $key, bool $required = false): self
    {
        $value = $this->data[$key] ?? null;
        $label = $this->label($key);
        if ($this->isBlank($value)) {
            $this->blank($key, $label, $required, null);
            return $this;
        }
        $value = trim((string) $value);
        $parsed = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        if (!$parsed || $parsed->format('Y-m-d') !== $value) {
            $this->errors[$key] = "{$label} must be a valid date (YYYY-MM-DD).";
            return $this;
        }
        $this->clean[$key] = $value;
        return $this;
    }

    /** Accepts any date-time string (ISO-8601 recommended) and stores it in UTC. */
    public function datetime(string $key, bool $required = false): self
    {
        $value = $this->data[$key] ?? null;
        $label = $this->label($key);
        if ($this->isBlank($value)) {
            $this->blank($key, $label, $required, null);
            return $this;
        }
        try {
            $parsed = new DateTimeImmutable((string) $value);
        } catch (Exception) {
            $this->errors[$key] = "{$label} must be a valid date and time.";
            return $this;
        }
        $this->clean[$key] = $parsed->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
        return $this;
    }

    /** Accepts HH:MM or HH:MM:SS, normalised to HH:MM:SS. */
    public function time(string $key, bool $required = false): self
    {
        $value = $this->data[$key] ?? null;
        $label = $this->label($key);
        if ($this->isBlank($value)) {
            $this->blank($key, $label, $required, null);
            return $this;
        }
        $value = trim((string) $value);
        if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/', $value)) {
            $this->errors[$key] = "{$label} must be a valid time (HH:MM).";
            return $this;
        }
        $this->clean[$key] = strlen($value) === 5 ? $value . ':00' : $value;
        return $this;
    }

    public function url(string $key, bool $required = false, int $max = 2048): self
    {
        $value = $this->data[$key] ?? null;
        $label = $this->label($key);
        if ($this->isBlank($value)) {
            $this->blank($key, $label, $required, null);
            return $this;
        }
        $value = trim((string) $value);
        $scheme = strtolower((string) parse_url($value, PHP_URL_SCHEME));
        if (strlen($value) > $max || filter_var($value, FILTER_VALIDATE_URL) === false || !in_array($scheme, ['http', 'https'], true)) {
            $this->errors[$key] = "{$label} must be a valid http(s) link.";
            return $this;
        }
        $this->clean[$key] = $value;
        return $this;
    }

    public function fails(): bool
    {
        return $this->errors !== [];
    }

    public function errors(): array
    {
        return $this->errors;
    }

    /** @return array<string, mixed> */
    public function validated(): array
    {
        return $this->clean;
    }
}