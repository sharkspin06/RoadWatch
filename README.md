# Roadwatch Perth

A live traffic dashboard for Perth and Western Australia: a 3D map with live traffic flow, road closures and incidents, community reports, congestion history, route planning and place search.

![Roadwatch dashboard, dark theme](docs/screenshots/dashboard-dark.webp)

| Light theme | 3D satellite view |
|---|---|
| ![Light theme](docs/screenshots/dashboard-light.webp) | ![3D buildings over Esri satellite imagery, Perth CBD](docs/screenshots/satellite-3d.webp) |
| **Search with suggestions** | **Route planner** |
| ![Search suggestions for places and live reports](docs/screenshots/search.webp) | ![Route options from Perth Airport to Fremantle with reports along each route](docs/screenshots/route.webp) |

<p align="center"><img src="docs/screenshots/mobile.webp" alt="Roadwatch on a phone" width="280"></p>

A PHP app. Put the folder in `C:\xampp\htdocs\traffic`, start Apache in the XAMPP Control Panel, and open http://localhost/traffic/. Without XAMPP, `php -S 127.0.0.1:8000` from this folder also works.

Files:
- `index.php`: the page. It reads `api/config.php` and passes the page only safe settings (whether TomTom is set up, how long reports last).
- `assets/app.js`: browser code. `assets/app.css`: the styles, **built by Tailwind CSS** from `assets/tailwind.css` (see Styling below); do not edit it by hand. `assets/vendor/`: MapLibre GL JS and Bootstrap Icons, bundled with their licences.
- `api/reports.php`: community reports (MySQL). `api/tomtom.php`: TomTom map, traffic, incidents, search and routing, with the key kept on the server (helpers in `api/tomtom_lib.php`). `api/congestion.php`: congestion readings.
- `api/config.php`: database and TomTom settings. `sql/setup.sql`: one-time database setup.

## Styling (Tailwind CSS)

The page is styled with Tailwind CSS v4 utility classes only. Static parts use them directly in `index.php` (classes used several times are PHP variables at the top). Elements `app.js` builds take theirs from the `UI` list at the top of `app.js` (and `CH` for the chart's SVG). State is shown with attributes rather than extra classes, styled with Tailwind variants: `aria-current` (selected report), `aria-pressed` (tabs, routes, map buttons), `aria-busy` (refresh), `data-state` (feed dot), `data-set` (report pin placed). Keep class names written out in full in both files, because Tailwind finds them by scanning the text. `assets/tailwind.css` holds only the theme (colours as CSS variables mapped to Tailwind colours such as `bg-card`, `text-ink2`, `bg-accent`, so one class works in light and dark; `dark:` follows the page's own switch) and overrides for elements MapLibre creates itself.

The site needs no build at runtime: `assets/app.css` is plain CSS. After changing classes or `assets/tailwind.css`, rebuild it (needs Node.js):

```
npm install        # once
npm run build      # rebuild assets/app.css (minified)
npm run watch      # or: rebuild on every save while editing
```

`node_modules`, `package.json` and `assets/tailwind.css` are blocked from the web by `.htaccess`.

## Layout and themes

Flat dashboard (solid panels, no gradients or shadows) with a **light/dark switch** (sun/moon button). The choice is saved in a cookie, so `index.php` renders the right theme straight away; with no saved choice it follows the device setting. The map has **Map / Satellite** views (TomTom; satellite has TomTom street names on top), a **3D** button, a compass, zoom and "show all reports" controls, and the live traffic switch.

The map is drawn with **MapLibre GL JS** (WebGL), so it works like a small Google Earth:
- Zoom right out and the map becomes a **globe**.
- **3D** tilts the view, raises the ground (terrain, 1.5× height so the Darling Scarp shows) and shows **building heights** from zoom 13 up. It is remembered between visits.
- Rotate and tilt yourself with right-drag or Ctrl+drag (two fingers on a phone). The compass button turns the map back to north.
- It needs a browser with WebGL (any current desktop or phone browser).

- **Statistics**: congestion level, live incidents (by source) and roads closed.
- **Recent alerts**: the newest TomTom and community reports with how long ago they started. Main Roads records have no per-report time, so they are not listed here.
- **Traffic flow**: today's peak and the current congestion, plus the three slowest of the 12 measured roads.
- **Traffic analytics**: congestion over the last 24 hours. Gaps in the line are periods with no readings.
- **Incident types**: share of current reports by type (fixed colour per type).

## Congestion level

