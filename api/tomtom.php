<?php
// Server-side proxy for TomTom, so the API key never reaches the browser.
//   ?a=map&z=&x=&y=&s=        base map tile, s = night | main | sat | labels (add hd=1 for 512 px high-DPI)
//   ?a=tile&z=&x=&y=&s=       live traffic-flow tile, s = dark | light
//   ?a=tiles&t=s/z/x/y,...    up to 32 of either kind at once, as base64 in JSON (what the map uses)
//   ?a=flow&lat=&lon=&zoom=   live speed for the road nearest a point
//   ?a=geocode&q=             first matching place in WA
//   ?a=suggest&q=             up to 6 matching places while typing (search box suggestions)
//   ?a=route&from=lat,lon&to=lat,lon   traffic-aware route + up to 2 alternatives
//   ?a=incidents              current TomTom incidents in Perth metro
// Responses are cached briefly on disk to save the free daily quota.
declare(strict_types=1);
require_once __DIR__ . '/tomtom_lib.php';   // config(), respond(), coord(), tt_fetch()

header('X-Content-Type-Options: nosniff');
$action = $_GET['a'] ?? '';
$isTile = $action === 'tile' || $action === 'map';   // image responses: errors are bare status codes
if (!$isTile) header('Content-Type: application/json; charset=utf-8');

if (tt_key() === '') {
    if ($isTile) { http_response_code(503); exit; }
    respond(503, ['error' => 'Add your TomTom API key to api/config.php to use live traffic.']);
}

/** Fail with a message the page can show, without leaking the key or upstream URL. */
function upstreamError(int $status): void
{
    global $isTile;
    if ($isTile) { http_response_code($status === 429 ? 429 : 502); exit; }
    if ($status === 401 || $status === 403) respond(502, ['error' => 'TomTom rejected the API key. Check TOMTOM_KEY in api/config.php.']);
    if ($status === 429) respond(429, ['error' => 'TomTom free daily limit reached. Try again later.']);
    respond(502, ['error' => 'TomTom is not responding right now.']);
}

/** GET a TomTom path (cached briefly on disk). Returns the body, or ends the request with an error. */
function tomtom(string $path, array $query, int $cacheSeconds): string
{
    [$status, $body] = tt_fetch($path, $query, $cacheSeconds);
    if ($status !== 200) upstreamError($status);
    return $body;
}

function json(string $body): array
{
    $d = json_decode($body, true);
    if (!is_array($d)) respond(502, ['error' => 'TomTom sent an unexpected response.']);
    return $d;
}

/**
 * TomTom path, query and cache time for one tile, or null if invalid.
 * $style: map night | main | sat | labels, traffic dark | light. $hd: TomTom's 512 px tiles cover the
 * same area at double resolution, for high-DPI screens (satellite only comes at 256 px).
 */
function tile_request(string $style, int $z, int $x, int $y, bool $hd): ?array
{
    $max = (1 << $z) - 1;
    if ($z < 0 || $z > 22 || $x < 0 || $x > $max || $y < 0 || $y > $max) return null;
    // Street maps come from TomTom Orbis, the current map data (newer roads and suburbs than the classic map/1 tiles).
    $orbis = ['night' => 'street-dark', 'main' => 'street-light'];
    $maps = ['sat' => 'sat/main', 'labels' => 'labels/main'];
    $flow = ['light' => 'relative0', 'dark' => 'relative0-dark'];
    $size = ['tileSize' => $hd && $style !== 'sat' ? 512 : 256];
    if (isset($orbis[$style])) return ["maps/orbis/map-display/tile/$z/$x/$y.png", $size + ['apiVersion' => 1, 'style' => $orbis[$style]], 86400];
    if (isset($maps[$style])) return ["map/1/tile/{$maps[$style]}/$z/$x/$y." . ($style === 'sat' ? 'jpg' : 'png'), $size, 86400];
    if (isset($flow[$style])) return ["traffic/map/4/tile/flow/{$flow[$style]}/$z/$x/$y.png", $size, 120];
    return null;
}

