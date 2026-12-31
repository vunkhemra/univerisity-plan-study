<?php
declare(strict_types=1);

/**
 * PHP session storage backed by PostgreSQL.
 *
 * The default file handler keeps sessions under /tmp inside the container.
 * A PaaS (Render spins idle instances down, every deploy replaces the
 * container) wipes that filesystem, so the browser cookie pointed at a
 * session that no longer existed and the user was signed out each time.
 * Keeping the rows in the database lets "log in once" survive restarts.
 */

final class PgSessionHandler implements SessionHandlerInterface, SessionUpdateTimestampHandlerInterface
{
    public function __construct(private int $lifetime)
    {
    }

    public function open(string $path, string $name): bool
    {
        return true;
    }

    public function close(): bool
    {
        return true;
    }

    public function read(string $id): string|false
    {
        $stmt = $this->run(
            'SELECT data FROM sessions WHERE id = :id AND last_activity >= :cutoff',
            ['id' => $id, 'cutoff' => $this->cutoff($this->lifetime)]
        );
        $data = $stmt->fetchColumn();
        return $data === false ? '' : (string) $data;
    }

    public function write(string $id, string $data): bool
    {
        $this->run(
            'INSERT INTO sessions (id, data, last_activity) VALUES (:id, :data, NOW())
             ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, last_activity = NOW()',
            ['id' => $id, 'data' => $data]
        );
        return true;
    }

    public function destroy(string $id): bool
    {
        $this->run('DELETE FROM sessions WHERE id = :id', ['id' => $id]);
        return true;
    }

    public function gc(int $max_lifetime): int|false
    {
        $stmt = $this->run(
            'DELETE FROM sessions WHERE last_activity < :cutoff',
            ['cutoff' => $this->cutoff($max_lifetime > 0 ? $max_lifetime : $this->lifetime)]
        );
        return $stmt->rowCount();
    }

    /** Strict mode: only accept session ids that exist in storage. */
    public function validateId(string $id): bool
    {
        $stmt = $this->run(
            'SELECT 1 FROM sessions WHERE id = :id AND last_activity >= :cutoff',
            ['id' => $id, 'cutoff' => $this->cutoff($this->lifetime)]
        );
        return $stmt->fetchColumn() !== false;
    }

    public function updateTimestamp(string $id, string $data): bool
    {
        return $this->write($id, $data);
    }

    private function cutoff(int $lifetime): string
    {
        // db() pins the connection to UTC, so gmdate() matches NOW().
        return gmdate('Y-m-d H:i:s', time() - $lifetime);
    }

    /**
     * Databases created before this handler existed have no sessions table.
     * Create it on first use instead of failing every request.
     */
    private function run(string $sql, array $params = []): PDOStatement
    {
        try {
            $stmt = db()->prepare($sql);
            $stmt->execute($params);
            return $stmt;
        } catch (PDOException $e) {
            if ((string) $e->getCode() !== '42P01') {
                throw $e;
            }
            db()->exec(
                'CREATE TABLE IF NOT EXISTS sessions (
                    id            TEXT PRIMARY KEY,
                    data          TEXT NOT NULL,
                    last_activity TIMESTAMPTZ NOT NULL DEFAULT NOW()
                );
                CREATE INDEX IF NOT EXISTS idx_sessions_last_activity ON sessions (last_activity)'
            );
            $stmt = db()->prepare($sql);
            $stmt->execute($params);
            return $stmt;
        }
    }
}
