<?php
declare(strict_types=1);

/**
 * Authentication & profile endpoints.
 *
 *   GET  /api/auth/me          who is signed in (also returns the CSRF token)
 *   POST /api/auth/login       start a session
 *   POST /api/auth/logout      end the session
 *   POST /api/auth/register    create the single student account (first run only)
 *   PUT  /api/auth/profile     update profile details
 *   PUT  /api/auth/password    change password
 */

function user_public(array $user): array
{
    return [
        'id'         => (int) $user['id'],
        'name'       => $user['name'],
        'email'      => $user['email'],
        'university' => $user['university'],
        'major'      => $user['major'],
        'student_id' => $user['student_id'],
        'year_level' => $user['year_level'] !== null ? (int) $user['year_level'] : null,
        'phone'      => $user['phone'],
        'location'   => $user['location'],
        'bio'        => $user['bio'],
        'created_at' => $user['created_at'],
        'updated_at' => $user['updated_at'],
    ];
}

$router->get('/api/auth/me', function (): void {
    $userId = current_user_id();
    if ($userId === null) {
        json_response([
            'authenticated' => false,
            'user'          => null,
            'csrfToken'     => null,
            'registrationOpen' => (int) fetch_one('SELECT COUNT(*)::int AS c FROM users')['c'] === 0,
        ]);
    }
    $user = fetch_one('SELECT * FROM users WHERE id = :id', ['id' => $userId]);
    if ($user === null) {
        json_response(['authenticated' => false, 'user' => null, 'csrfToken' => null, 'registrationOpen' => false]);
    }
    json_response([
        'authenticated' => true,
        'user'          => user_public($user),
        'csrfToken'     => csrf_token(),
    ]);
});

$router->post('/api/auth/login', function (): void {
    $input = new Input(json_input());
    $input->email('email')->string('password', 200, true, 1);
    $data = validate_input_or_fail($input, 'Please enter your email and password.');

    // Simple brute-force protection: after 5 failed tries wait 60 seconds.
    $attempts = (int) ($_SESSION['login_attempts'] ?? 0);
    $lockedUntil = (int) ($_SESSION['login_locked_until'] ?? 0);
    if ($lockedUntil > time()) {
        fail('Too many failed attempts. Please try again in ' . ($lockedUntil - time()) . ' seconds.', 429);
    }

    $user = fetch_one('SELECT * FROM users WHERE LOWER(email) = :email', ['email' => $data['email']]);
    if ($user === null || !password_verify($data['password'], $user['password_hash'])) {
        $_SESSION['login_attempts'] = $attempts + 1;
        if ($_SESSION['login_attempts'] >= 5) {
            $_SESSION['login_attempts'] = 0;
            $_SESSION['login_locked_until'] = time() + 60;
        }
        fail('Invalid email or password.', 401);
    }

    unset($_SESSION['login_attempts'], $_SESSION['login_locked_until']);
    $csrf = login_session((int) $user['id']);

    json_response([
        'user'      => user_public($user),
        'csrfToken' => $csrf,
    ]);
});

$router->post('/api/auth/logout', function (): void {
    logout_session();
    json_response(['message' => 'Signed out.']);
});

$router->post('/api/auth/register', function (): void {
    $count = (int) fetch_one('SELECT COUNT(*)::int AS c FROM users')['c'];
    if ($count > 0) {
        fail('Registration is closed. University Hub is a single-student application.', 403);
    }

    $input = new Input(json_input());
    $input->string('name', 120, true, 2)
        ->email('email')
        ->string('password', 200, true, 8);
    $data = validate_input_or_fail($input);

    $exists = fetch_one('SELECT 1 FROM users WHERE LOWER(email) = :email', ['email' => $data['email']]);
    if ($exists !== null) {
        fail('An account with this email already exists.', 409, ['email' => 'This email is already registered.']);
    }

    $stmt = run_sql(
        'INSERT INTO users (name, email, password_hash) VALUES (:name, :email, :hash) RETURNING id',
        [
            'name'  => $data['name'],
            'email' => $data['email'],
            'hash'  => password_hash($data['password'], PASSWORD_DEFAULT),
        ]
    );
    $userId = (int) $stmt->fetchColumn();
    $csrf = login_session($userId);
    $user = fetch_one('SELECT * FROM users WHERE id = :id', ['id' => $userId]);
    json_response(['user' => user_public($user), 'csrfToken' => $csrf], 201);
});

$router->put('/api/auth/profile', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $input->string('name', 120, true, 2)
        ->string('university', 160)
        ->string('major', 160)
        ->string('student_id', 60)
        ->int('year_level', 1, 6)
        ->string('phone', 40)
        ->string('location', 160)
        ->string('bio', 1000);
    $data = validate_input_or_fail($input);

    run_sql(
        'UPDATE users
            SET name = :name, university = :university, major = :major, student_id = :student_id,
                year_level = :year_level, phone = :phone, location = :location, bio = :bio,
                updated_at = NOW()
          WHERE id = :id',
        [
            'name'       => $data['name'],
            'university' => $data['university'],
            'major'      => $data['major'],
            'student_id' => $data['student_id'],
            'year_level' => $data['year_level'],
            'phone'      => $data['phone'],
            'location'   => $data['location'],
            'bio'        => $data['bio'],
            'id'         => $userId,
        ]
    );

    $user = fetch_one('SELECT * FROM users WHERE id = :id', ['id' => $userId]);
    json_response(user_public($user) + ['message' => 'Profile updated.']);
});

$router->put('/api/auth/password', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $input->string('current_password', 200, true, 1)
        ->string('new_password', 200, true, 8);
    $data = validate_input_or_fail($input);

    $user = fetch_one('SELECT * FROM users WHERE id = :id', ['id' => $userId]);
    if (!password_verify($data['current_password'], $user['password_hash'])) {
        fail('Your current password is incorrect.', 422, ['current_password' => 'Current password is incorrect.']);
    }

    run_sql(
        'UPDATE users SET password_hash = :hash, updated_at = NOW() WHERE id = :id',
        ['hash' => password_hash($data['new_password'], PASSWORD_DEFAULT), 'id' => $userId]
    );
    session_regenerate_id(true);
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

    json_response(['message' => 'Password updated.', 'csrfToken' => $_SESSION['csrf_token']]);
});