switch ($action) {
case 'tile':   // one live traffic flow tile
case 'map':    // one base map tile
    $int = fn($k) => filter_var($_GET[$k] ?? null, FILTER_VALIDATE_INT);
    $style = (string)($_GET['s'] ?? '');
    if ($action === 'map' && !in_array($style, ['night', 'main', 'sat', 'labels'], true)) $style = 'night';
    if ($action === 'tile') $style = $style === 'light' ? 'light' : 'dark';
    [$z, $x, $y] = [$int('z'), $int('x'), $int('y')];
    $req = $z === false || $x === false || $y === false ? null : tile_request($style, $z, $x, $y, ($_GET['hd'] ?? '') === '1');
    if (!$req) { http_response_code(400); exit; }
    $png = tomtom(...$req);
    header('Content-Type: image/' . ($style === 'sat' ? 'jpeg' : 'png'));
    header("Cache-Control: public, max-age={$req[2]}");
    echo $png;
    exit;

case 'tiles':   // up to 32 tiles in one request, fetched from TomTom in parallel: ?t=style/z/x/y,style/z/x/y&hd=1
    header('Content-Type: application/json; charset=utf-8');
    $hd = ($_GET['hd'] ?? '') === '1';
    $keys = array_slice(explode(',', (string)($_GET['t'] ?? '')), 0, 32);
    $reqs = [];
    foreach ($keys as $i => $k) {
        if (preg_match('#^([a-z]{3,6})/(\d{1,2})/(\d{1,7})/(\d{1,7})$#', $k, $m)
            && ($r = tile_request($m[1], (int)$m[2], (int)$m[3], (int)$m[4], $hd))) $reqs[$i] = $r;
    }
    $got = $reqs ? tt_fetch_many($reqs) : [];
    $tiles = $status = [];
    foreach ($keys as $i => $k) {
        [$code, $body] = $got[$i] ?? [400, ''];
        $tiles[] = $code === 200 ? base64_encode($body) : null;
        $status[] = $code;
    }
    header('Cache-Control: no-store');
    echo json_encode(['tiles' => $tiles, 'status' => $status]);
    exit;

case 'flow':
    $p = coord(($_GET['lat'] ?? '') . ',' . ($_GET['lon'] ?? ''));
    if (!$p) respond(422, ['error' => 'Choose a point in Western Australia.']);
    $zoom = max(6, min(22, (int)($_GET['zoom'] ?? 12)));
    $d = json(tomtom("traffic/services/4/flowSegmentData/relative0/$zoom/json", ['point' => "$p[0],$p[1]", 'unit' => 'KMPH'], 60));
    $f = $d['flowSegmentData'] ?? null;
    if (!$f) respond(404, ['error' => 'No live traffic data for this spot. Try clicking closer to a main road.']);
    respond(200, [
        'currentSpeed'  => $f['currentSpeed'] ?? null,
        'freeFlowSpeed' => $f['freeFlowSpeed'] ?? null,
        'currentTravelTime'  => $f['currentTravelTime'] ?? null,
        'freeFlowTravelTime' => $f['freeFlowTravelTime'] ?? null,
        'confidence'    => $f['confidence'] ?? null,
        'roadClosure'   => (bool)($f['roadClosure'] ?? false),
        'coordinates'   => array_map(fn($c) => [$c['latitude'], $c['longitude']], $f['coordinates']['coordinate'] ?? []),
    ]);

case 'geocode':
    $q = trim(preg_replace('/\s+/u', ' ', (string)($_GET['q'] ?? '')) ?? '');
    if (mb_strlen($q) < 2 || mb_strlen($q) > 120) respond(422, ['error' => 'Enter a place or address.']);
    $d = json(tomtom('search/2/search/' . rawurlencode($q) . '.json', [
        'countrySet' => 'AU', 'lat' => -31.95, 'lon' => 115.86, 'limit' => 1,
        'topLeft' => WA['latMax'] . ',' . WA['lngMin'], 'btmRight' => WA['latMin'] . ',' . WA['lngMax'],
    ], 86400));
    $r = $d['results'][0] ?? null;
    if (!$r || !inWA((float)$r['position']['lat'], (float)$r['position']['lon'])) {
        respond(404, ['error' => "Couldn't find \"$q\" in WA."]);
    }
    respond(200, [
        'name' => implode(', ', array_filter([$r['poi']['name'] ?? '', $r['address']['freeformAddress'] ?? ''])),
        'lat'  => (float)$r['position']['lat'],
        'lon'  => (float)$r['position']['lon'],
    ]);

case 'suggest':   // up to 6 places while typing (TomTom type-ahead), biased to Perth, WA only
    $q = trim(preg_replace('/\s+/u', ' ', (string)($_GET['q'] ?? '')) ?? '');
    if (mb_strlen($q) < 2 || mb_strlen($q) > 120) respond(200, ['places' => []]);
    $d = json(tomtom('search/2/search/' . rawurlencode($q) . '.json', [
        'typeahead' => 'true', 'countrySet' => 'AU', 'language' => 'en-AU', 'lat' => -31.95, 'lon' => 115.86, 'limit' => 10,
        'topLeft' => WA['latMax'] . ',' . WA['lngMin'], 'btmRight' => WA['latMin'] . ',' . WA['lngMax'],
    ], 86400));
    $places = $seen = [];
    foreach ($d['results'] ?? [] as $r) {
        [$lat, $lon] = [(float)($r['position']['lat'] ?? 0), (float)($r['position']['lon'] ?? 0)];
        if (!inWA($lat, $lon)) continue;
        $addr = (string)($r['address']['freeformAddress'] ?? '');
        $poi  = (string)($r['poi']['name'] ?? '');
        // Title like a maps app: the place name, or the first part of the address; the rest goes underneath.
        if ($poi !== '') { $title = $poi; $sub = $addr; }
        else { $parts = explode(', ', $addr, 2); $title = $parts[0]; $sub = $parts[1] ?? ''; }
        $key = mb_strtolower("$title|$sub");
        if ($title === '' || isset($seen[$key])) continue;
        $seen[$key] = true;
        $vp = $r['viewport'] ?? null;
        $places[] = [
            'title' => $title, 'sub' => $sub, 'type' => (string)($r['type'] ?? ''),
            'cat'   => (string)($r['poi']['categories'][0] ?? ''),
            'lat'   => $lat, 'lon' => $lon,
            // [west, south, east, north] for suburbs and streets, so the map can fit the whole area
            'box'   => $vp && in_array($r['type'] ?? '', ['Geography', 'Street'], true)
                ? [(float)$vp['topLeftPoint']['lon'], (float)$vp['btmRightPoint']['lat'], (float)$vp['btmRightPoint']['lon'], (float)$vp['topLeftPoint']['lat']]
                : null,
        ];
        if (count($places) === 6) break;
    }
    respond(200, ['places' => $places]);

case 'route':
    $from = coord((string)($_GET['from'] ?? ''));
    $to = coord((string)($_GET['to'] ?? ''));
    if (!$from || !$to) respond(422, ['error' => 'Both places must be in Western Australia.']);
    $d = json(tomtom("routing/1/calculateRoute/$from[0],$from[1]:$to[0],$to[1]/json", [
        'traffic' => 'true', 'maxAlternatives' => 2, 'computeTravelTimeFor' => 'all',
        'sectionType' => 'traffic', 'routeType' => 'fastest', 'travelMode' => 'car',
    ], 60));
    $routes = [];
    foreach ($d['routes'] ?? [] as $r) {
        $points = [];
        foreach ($r['legs'] ?? [] as $leg) {
            foreach ($leg['points'] ?? [] as $pt) $points[] = [round($pt['latitude'], 5), round($pt['longitude'], 5)];
        }
        $traffic = [];
        foreach ($r['sections'] ?? [] as $s) {
            if (($s['sectionType'] ?? '') !== 'TRAFFIC') continue;
            $traffic[] = [
                'from' => $s['startPointIndex'], 'to' => $s['endPointIndex'],
                'delay' => $s['delayInSeconds'] ?? 0, 'magnitude' => $s['magnitudeOfDelay'] ?? 0,
                'category' => $s['simpleCategory'] ?? '', 'speed' => $s['effectiveSpeedInKmh'] ?? null,
            ];
        }
        $sum = $r['summary'] ?? [];
        $routes[] = [
            'length'    => $sum['lengthInMeters'] ?? 0,
            'time'      => $sum['travelTimeInSeconds'] ?? 0,
            'delay'     => $sum['trafficDelayInSeconds'] ?? 0,
            'noTraffic' => $sum['noTrafficTravelTimeInSeconds'] ?? null,
            'points'    => $points,
            'traffic'   => $traffic,
        ];
    }
    if (!$routes) respond(404, ['error' => 'No route found between those places.']);
    respond(200, ['routes' => $routes]);

case 'incidents':
    // TomTom limits one request to 10,000 km², so this covers Perth metro (about 52 x 94 km).
    $fields = '{incidents{type,geometry{type,coordinates},properties{id,iconCategory,magnitudeOfDelay,'
            . 'events{description},startTime,endTime,from,to,length,delay,roadNumbers}}}';
    $d = json(tomtom('traffic/services/5/incidentDetails', [
        'bbox' => '115.60,-32.45,116.15,-31.60', 'fields' => $fields,
        'language' => 'en-GB', 'timeValidityFilter' => 'present',
    ], 60));
    $out = [];
    foreach ($d['incidents'] ?? [] as $i) {
        $p = $i['properties'] ?? [];
        $g = $i['geometry'] ?? null;
        if (!$g || !in_array($g['type'] ?? '', ['Point', 'LineString'], true)) continue;
        $out[] = [
            'id'          => (string)($p['id'] ?? ''),
            'category'    => (int)($p['iconCategory'] ?? 0),
            'magnitude'   => (int)($p['magnitudeOfDelay'] ?? 0),
            'delay'       => isset($p['delay']) ? (int)$p['delay'] : null,     // seconds
            'length'      => isset($p['length']) ? (int)round($p['length']) : null, // metres
            'from'        => (string)($p['from'] ?? ''),
            'to'          => (string)($p['to'] ?? ''),
            'road'        => (string)($p['roadNumbers'][0] ?? ''),
            'description' => implode(', ', array_unique(array_filter(array_column($p['events'] ?? [], 'description')))),
            'start'       => $p['startTime'] ?? null,
            'end'         => $p['endTime'] ?? null,
            'geometry'    => ['type' => $g['type'], 'coordinates' => $g['coordinates']],
        ];
    }
    respond(200, ['incidents' => $out]);

default:
    respond(400, ['error' => 'Unknown action.']);
}
