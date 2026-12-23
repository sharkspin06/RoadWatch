<?php
// Perth network congestion, measured from TomTom live speeds on 12 major roads.
//
// Congestion level = extra travel time compared with free-flowing traffic, summed over all 12 stretches:
//   (total current travel time / total free-flow travel time - 1) x 100.  0% = free flowing.
// This is the same definition TomTom uses for its Traffic Index.
//
//   GET api/congestion.php   -> latest reading (taking a new one if the last is older than SAMPLE_MINUTES),
//                               today's peak and the last 24 hours of history (history needs MySQL).
//   php api/congestion.php sample   -> take a reading now (for Windows Task Scheduler, keeps history complete).
declare(strict_types=1);
require_once __DIR__ . '/tomtom_lib.php';

// Points on each road, taken from TomTom routes so they sit on the carriageway (checked: FRC0-2 roads).
const ROADS = [
    ['Mitchell Fwy', -31.87062, 115.80080], ['Kwinana Fwy', -32.10687, 115.85135],
    ['Graham Farmer Fwy', -31.94756, 115.88118], ['Tonkin Hwy', -31.95964, 115.95354],
    ['Roe Hwy', -31.96374, 116.00928], ['Reid Hwy', -31.86627, 115.90634],
    ['Leach Hwy', -32.04233, 115.87246], ['Great Eastern Hwy', -31.92797, 115.94828],
    ['Stirling Hwy', -31.99746, 115.76329], ['Canning Hwy', -32.03213, 115.80980],
    ['Wanneroo Rd', -31.81127, 115.82023], ['Albany Hwy', -32.00193, 115.91920],
];

$cli = PHP_SAPI === 'cli';
if (!$cli) {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
}
if (tt_key() === '') respond(503, ['error' => 'Add your TomTom API key to api/config.php to measure congestion.']);

$interval = max(5, (int)(config()['SAMPLE_MINUTES'] ?? 15)) * 60;
// Kept in the project (not the user's temp folder) so the web server and the scheduled task share it.
$dataDir = dirname(__DIR__) . '/data';
if (!is_dir($dataDir)) @mkdir($dataDir, 0775, true);
$latestFile = $dataDir . '/congestion.json';

function readLatest(string $file): ?array
{
    $d = is_file($file) ? json_decode((string)file_get_contents($file), true) : null;
    return is_array($d) ? $d : null;
}

/** Query all roads in parallel and work out the congestion level. Null if too few roads answered. */
function takeSample(): ?array
{
    $requests = array_map(fn($r) => ["traffic/services/4/flowSegmentData/absolute/10/json",
        ['point' => "$r[1],$r[2]", 'unit' => 'KMPH'], 0], ROADS);
    $roads = [];
    $cur = $free = 0;
    foreach (tt_fetch_many($requests) as $i => [$status, $body]) {
        $f = $status === 200 ? (json_decode($body, true)['flowSegmentData'] ?? null) : null;
        if (!$f || !empty($f['roadClosure']) || empty($f['freeFlowTravelTime'])) continue;
        $cur += $f['currentTravelTime'];
        $free += $f['freeFlowTravelTime'];
        $roads[] = [
            'name'  => ROADS[$i][0],
            'speed' => $f['currentSpeed'], 'normal' => $f['freeFlowSpeed'],
            'level' => round(max(0, $f['currentTravelTime'] / $f['freeFlowTravelTime'] - 1) * 100, 1),
        ];
    }
    if (count($roads) < 6) return null;   // not enough data for a fair network figure
    return ['at' => gmdate('Y-m-d\TH:i:s\Z'), 'level' => round(max(0, $cur / $free - 1) * 100, 1),
            'roads' => $roads, 'measured' => count($roads), 'total' => count(ROADS)];
}

function save(array $s, string $file): void
{
    @file_put_contents($file, json_encode($s), LOCK_EX);
    $pdo = db_try();
    if (!$pdo) return;
    try {
        $pdo->prepare('INSERT INTO congestion_samples (taken_at, level, roads_ok, detail) VALUES (?, ?, ?, ?)')
            ->execute([str_replace(['T', 'Z'], [' ', ''], $s['at']), $s['level'], $s['measured'], json_encode($s['roads'])]);
    } catch (Throwable $e) {
        error_log('Roadwatch congestion insert failed: ' . $e->getMessage());
    }
}

/** Take a reading if the latest is stale. A lock stops two visitors measuring at once. */
function refresh(string $file, int $interval, bool $force): ?array
{
    $latest = readLatest($file);
    $fresh = $latest && strtotime($latest['at']) > time() - $interval;
    if ($fresh && !$force) return $latest;
    $lock = fopen($file . '.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) return $latest;   // someone else is measuring
    try {
        $latest = readLatest($file);
        if (!$force && $latest && strtotime($latest['at']) > time() - $interval) return $latest;
        $s = takeSample();
        if ($s) { save($s, $file); return $s; }
        return $latest;
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

if ($cli) {
    $s = refresh($latestFile, $interval, ($argv[1] ?? '') === 'sample');
    echo $s ? "Congestion {$s['level']}% from {$s['measured']} roads at {$s['at']}\n" : "No reading (TomTom unavailable)\n";
    exit($s ? 0 : 1);
}

$latest = refresh($latestFile, $interval, false);
if (!$latest) respond(502, ['error' => 'Could not measure congestion right now.']);

// History and today's peak come from MySQL; without it the page still gets the live figure.
$history = null;
$peak = null;
$pdo = db_try();
if ($pdo) {
    try {
        $rows = $pdo->query("SELECT taken_at, level FROM congestion_samples
                              WHERE taken_at > UTC_TIMESTAMP() - INTERVAL 24 HOUR ORDER BY taken_at")->fetchAll();
        $history = array_map(fn($r) => ['at' => str_replace(' ', 'T', $r['taken_at']) . 'Z', 'level' => (float)$r['level']], $rows);
        // Midnight in Perth (UTC+8, no daylight saving), as UTC.
        $midnight = gmdate('Y-m-d H:i:s', (int)(floor((time() + 8 * 3600) / 86400) * 86400 - 8 * 3600));
        $p = $pdo->prepare('SELECT taken_at, level FROM congestion_samples WHERE taken_at >= ? ORDER BY level DESC, taken_at LIMIT 1');
        $p->execute([$midnight]);
        if ($r = $p->fetch()) $peak = ['at' => str_replace(' ', 'T', $r['taken_at']) . 'Z', 'level' => (float)$r['level']];
    } catch (Throwable $e) {
        error_log('Roadwatch congestion history failed: ' . $e->getMessage());
        $history = null;
    }
}

respond(200, ['latest' => $latest, 'peak' => $peak, 'history' => $history, 'interval' => $interval / 60]);
