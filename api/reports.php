<?php
// Community accident reports.
//   GET  api/reports.php  -> {"reports":[...]} active, unexpired reports
//   POST api/reports.php  (JSON body) -> 201 {"report":{...}}
declare(strict_types=1);
require __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const TYPES   = ['crash', 'breakdown', 'obstruction', 'hazard'];
const IMPACTS = ['blocked', 'lane', 'clear'];
// Rough bounding box of Western Australia.
const WA = ['latMin' => -35.5, 'latMax' => -13.5, 'lngMin' => 112.5, 'lngMax' => 129.1];

function toJson(array $r): array
{
    return [
        'id'          => (int)$r['id'],
        'type'        => $r['type'],
        'impact'      => $r['impact'],
        'road'        => $r['road'],
        'description' => $r['description'],
        'lat'         => (float)$r['lat'],
        'lng'         => (float)$r['lng'],
        'created_at'  => str_replace(' ', 'T', $r['created_at']) . 'Z',
        'expires_at'  => str_replace(' ', 'T', $r['expires_at']) . 'Z',
    ];
}

function clean(mixed $v, int $max): string
{
    $s = is_string($v) ? trim(preg_replace('/\s+/u', ' ', $v) ?? '') : '';
    return mb_substr($s, 0, $max);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $rows = db()->query(
        "SELECT id, type, impact, road, description, lat, lng, created_at, expires_at
           FROM community_reports
          WHERE status = 'active' AND expires_at > UTC_TIMESTAMP()
          ORDER BY created_at DESC LIMIT 200"
    )->fetchAll();
    respond(200, ['reports' => array_map('toJson', $rows)]);
}

if ($method !== 'POST') {
    header('Allow: GET, POST');
    respond(405, ['error' => 'Method not allowed.']);
}

// Block cross-site submissions: browsers only send a JSON content type cross-origin after a
// CORS preflight, which this endpoint never approves; the Origin check covers the rest.
if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) {
    respond(415, ['error' => 'Send the report as JSON.']);
}
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && parse_url($origin, PHP_URL_HOST) . (parse_url($origin, PHP_URL_PORT) ? ':' . parse_url($origin, PHP_URL_PORT) : '') !== ($_SERVER['HTTP_HOST'] ?? '')) {
    respond(403, ['error' => 'Reports must be sent from this site.']);
}

$raw = file_get_contents('php://input', false, null, 0, 8192);
$in = json_decode($raw ?: '', true);
if (!is_array($in)) respond(400, ['error' => 'Invalid request.']);

// Honeypot: a hidden field real users never fill in.
if (!empty($in['website'])) respond(201, ['report' => null]);

$type   = $in['type'] ?? '';
$impact = $in['impact'] ?? '';
$road   = clean($in['road'] ?? '', 120);
$desc   = clean($in['description'] ?? '', 500);
$lat    = filter_var($in['lat'] ?? null, FILTER_VALIDATE_FLOAT);
$lng    = filter_var($in['lng'] ?? null, FILTER_VALIDATE_FLOAT);

$errors = [];
if (!in_array($type, TYPES, true))     $errors[] = 'Choose what happened.';
if (!in_array($impact, IMPACTS, true)) $errors[] = 'Say whether the road is blocked.';
if (mb_strlen($road) < 2)              $errors[] = 'Enter the road name.';
if (mb_strlen($desc) < 5)              $errors[] = 'Add a short description (at least 5 characters).';
if ($lat === false || $lng === false || $lat < WA['latMin'] || $lat > WA['latMax'] || $lng < WA['lngMin'] || $lng > WA['lngMax']) {
    $errors[] = 'Place the pin on the map inside Western Australia.';
}
if ($errors) respond(422, ['error' => implode(' ', $errors)]);

$c = config();
$ipHash = hash('sha256', $c['IP_SALT'] . '|' . ($_SERVER['REMOTE_ADDR'] ?? ''));
$pdo = db();

$recent = $pdo->prepare('SELECT COUNT(*) FROM community_reports WHERE ip_hash = ? AND created_at > UTC_TIMESTAMP() - INTERVAL ? MINUTE');
$recent->execute([$ipHash, (int)$c['RATE_MINUTES']]);
if ((int)$recent->fetchColumn() >= (int)$c['RATE_LIMIT']) {
    respond(429, ['error' => "You've sent several reports recently. Please wait a few minutes and try again."]);
}

$insert = $pdo->prepare(
    'INSERT INTO community_reports (type, impact, road, description, lat, lng, ip_hash, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP() + INTERVAL ? HOUR)'
);
$insert->execute([$type, $impact, $road, $desc, round($lat, 6), round($lng, 6), $ipHash, (int)$c['REPORT_HOURS']]);

$row = $pdo->prepare('SELECT id, type, impact, road, description, lat, lng, created_at, expires_at FROM community_reports WHERE id = ?');
$row->execute([(int)$pdo->lastInsertId()]);
respond(201, ['report' => toJson($row->fetch())]);
