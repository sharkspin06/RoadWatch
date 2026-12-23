<?php
declare(strict_types=1);

function config(): array
{
    static $config = null;
    return $config ??= require __DIR__ . '/config.php';
}

function respond(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** The database connection, or null if it is not available (the reason goes to the PHP error log). */
function db_try(): ?PDO
{
    static $pdo = null, $failed = false;
    if ($pdo || $failed) return $pdo;
    $c = config();
    try {
        $pdo = new PDO(
            "mysql:host={$c['DB_HOST']};port={$c['DB_PORT']};dbname={$c['DB_NAME']};charset=utf8mb4",
            $c['DB_USER'],
            $c['DB_PASS'],
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false,
             PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_TIMEOUT => 3]
        );
    } catch (PDOException $e) {
        $failed = true;
        error_log('Roadwatch DB connection failed: ' . $e->getMessage());
    }
    return $pdo;
}

/** The database connection, or a 503 JSON response if it is not available. */
function db(): PDO
{
    return db_try() ?? respond(503, ['error' => 'Community reports are unavailable right now.']);
}
