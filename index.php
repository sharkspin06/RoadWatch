<?php
// Roadwatch Perth: main page.
// PHP reads api/config.php and passes the page only what it needs (never the TomTom key or
// database password), and renders the saved light/dark theme so the page never flashes.
declare(strict_types=1);

$config      = require __DIR__ . '/api/config.php';
$hasTomTom   = ($config['TOMTOM_KEY'] ?? '') !== '';
$reportHours = (int)($config['REPORT_HOURS'] ?? 4);
$theme       = in_array($_COOKIE['roadwatch-theme'] ?? '', ['light', 'dark'], true) ? $_COOKIE['roadwatch-theme'] : '';

// Add the file's change time to asset URLs so browsers pick up edits straight away.
function asset(string $file): string
{
    return htmlspecialchars($file . '?v=' . (string)@filemtime(__DIR__ . '/' . $file), ENT_QUOTES);
}

header('Content-Type: text/html; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

// Tailwind classes used more than once. Tailwind scans this file, so they are built into assets/app.css.
$panel = 'rounded-panel bg-panel p-3.5';            // a dashboard card
$h2    = 'mb-2.5 text-sm font-[650]';                                    // card title
$hi    = 'mr-[7px] text-[13px] text-accent';                             // icon in a card title
$hs    = 'ml-1 text-xs font-normal text-ink2';                           // note after a card title
$fold  = 'group rounded-panel bg-panel p-3.5';                            // a collapsible dashboard card (<details>)
$sum   = 'flex cursor-pointer list-none items-center justify-between gap-2 rounded-ctl select-none [&::-webkit-details-marker]:hidden'; // its clickable title row
$h2f   = 'text-sm font-[650] group-open:mb-2.5';                          // card title inside a collapsible card
$chev  = 'bi bi-chevron-down text-xs text-ink2 transition-transform group-open:rotate-180 group-hover:text-ink'; // open/closed arrow
$stat  = 'flex items-center justify-between gap-2.5 rounded-card bg-card px-3 py-[11px]';
$label = 'block text-xs text-ink2';
$value = 'block text-2xl leading-[1.2] font-bold tracking-[-.5px]';
$note  = 'block text-[11px] text-ink2';
$ghost = 'inline-flex h-[38px] items-center gap-[7px] whitespace-nowrap rounded-ctl bg-card px-2.5 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent md:px-3.5';
$overlay = 'rounded-[13px] bg-raised';                 // boxes floating on the map
$primary = 'inline-flex items-center justify-center gap-[7px] rounded-ctl bg-accent px-2.5 font-[650] text-accent-ink disabled:cursor-wait disabled:opacity-60 md:px-4';
$ico     = 'grid size-[38px] flex-none place-items-center rounded-ctl bg-accent text-lg text-accent-ink';
// map toolbar
$seg     = 'flex h-9 items-center rounded-ctl bg-raised';
$segBtn  = 'inline-flex h-full items-center gap-1.5 rounded-[10px] px-2.5 text-ink2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-ink md:px-[11px]';
$tbtn    = 'flex h-9 items-center gap-[7px] rounded-ctl bg-raised px-2.5 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent md:px-[11px]';
$lbl     = 'hidden text-sm 2xl:inline';                                   // toolbar text, icons only below 1536px
// report and route panels: a bottom sheet on phones, a card over the map's left side on wider screens
$sheet   = 'fixed inset-x-0 bottom-0 z-[600] flex max-h-[70vh] flex-col gap-[11px] *:shrink-0 overflow-auto rounded-t-panel bg-raised p-4 md:absolute md:inset-x-auto md:top-[84px] md:bottom-auto md:left-3 md:max-h-[calc(100%-96px)] md:w-[330px] md:rounded-panel';
$sheetH  = 'm-0 text-[15px] font-[650]';
$close   = 'px-1 text-[22px] leading-none text-ink2';
$flabel  = 'flex flex-col gap-[5px] text-[12.5px] text-ink2';
$field   = 'resize-y rounded-[10px] bg-card px-2.5 py-[9px] text-ink outline-none focus:bg-accent-soft [&_option]:bg-raised';
$radio   = 'flex cursor-pointer items-center gap-1.5 rounded-[18px] bg-card px-[11px] py-1.5 text-[12.5px] text-ink has-checked:bg-accent-soft';
$smallBtn= 'whitespace-nowrap rounded-lg bg-accent-soft px-[9px] py-[5px] text-xs';
$msg     = 'm-0 text-[12.5px] text-[#c62828] empty:hidden dark:text-[#ff8a8a]';
$fine    = 'text-[11.5px] text-ink2';
?>
<!doctype html>
<html lang="en"<?= $theme ? ' data-theme="' . $theme . '"' : '' ?>>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Perth | Roadwatch</title>
<?php if (!$theme): ?>
<script>document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'</script>
<?php endif ?>
<link rel="icon" type="image/png" href="<?= asset('assets/images/favicon.png') ?>">
<link rel="apple-touch-icon" href="<?= asset('assets/images/apple-touch-icon.png') ?>">
<link rel="stylesheet" href="<?= asset('assets/vendor/maplibre/maplibre-gl.css') ?>">
<link rel="stylesheet" href="<?= asset('assets/vendor/bootstrap-icons/bootstrap-icons.min.css') ?>">
<link rel="stylesheet" href="<?= asset('assets/app.css') ?>">
</head>
<body data-tomtom="<?= $hasTomTom ? '1' : '0' ?>" class="bg-bg font-sans text-sm/[1.45] text-ink tabular-nums xl:flex xl:h-screen xl:flex-col xl:overflow-hidden">

<header class="flex flex-wrap items-center gap-2.5 bg-panel px-3 py-2.5 md:flex-nowrap md:px-4">
 <div class="flex flex-[1_1_100%] items-center gap-2.5 md:min-w-[190px] md:flex-initial">
  <img src="<?= asset('assets/images/logo.png') ?>" alt="" aria-hidden="true" class="h-11 w-auto flex-none drop-shadow-[0_1px_2px_rgba(0,0,0,.25)] dark:[filter:drop-shadow(0_0_1px_rgba(255,255,255,.6))_drop-shadow(0_0_3px_rgba(255,255,255,.2))]" width="51" height="96">
  <span><strong class="block text-base tracking-[-.3px]">Roadwatch</strong><small class="-mt-0.5 block text-[11.5px] text-ink2">Traffic Control</small></span>
 </div>
 <div class="relative order-6 min-w-0 flex-1 basis-40 md:order-none md:mx-auto md:max-w-[520px] md:basis-0">
  <label class="flex h-[38px] items-center gap-2 rounded-ctl bg-card px-3 focus-within:bg-accent-soft">
   <i class="bi bi-search flex-none text-[15px] text-ink2" aria-hidden="true"></i>
   <input id="search" type="search" class="min-w-0 flex-1 bg-transparent outline-none" placeholder="Search places, roads or reports…" aria-label="Search places, roads or reports"
    role="combobox" aria-expanded="false" aria-controls="suggest" aria-autocomplete="list" autocomplete="off" spellcheck="false">
  </label>
  <!-- suggestions: places from TomTom and matching live reports (filled by app.js) -->
  <div id="suggest" role="listbox" aria-label="Search suggestions" class="absolute inset-x-0 top-[calc(100%+6px)] z-[1100] max-h-[min(70vh,460px)] overflow-auto rounded-card bg-card p-1.5" hidden></div>
 </div>
 <label class="order-5 flex h-[38px] w-38 flex-none items-center gap-1 rounded-ctl bg-card pr-1 pl-2.5 focus-within:bg-accent-soft md:order-none md:w-auto" title="Region">
  <i class="bi bi-geo-alt-fill text-accent" aria-hidden="true"></i>
  <select id="area" class="w-full min-w-0 bg-transparent px-0.5 py-1.5 outline-none md:w-auto [&_option]:bg-raised [&_option]:text-ink" aria-label="Region"><option value="Metro">Perth metro</option><option value="">All WA</option></select>
 </label>
 <div class="hidden px-1 text-right leading-[1.15] whitespace-nowrap xl:block" aria-label="Time in Perth"><b id="clockTime" class="block text-sm">--:--</b><small id="clockDate" class="text-[11px] text-ink2"></small></div>
 <button id="themeBtn" class="grid size-[38px] place-items-center rounded-ctl bg-card text-[17px] hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent" aria-label="Switch to dark theme" title="Light / dark theme">
  <i class="bi bi-sun-fill dark:hidden" aria-hidden="true"></i>
  <i class="bi bi-moon-stars-fill hidden dark:inline" aria-hidden="true"></i>
 </button>
 <button id="routeBtn" class="<?= $ghost ?>" aria-controls="routeForm"><i class="bi bi-signpost-2-fill text-accent" aria-hidden="true"></i>Route</button>
 <button id="reportBtn" class="<?= $ghost ?>" aria-controls="reportForm"><i class="bi bi-plus-circle-fill text-accent" aria-hidden="true"></i>Report</button>
 <button id="refresh" class="h-[38px] <?= $primary ?> aria-busy:[&_.bi]:animate-spin motion-reduce:[&_.bi]:animate-none"><i class="bi bi-arrow-clockwise" aria-hidden="true"></i><span>Refresh</span></button>
</header>

<main class="flex flex-col gap-2 p-2 md:grid md:min-h-[640px] md:grid-cols-[280px_minmax(0,1fr)] md:gap-3 md:p-3 xl:min-h-0 xl:flex-1 xl:grid-cols-[300px_minmax(0,1fr)_340px]">
 <!-- Left: statistics, recent alerts, traffic flow -->
 <aside class="flex flex-col gap-3 pb-0.5 [scrollbar-width:thin] md:min-h-0 md:overflow-auto" aria-label="Statistics">
  <details class="<?= $fold ?>" data-fold="stats" open>
   <summary class="<?= $sum ?>"><h2 class="<?= $h2f ?>"><i class="bi bi-bar-chart-line-fill <?= $hi ?>" aria-hidden="true"></i>Statistics</h2><i class="<?= $chev ?>" aria-hidden="true"></i></summary>
   <div class="flex flex-col gap-2">
    <div class="<?= $stat ?>"><div><small class="<?= $label ?>">Congestion level</small><b id="statCong" class="<?= $value ?>">–</b><span id="statCongNote" class="<?= $note ?>">Extra travel time on 12 major roads</span></div>
     <span class="<?= $ico ?>" aria-hidden="true"><i class="bi bi-speedometer2"></i></span></div>
    <div class="<?= $stat ?>"><div><small class="<?= $label ?>">Live incidents</small><b id="statInc" class="<?= $value ?>">–</b><span id="statIncNote" class="<?= $note ?>"></span></div>
     <span class="<?= $ico ?>" aria-hidden="true"><i class="bi bi-exclamation-triangle-fill"></i></span></div>
    <div class="<?= $stat ?>"><div><small class="<?= $label ?>">Roads closed</small><b id="statClosed" class="<?= $value ?>">–</b><span class="<?= $note ?>">Closures in current reports</span></div>
     <span class="<?= $ico ?>" aria-hidden="true"><i class="bi bi-sign-stop-fill"></i></span></div>
   </div>
  </details>
  <details class="<?= $fold ?>" data-fold="alerts" open>
   <summary class="<?= $sum ?>"><h2 class="<?= $h2f ?>"><i class="bi bi-bell-fill <?= $hi ?>" aria-hidden="true"></i>Recent alerts</h2><i class="<?= $chev ?>" aria-hidden="true"></i></summary>
   <div id="alerts" class="flex flex-col gap-[7px]"></div>
  </details>
  <details class="<?= $fold ?>" data-fold="flow" open>
   <summary class="<?= $sum ?>"><h2 class="<?= $h2f ?>"><i class="bi bi-activity <?= $hi ?>" aria-hidden="true"></i>Traffic flow <small class="<?= $hs ?>">12 major roads</small></h2><i class="<?= $chev ?>" aria-hidden="true"></i></summary>
   <div id="flow" class="flex flex-col gap-[9px]"></div>
  </details>
  <details class="<?= $fold ?>" data-fold="hot" open>
   <summary class="<?= $sum ?>"><h2 class="<?= $h2f ?>"><i class="bi bi-pin-map-fill <?= $hi ?>" aria-hidden="true"></i>Hotspots <small class="<?= $hs ?>">most-reported roads</small></h2><i class="<?= $chev ?>" aria-hidden="true"></i></summary>
   <div id="hot" class="grid gap-[9px]"></div>
  </details>
 </aside>

 <!-- Centre: map -->
 <section class="relative order-first h-[58vh] min-h-[360px] overflow-hidden rounded-panel bg-panel md:order-none md:h-[calc(100vh-100px)] md:min-h-[520px] xl:h-auto xl:min-h-[320px]" aria-label="Map">
  <div id="map"></div>
  <div class="absolute top-3 left-3 z-[500] max-w-[calc(100%-24px)] px-3.5 py-2.5 md:max-w-[min(360px,calc(100%-24px))] <?= $overlay ?>">
   <strong class="block text-sm">Live Perth traffic</strong>
   <div id="feed" class="mt-0.5 flex items-center gap-[7px] text-xs text-ink2" role="status"><i class="size-2 flex-none rounded-full bg-ink2 in-data-[state=ok]:bg-[#0aac23] in-data-[state=stale]:bg-caution in-data-[state=down]:bg-closed"></i><span>Checking Main Roads WA…</span></div>
  </div>
  <div class="absolute right-3 bottom-3 z-[500] flex max-w-[calc(100%-24px)] flex-nowrap justify-end gap-1.5 md:top-3 md:bottom-auto md:flex-wrap" role="toolbar" aria-label="Map controls">
   <div class="<?= $seg ?>"><button id="zoomOut" class="<?= $segBtn ?>" aria-label="Zoom out"><i class="bi bi-dash-lg"></i></button><span id="zoomLevel" class="min-w-[26px] text-center text-[12.5px] font-semibold" aria-live="polite">10</span><button id="zoomIn" class="<?= $segBtn ?>" aria-label="Zoom in"><i class="bi bi-plus-lg"></i></button></div>
   <div class="<?= $seg ?>" id="baseSeg"><button class="<?= $segBtn ?>" data-base="map" aria-pressed="true" aria-label="Map"><i class="bi bi-map" aria-hidden="true"></i><span class="<?= $lbl ?>">Map</span></button><button class="<?= $segBtn ?>" data-base="sat" aria-pressed="false" aria-label="Satellite" title="Satellite photos (Esri)"><i class="bi bi-globe-asia-australia" aria-hidden="true"></i><span class="<?= $lbl ?>">Satellite</span></button></div>
   <button id="viewBtn" class="<?= $tbtn ?>  aria-pressed:bg-accent aria-pressed:font-semibold aria-pressed:text-accent-ink" aria-pressed="false" aria-label="3D view" title="Tilt the map and show terrain and building heights"><i class="bi bi-badge-3d" aria-hidden="true"></i><span class="<?= $lbl ?>">3D</span></button>
   <button id="northBtn" class="<?= $tbtn ?> max-md:hidden" title="Point north (right-drag or Ctrl+drag to rotate and tilt)" aria-label="Point north"><i class="bi bi-arrow-up-circle inline-block transition-transform duration-100 ease-linear" aria-hidden="true"></i></button>
   <button id="fitBtn" class="<?= $tbtn ?>" title="Show all reports" aria-label="Show all reports"><i class="bi bi-arrows-fullscreen" aria-hidden="true"></i></button>
   <button id="trafficBtn" class="<?= $tbtn ?>" aria-pressed="false" aria-label="Live traffic" title="Live traffic speeds from TomTom"><i class="relative h-4 w-7 rounded-[9px] bg-axis transition-all duration-150 after:absolute after:top-0.5 after:left-0.5 after:size-3 after:rounded-full after:bg-white after:transition-all after:duration-150 in-aria-pressed:bg-accent in-aria-pressed:after:left-3.5 in-aria-pressed:after:bg-accent-ink"></i><span class="<?= $lbl ?>">Live traffic</span></button>
  </div>
  <div id="trafficLegend" class="absolute top-[72px] left-3 z-[500] flex max-w-[calc(100%-24px)] flex-wrap items-center gap-x-3 gap-y-1.5 px-[13px] py-[9px] text-xs md:top-auto md:bottom-3 md:w-[300px] <?= $overlay ?>" hidden>
   <strong class="w-full text-[12.5px]"><i class="bi bi-stoplights-fill mr-1.5 text-accent" aria-hidden="true"></i>Traffic status</strong>
   <?php foreach (['#3fbf5a' => 'Free flow', '#f3c631' => 'Slow', '#e0302f' => 'Congested', '#7c1416' => 'Stopped'] as $c => $t): ?>
   <span class="flex items-center gap-[5px]"><i class="size-[9px] rounded-full" style="background:<?= $c ?>"></i><?= $t ?></span>
   <?php endforeach ?>
   <small class="w-full text-[11px] text-ink2">Click a road for its live speed</small>
  </div>

  <form id="reportForm" class="<?= $sheet ?>" hidden novalidate aria-labelledby="reportTitle">
   <div class="flex items-center justify-between gap-2"><h2 id="reportTitle" class="<?= $sheetH ?>"><i class="bi bi-exclamation-octagon-fill mr-[7px] text-accent" aria-hidden="true"></i>Report an accident</h2><button type="button" class="<?= $close ?>" id="closeReport" aria-label="Close report form">×</button></div>
   <p class="m-0 text-xs text-[#b26b00] dark:text-caution">Only report when it's safe — never while driving. In an emergency call 000.</p>
   <label class="<?= $flabel ?>">What happened
    <select name="type" class="<?= $field ?>" required><option value="">Choose…</option><option value="crash">Crash</option><option value="breakdown">Breakdown</option><option value="obstruction">Debris or obstruction</option><option value="hazard">Other hazard</option></select></label>
   <fieldset class="m-0 flex flex-wrap gap-1.5 p-0"><legend class="mb-[5px] p-0 text-[12.5px] text-ink2">Is the road blocked?</legend>
    <label class="<?= $radio ?>"><input class="m-0 accent-accent" type="radio" name="impact" value="blocked" required>Fully blocked</label>
    <label class="<?= $radio ?>"><input class="m-0 accent-accent" type="radio" name="impact" value="lane">Some lanes</label>
    <label class="<?= $radio ?>"><input class="m-0 accent-accent" type="radio" name="impact" value="clear">Not blocked</label></fieldset>
   <label class="<?= $flabel ?>">Road<input class="<?= $field ?>" name="road" maxlength="120" required placeholder="e.g. Mitchell Fwy northbound" autocomplete="off"></label>
   <label class="<?= $flabel ?>">Details<textarea class="<?= $field ?>" name="description" maxlength="500" rows="3" required placeholder="What you saw, lanes affected, direction of travel"></textarea></label>
   <div id="loc" class="flex items-center justify-between gap-2 rounded-[10px] bg-card px-2.5 py-2 text-[12.5px] data-set:bg-accent-soft"><span id="locText">Tap the map to place the pin</span><button type="button" id="useLoc" class="<?= $smallBtn ?>">Use my location</button></div>
   <input name="website" class="absolute -left-[9999px] size-px opacity-0" tabindex="-1" autocomplete="off" aria-hidden="true">
   <p id="formMsg" class="<?= $msg ?>" role="alert"></p>
   <button type="submit" class="h-[42px] <?= $primary ?>">Submit report</button>
   <small class="<?= $fine ?>">Reports are public, unverified and removed after <?= $reportHours ?> hours.</small>
  </form>

  <form id="routeForm" class="<?= $sheet ?>" hidden novalidate aria-labelledby="routeTitle">
   <div class="flex items-center justify-between gap-2"><h2 id="routeTitle" class="<?= $sheetH ?>"><i class="bi bi-signpost-2-fill mr-[7px] text-accent" aria-hidden="true"></i>Plan a route</h2><button type="button" class="<?= $close ?>" id="closeRoute" aria-label="Close route planner">×</button></div>
   <label class="<?= $flabel ?>">From<span class="flex gap-1.5"><input class="min-w-0 flex-1 <?= $field ?>" name="from" required placeholder="Place, suburb or address" autocomplete="off"><button type="button" id="routeMyLoc" class="<?= $smallBtn ?>">My location</button></span></label>
   <label class="<?= $flabel ?>">To<input class="<?= $field ?>" name="to" required placeholder="e.g. Perth Airport" autocomplete="off"></label>
   <p id="routeMsg" class="<?= $msg ?>" role="alert"></p>
   <button type="submit" class="h-[42px] <?= $primary ?>">Find routes</button>
   <div id="routeResults" class="flex flex-col gap-2 empty:hidden" aria-live="polite"></div>
   <small class="<?= $fine ?>">Travel times and delays from TomTom live traffic. Reports along each route are within 150 m.</small>
  </form>
 </section>

 <!-- Right: analytics, incident types, report list -->
 <aside class="flex flex-col gap-3 pb-0.5 [scrollbar-width:thin] md:col-span-2 md:grid md:grid-cols-2 xl:col-span-1 xl:flex xl:min-h-0 xl:overflow-auto" aria-label="Analytics and reports">
  <section class="<?= $panel ?>">
   <h2 class="<?= $h2 ?>"><i class="bi bi-graph-up <?= $hi ?>" aria-hidden="true"></i>Traffic analytics <small class="<?= $hs ?>">congestion, last 24 h</small></h2>
   <div id="chart" class="chart relative h-[150px]"></div>
  </section>
  <section class="<?= $panel ?>">
   <h2 class="<?= $h2 ?>"><i class="bi bi-pie-chart-fill <?= $hi ?>" aria-hidden="true"></i>Incident types</h2>
   <div id="types"></div>
  </section>
  <section class="flex min-h-[320px] flex-col md:row-span-2 md:max-h-[620px] xl:row-span-1 xl:max-h-none xl:flex-1 <?= $panel ?>">
   <div class="flex items-center justify-between gap-2"><h2 class="<?= $h2 ?>"><i class="bi bi-list-ul <?= $hi ?>" aria-hidden="true"></i>Reports <small id="shown" class="<?= $hs ?>"></small></h2>
    <select id="sort" class="bg-transparent text-xs text-ink2 [&_option]:bg-raised [&_option]:text-ink" aria-label="Sort reports"><option value="status">Severity</option><option value="recent">Most recent</option><option value="road">Road A–Z</option></select></div>
   <nav id="tabs" class="mt-0.5 mb-2.5 flex gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none]" aria-label="Report source"></nav>
   <div id="list" class="-mx-1 flex flex-col gap-[7px] px-1 md:min-h-0 md:flex-1 md:overflow-auto"></div>
  </section>
  <footer class="px-1 pb-1 text-[11.5px] text-ink2 md:col-span-2 xl:col-span-1">Main Roads WA (all WA), TomTom (Perth metro, dotted lines) and community reports (hollow rings, unverified). Reports can be delayed or incomplete; an empty list does not mean clear roads. Check the <a href="https://travelmap.mainroads.wa.gov.au/">official Travel Map</a>.</footer>
 </aside>
</main>
<div id="toast" class="fixed bottom-6 left-1/2 z-[1000] -translate-x-1/2 rounded-card bg-raised px-4 py-2.5 text-[13px] text-ink" role="status" hidden></div>

<script src="<?= asset('assets/vendor/maplibre/maplibre-gl.js') ?>"></script>
<script src="<?= asset('assets/app.js') ?>"></script>
</body>
</html>