`api/congestion.php` measures TomTom live speeds on 12 major roads (Mitchell, Kwinana, Graham Farmer, Tonkin, Roe, Reid, Leach, Great Eastern, Stirling, Canning, Wanneroo, Albany) every `SAMPLE_MINUTES` (15). Congestion level = extra travel time compared with free-flowing traffic across those stretches (TomTom's Traffic Index definition): 0% is free flowing, 50% means trips take 1.5 times as long. Each reading is 12 TomTom requests, so a day of readings uses about 1,150 of the free 2,500 daily requests.

Readings are taken when someone has the page open, and by the Windows scheduled task **Roadwatch congestion**, which runs `C:\xampp\php\php-win.exe "C:\xampp\htdocs\traffic\api\congestion.php" sample` every 15 minutes while you are signed in (no window appears). Manage it in Task Scheduler, or remove it with `Unregister-ScheduledTask -TaskName 'Roadwatch congestion'` in PowerShell. The latest reading is kept in `data/congestion.json` (blocked from the web), shared by the page and the task.

The latest reading works without MySQL; today's peak and the history chart need the `congestion_samples` table from `sql/setup.sql`.

## Community accident reports (PHP + MySQL)

Visitors can report accidents with **+ Report**. Reports are public, labelled as unverified community reports, drawn as hollow rings, and removed after 4 hours. This part needs a PHP server and MySQL, so open the app at http://localhost/traffic/ (Apache running in XAMPP), not as a file or through `python -m http.server`. Without the server, the official feeds still work and the Community tab shows as unavailable.

One-time setup:
1. Copy `api/config.example.php` to `api/config.php` and `sql/setup.example.sql` to `sql/setup.sql`. Both copies are git-ignored, so your secrets never get committed. In them, set:
   - the same database password in both files (`DB_PASS`, and the `IDENTIFIED ... BY '...'` line);
   - `IP_SALT` to a long random string, e.g. `php -r "echo bin2hex(random_bytes(24));"`;
   - optionally `TOMTOM_KEY` (see below).
2. Create the database, a limited `roadwatch` user (SELECT and INSERT only) and the tables:
   `"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p < sql\setup.sql`
3. The built `assets/app.css` is committed, so `npm install` and `npm run build` are needed only if you change the styling.
4. Start Apache in the XAMPP Control Panel and visit http://localhost/traffic/.

Protections: JSON-only POST with an Origin check (blocks cross-site submissions), server-side validation (types, lengths, pin inside WA), a hidden honeypot field, a limit of 3 reports per IP per 15 minutes, prepared statements, and text shown with `textContent` only. IP addresses are stored only as salted hashes, for rate limiting. `api/config.php`, `api/db.php` and `sql/` are blocked from the web by `.htaccess`. There is no moderation screen yet: to hide a report, set its `status` to `hidden` in MySQL.

## Live traffic and routes (TomTom)

With a free TomTom key in `api/config.php` (`TOMTOM_KEY`), the app adds:
- **Search box** (like a maps app): as you type, suggestions show matching places from TomTom search (suburbs, streets, landmarks, biased towards Perth, WA only) and matching live reports. Use the arrow keys and Enter, or click. Choosing a place drops a pin and flies there; its popup has **Directions** (opens the route planner with that destination) and **Report here**. Choosing a report opens it. Typing still filters the report list; a chosen place does not. Suggestions wait for a short pause in typing and are cached, but each new search counts towards the TomTom quota.
- **Map**: TomTom Orbis street map, TomTom's current map data (street-dark in the dark theme, street-light in the light theme). **Satellite** shows Esri World Imagery, recent aerial photos (around Ellenbrook they are dated 10 September 2025), with TomTom labels on top. Esri tiles load straight from Esri's server and need no key. If they fail, the map falls back to TomTom's own satellite photos, which are older (roughly early 2022 around Perth).
- **Live traffic** switch: TomTom traffic-flow colours over the map (speed relative to normal). Click any road for its live speed against its usual speed.
- **TomTom incidents** tab: live jams, crashes, closures and roadworks in Perth metro (TomTom allows 10,000 km² per request, so regional WA stays Main Roads only), drawn as dotted lines, with delay and how long each has been active. The same event can appear from both TomTom and Main Roads.
- **⇄ Route**: traffic-aware travel time, traffic delay and up to 2 alternatives, each with the Main Roads and community reports within 150 m of the route.

The browser only talks to `api/tomtom.php`, which adds the key on the server, accepts only WA coordinates, and caches responses on disk (base map tiles 1 day, traffic tiles 2 min, speeds and routes 1 min, place searches 1 day) to save the free daily quota. The map asks for tiles in batches of up to 16 (`?a=tiles`), which the server fetches from TomTom in parallel: each TomTom request needs its own secure connection, so one tile at a time was slow. Watch your usage in the TomTom developer dashboard: map tiles count towards it, and a tilted 3D view loads more tiles than a flat one.

**Before sharing the project** (for example as a zip), remove the TomTom key and database password from `api/config.php`, or set them as environment variables instead (`TOMTOM_KEY`, `DB_PASS`).

## Data sources

Uses public Main Roads WA WebEOC ArcGIS layers WebEoc_RoadIncidents (1) and WebEoc_RoadClosures (4), MapLibre GL JS 5.24.2 (BSD-3-Clause, bundled in assets/vendor/maplibre with its LICENSE.txt), Tailwind CSS 4 (MIT, build tool only), Bootstrap Icons 1.11.3 (MIT, bundled in assets/vendor/bootstrap-icons with its LICENSE), TomTom map tiles (OpenStreetMap standard tiles as a fallback when no TomTom key is set or TomTom fails), building heights from OpenFreeMap vector tiles (© OpenStreetMap contributors) and terrain from the Mapzen/AWS Terrain Tiles open dataset. Optional aerial photos come from Esri World Imagery (Powered by Esri; Esri, Vantor, Earthstar Geographics, and the GIS User Community); Esri's terms of use apply (https://www.esri.com/en-us/legal/terms/full-master-agreement), and anything beyond personal, non-commercial use needs an ArcGIS account. Buildings and terrain need no key. The Main Roads feeds need no key; TomTom features need a free TomTom key. For personal use. Review provider terms and https://operations.osmfoundation.org/policies/tiles/ and https://openfreemap.org before deploying.

Metro selects Region=Metro. Counts represent published records, so a single event may appear in both layers. Restrictions include roads open with caution. The check time is local retrieval time. UpdateDate is the same on every record (the feed's sync time, interpreted as AWST), so it is shown once as "Feed updated", with a warning when it is over an hour old; this is a display threshold, not an expiry time. Severity colours come only from the feed's ClosureTyp, TrafficCon and TrafficImp fields: Closed (road closed), Restricted (specified conditions or lane closures), Caution (everything else). Hotspots are roads with more than one current report. Reports may lag or omit events. Verify at https://travelmap.mainroads.wa.gov.au/. There are no vehicle counts or traffic cameras: no public live source for them was available.
