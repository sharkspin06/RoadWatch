<?php
// Shared TomTom helpers for api/tomtom.php and api/congestion.php. Never outputs anything itself.
declare(strict_types=1);
require_once __DIR__ . '/db.php';   // config(), respond(), db_try()

const WA = ['latMin' => -35.5, 'latMax' => -13.5, 'lngMin' => 112.5, 'lngMax' => 129.1];

function inWA(float $lat, float $lon): bool
{
    return $lat >= WA['latMin'] && $lat <= WA['latMax'] && $lon >= WA['lngMin'] && $lon <= WA['lngMax'];
}

/** "lat,lon" inside WA, or null. */
function coord(string $s): ?array
{
    if (!preg_match('/^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/', $s, $m)) return null;
    [$lat, $lon] = [(float)$m[1], (float)$m[2]];
    return inWA($lat, $lon) ? [round($lat, 6), round($lon, 6)] : null;
}

function tt_key(): string
{
    return (string)(config()['TOMTOM_KEY'] ?? '');
}

function tt_url(string $path, array $query): string
{
    return 'https://api.tomtom.com/' . $path . '?' . http_build_query($query);
}

function tt_cache_file(string $url): string
{
    return sys_get_temp_dir() . '/roadwatch-tt-' . sha1($url);
}

/**
 * Fetch several TomTom requests in parallel, with a small disk cache (the key is never part of the cache name).
 * $requests: list of [path, query, cacheSeconds]. Returns a list of [httpStatus, body] in the same order.
 */
function tt_fetch_many(array $requests): array
{
    $results = [];
    $multi = curl_multi_init();
    $handles = [];
    foreach ($requests as $i => [$path, $query, $ttl]) {
        $url = tt_url($path, $query);
        $cache = tt_cache_file($url);
        if ($ttl > 0 && is_file($cache) && filemtime($cache) > time() - $ttl) {
            $results[$i] = [200, (string)file_get_contents($cache)];
            continue;
        }
        $ch = curl_init($url . (str_contains($url, '?') ? '&' : '?') . 'key=' . rawurlencode(tt_key()));
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 12, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_ENCODING => '']);
        curl_multi_add_handle($multi, $ch);
        $handles[$i] = [$ch, $cache, $ttl];
    }
    do {
        $status = curl_multi_exec($multi, $running);
        if ($running) curl_multi_select($multi, 1.0);
    } while ($running && $status === CURLM_OK);
    foreach ($handles as $i => [$ch, $cache, $ttl]) {
        $body = curl_multi_getcontent($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        if ($code === 200 && $ttl > 0) @file_put_contents($cache, $body, LOCK_EX);
        if ($code === 0) error_log('Roadwatch TomTom request failed: ' . curl_error($ch));
        $results[$i] = [$code, (string)$body];
        curl_multi_remove_handle($multi, $ch);
        curl_close($ch);
    }
    curl_multi_close($multi);
    ksort($results);
    return $results;
}

function tt_fetch(string $path, array $query, int $cacheSeconds): array
{
    return tt_fetch_many([[$path, $query, $cacheSeconds]])[0];
}
