<?php
// Roadwatch API settings. Copy this file to api/config.php and fill in your own values.
// api/config.php is private: it is git-ignored and api/.htaccess blocks it from the web.
// Each value can also be set with an environment variable of the same name.
return [
    'DB_HOST'      => getenv('DB_HOST') ?: '127.0.0.1',
    'DB_PORT'      => getenv('DB_PORT') ?: '3306',
    'DB_NAME'      => getenv('DB_NAME') ?: 'roadwatch',
    'DB_USER'      => getenv('DB_USER') ?: 'roadwatch',
    'DB_PASS'      => getenv('DB_PASS') ?: 'change-me-db-password',
    // Random secret used to hash IP addresses for rate limiting. Use a long random string, e.g. php -r "echo bin2hex(random_bytes(24));"
    'IP_SALT'      => getenv('IP_SALT') ?: 'change-me-long-random-string',
    // TomTom API key (developer.tomtom.com). Stays on the server: the browser only talks to api/tomtom.php.
    'TOMTOM_KEY'   => getenv('TOMTOM_KEY') ?: '', // paste your key here; empty = TomTom features off
    'SAMPLE_MINUTES' => 15, // how often congestion is measured (12 TomTom requests each time)
    'REPORT_HOURS' => 4,   // how long a community report stays on the map
    'RATE_LIMIT'   => 3,   // max reports per IP ...
    'RATE_MINUTES' => 15,  // ... within this many minutes
];
