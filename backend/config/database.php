<?php
declare(strict_types=1);

/**
 * Shared PDO connection to PostgreSQL.
 * Every query in the application uses prepared statements through this handle.
 */

function db(): PDO
{
    static $pdo = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host    = (string) config('db.host');
    $port    = (string) config('db.port');
    $name    = (string) config('db.name');
    $user    = (string) config('db.user');
    $pass    = (string) config('db.password');
    $sslmode = (string) config('db.sslmode');

    $dsn = "pgsql:host={$host};port={$port};dbname={$name};sslmode={$sslmode}";

    try {
        $pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
        // All timestamps are stored and compared in UTC.
        $pdo->exec("SET TIME ZONE 'UTC'");
    } catch (PDOException $e) {
        throw new RuntimeException('Database connection failed. Check backend/.env and that PostgreSQL is running.');
    }

    return $pdo;
}