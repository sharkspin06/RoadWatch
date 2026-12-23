// Roadwatch Perth: browser code. Data comes from Main Roads WA (direct), and from api/*.php
// (community reports, TomTom map/traffic/incidents/routing, congestion readings).
const $=s=>document.querySelector(s)
const root=document.documentElement
const cssv=n=>getComputedStyle(root).getPropertyValue(n).trim()
const HAS_TOMTOM=document.body.dataset.tomtom==='1'   // set by index.php; the key never reaches the page
const HD=devicePixelRatio>1?'&hd=1':''               // sharper tiles on high-DPI screens, same number of requests
const store={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}}

// ---------- Tailwind classes for everything built here (Tailwind scans this file: keep each class written out in full) ----------
// State is shown with attributes, not extra classes: aria-current (selected report), aria-pressed (tabs, routes),
// aria-busy (refresh), data-state (#feed), data-set (#loc). index.php styles the static parts.
const card='rounded-card bg-card'
const UI={
 empty:'m-0 text-[12.5px] text-ink2',
 dim:'text-xs text-ink2',
 badge:'ml-1.5 rounded-md px-[7px] py-0.5 align-[4px] text-xs font-semibold not-italic text-[#0b0b0b]',
 // incident icon tile; its colour comes from --c (the status colour)
 aico:'grid size-8 flex-none place-items-center rounded-[10px] bg-(--c) text-[15px]',
 aicoCommunity:'outline-2 outline-offset-2 outline-dashed outline-(--c)',
 icoSm:'grid size-[26px] flex-none place-items-center rounded-lg bg-accent text-[13px] text-accent-ink',
 // recent alerts
 alert:card+' grid w-full grid-cols-[auto_1fr_auto] items-center gap-x-2.5 px-[11px] py-[9px] text-left hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent',
 alertTitle:'truncate text-[13px] font-[650]',
 alertTime:'whitespace-nowrap text-[11px] text-ink2',
 alertText:'col-span-2 truncate text-xs text-ink2',
 // traffic flow
 frow:card+' px-[11px] py-[9px]',
 frowHead:'flex items-center justify-between gap-2 text-[12.5px]',
 frowLabel:'flex items-center gap-2 font-[650]',
 meter:'mt-[7px] h-1.5 overflow-hidden rounded bg-track',
 meterFill:'h-full min-w-1 rounded-r',
 slowList:'m-0 list-none p-0 text-[12.5px]',
 slowItem:'flex justify-between py-[3px] ',
 footnote:'text-[11.5px] text-ink2',
 // hotspot bars
 bar:'grid grid-cols-[minmax(0,1fr)_28px] gap-x-2 gap-y-1 text-[12.5px]',
 barNum:'col-start-2 row-span-2 row-start-1 self-end text-right font-semibold',
 track:'h-1.5 rounded bg-track',
 trackFill:'h-full min-w-1 rounded-r bg-series',
 // 24 h chart
 msgbox:'absolute inset-0 grid place-items-center px-3 text-center',
 msg:'m-0 text-xs text-ink2',
 svg:'block size-full overflow-visible',
 tip:'pointer-events-none absolute -translate-x-1/2 -translate-y-[115%] whitespace-nowrap rounded-[9px] bg-raised px-[9px] py-[5px] text-xs',
 // incident types
 segBar:'flex h-[30px] gap-0.5 overflow-hidden rounded-lg',
 seg:'grid min-w-1 place-items-center overflow-hidden whitespace-nowrap text-[11.5px] font-[650]',
 typeList:'mt-2.5 grid list-none grid-cols-2 gap-x-3 gap-y-[5px] p-0 text-xs',
 typeItem:'flex min-w-0 items-center gap-1.5',
 swatch:'size-[9px] flex-none rounded-[3px]',
 // source tabs and report cards
 tab:'whitespace-nowrap rounded-[9px] bg-card px-2 py-[5px] text-xs text-ink2 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent aria-pressed:bg-accent aria-pressed:text-accent-ink',
 tabCount:'ml-[5px] font-[650] text-ink in-aria-pressed:text-accent-ink',
 item:card+' grid w-full grid-cols-[32px_1fr] gap-x-2.5 gap-y-px px-[11px] py-2.5 text-left hover:bg-accent-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-75 aria-[current=true]:bg-accent-soft',
 itemTitle:'text-[13px] font-[650]',
 itemText:'my-px text-xs text-ink2',
 itemMeta:'text-[11px] text-ink2',
 src:'font-semibold text-accent',
 chip:'ml-1.5 whitespace-nowrap rounded-[5px] px-1.5 py-0.5 align-[1px] text-[10.5px] font-[650] text-[#0b0b0b]',
 // map popups and pin
 popTitle:'block',
 popNote:'text-ink2',
 speed:'min-w-[190px]',
 speedTitle:'mb-1 block text-[13px]',
 speedBig:'text-[22px] font-bold',
 speedMeter:'my-1.5 h-1.5 overflow-hidden rounded bg-track',
 pin:'size-5 cursor-grab rounded-full border-[3px] border-white bg-accent',
 // route results
 route:card+' grid w-full grid-cols-[1fr_auto] gap-x-2 gap-y-0.5 px-3 py-2.5 text-left aria-pressed:bg-accent-soft',
 routeTime:'text-lg',
 routeTag:'ml-1.5 rounded bg-accent px-1.5 py-px align-[3px] text-[10.5px] font-bold text-accent-ink',
 routeLen:'self-center text-[12.5px] text-ink2',
 routeText:'col-span-2 m-0 text-xs text-ink2',
 routeList:'col-span-2 mt-1 list-disc pl-4 text-xs text-ink2',
 // search suggestions dropdown
 sGroup:'py-0.5',
 sHead:'px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-ink2 uppercase',
 sOption:'flex cursor-pointer items-center gap-3 rounded-[10px] px-2.5 py-2 hover:bg-accent-soft aria-selected:bg-accent-soft',
 sIcon:'grid size-8 flex-none place-items-center rounded-full bg-raised text-[15px] text-ink2',
 sText:'min-w-0 flex-1',
 sTitle:'block truncate text-[13px] text-ink',
 sSub:'block truncate text-xs text-ink2',
 sNote:'px-2.5 py-2 text-[12.5px] text-ink2',
 // chosen place: pin and popup actions
 placePin:'cursor-pointer text-[34px] leading-none text-closed',
 popActions:'mt-2 flex flex-wrap gap-1.5',
 popBtn:'inline-flex items-center gap-1.5 rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-semibold text-ink hover:bg-accent hover:text-accent-ink',
}
// SVG chart parts (fill-*/stroke-* utilities)
const CH={
 gl:'stroke-track stroke-1',
 ax:'fill-ink2 stroke-none text-[10.5px]',
 ln:'fill-none stroke-series stroke-2 [stroke-linejoin:round]',
 ar:'fill-series stroke-none opacity-12',
 pt:'fill-series stroke-halo stroke-2',
 xh:'stroke-axis stroke-1 [stroke-dasharray:3_3]',
}

// ---------- Map: MapLibre GL (WebGL) with a globe, 3D buildings and terrain ----------
let baseMode=['sat','esri'].includes(store.get('roadwatch-base'))?'sat':'map', baseFailed=!HAS_TOMTOM, esriFailed=false, baseErrors=0
let is3D=store.get('roadwatch-3d')==='1', mapReady=false
const whenMap=[], onMap=fn=>mapReady?fn():whenMap.push(fn)
const theme=()=>root.dataset.theme==='dark'?'dark':'light'
const flowUrl=()=>'tt://'+(theme()==='dark'&&baseMode==='map'?'dark':'light')+'/{z}/{x}/{y}'
// TomTom tiles as tt://style/z/x/y. Each tile through the proxy costs a fresh TLS handshake to TomTom (~0.7 s),
// and the browser only opens 6 connections per host, so tiles are batched: up to 16 per request to
// api/tomtom.php?a=tiles, which fetches them from TomTom in parallel. At most 3 batches run at once.
const tileQueue=[]; let tilesInFlight=0
maplibregl.addProtocol('tt',(params,abort)=>new Promise((resolve,reject)=>{
 tileQueue.push({key:params.url.slice(5),resolve,reject,abort})
 clearTimeout(flushTiles.t);if(tileQueue.length>=16)flushTiles();else flushTiles.t=setTimeout(flushTiles,15)
}))
async function flushTiles(){
 clearTimeout(flushTiles.t)
 if(tilesInFlight>=3)return
 const batch=[];while(tileQueue.length&&batch.length<16){const q=tileQueue.shift();if(q.abort.signal.aborted)q.reject(new DOMException('','AbortError'));else batch.push(q)}
 if(!batch.length)return
 tilesInFlight++
 try{
  const res=await fetch('api/tomtom.php?a=tiles'+HD+'&t='+batch.map(q=>q.key).join(','),{signal:AbortSignal.timeout(20000)})
  const d=await res.json();if(!res.ok)throw Error(d.error||'HTTP '+res.status)
  batch.forEach((q,i)=>d.tiles[i]?q.resolve({data:Uint8Array.from(atob(d.tiles[i]),c=>c.charCodeAt(0)).buffer}):q.reject(Error('Tile unavailable ('+d.status[i]+')')))
 }catch(err){batch.forEach(q=>q.reject(err))}
 finally{tilesInFlight--;if(tileQueue.length)flushTiles()}
}
const EMPTY={type:'FeatureCollection',features:[]}, LINE={'line-cap':'round','line-join':'round'}
const isPoint=['==',['geometry-type'],'Point']
const map=new maplibregl.Map({container:'map',center:[115.86,-31.95],zoom:10,maxPitch:80,attributionControl:{compact:true},
 style:{version:8,projection:{type:'globe'},
  sources:{
   traffic:{type:'raster',tiles:[flowUrl()],tileSize:256,maxzoom:20,attribution:'Traffic &amp; routing © <a href="https://www.tomtom.com/">TomTom</a>'},
   ofm:{type:'vector',url:'https://tiles.openfreemap.org/planet',attribution:'Buildings: <a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'},
   dem:{type:'raster-dem',tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],encoding:'terrarium',tileSize:256,maxzoom:15,
    attribution:'Terrain: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen, AWS</a>'},
   routes:{type:'geojson',data:EMPTY}, speed:{type:'geojson',data:EMPTY}, reports:{type:'geojson',data:EMPTY},
  },
  layers:[
   {id:'bg',type:'background',paint:{'background-color':cssv('--map-bg')}},
   // the base map goes here (applyBase inserts it below 'traffic')
   {id:'traffic',type:'raster',source:'traffic',layout:{visibility:'none'},paint:{'raster-opacity':.9}},
   {id:'buildings',type:'fill-extrusion',source:'ofm','source-layer':'building',minzoom:13,layout:{visibility:'none'},
    paint:{'fill-extrusion-color':'#dde2e9','fill-extrusion-height':['coalesce',['get','render_height'],6],
     'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':.9}},
   {id:'route-glow',type:'line',source:'routes',filter:['==',['get','role'],'main'],layout:LINE,paint:{'line-color':['get','color'],'line-width':14,'line-blur':8,'line-opacity':.45}},
   {id:'route-line',type:'line',source:'routes',filter:['!',isPoint],layout:{...LINE,'line-sort-key':['get','z']},paint:{'line-color':['get','color'],'line-width':['get','w'],'line-opacity':['get','o']}},
   {id:'route-ends',type:'circle',source:'routes',filter:isPoint,paint:{'circle-radius':7,'circle-color':['get','fill'],'circle-stroke-color':['get','stroke'],'circle-stroke-width':3}},
   {id:'speed',type:'line',source:'speed',layout:LINE,paint:{'line-color':['get','color'],'line-width':7,'line-opacity':.9}},
   {id:'rep-glow',type:'line',source:'reports',filter:['!',isPoint],layout:LINE,paint:{'line-color':['get','color'],'line-width':12,'line-blur':8,'line-opacity':.45}},
   {id:'rep-line',type:'line',source:'reports',filter:['all',['!',isPoint],['!',['get','tomtom']]],layout:LINE,paint:{'line-color':['get','color'],'line-width':5}},
   {id:'rep-dash',type:'line',source:'reports',filter:['all',['!',isPoint],['get','tomtom']],layout:LINE,paint:{'line-color':['get','color'],'line-width':5,'line-dasharray':[.2,1.8]}},
   {id:'rep-pt',type:'circle',source:'reports',filter:isPoint,paint:{'circle-radius':['case',['get','community'],7,8],'circle-color':['get','fill'],
    'circle-stroke-color':['get','stroke'],'circle-stroke-width':['case',['get','community'],3,2]}},
  ]}})
map.on('load',()=>{mapReady=true;applyBase();styleMap();set3D(is3D,false);showZoom();whenMap.splice(0).forEach(f=>f())})
// Tile errors: fall back to OpenStreetMap if the TomTom base map keeps failing.
map.on('error',e=>{
 if(e.sourceId==='base'&&baseMode==='sat'&&!esriFailed&&!baseFailed&&++baseErrors===6){esriFailed=true;applyBase();toast('Esri imagery unavailable, showing TomTom satellite instead.')}
 else if(e.sourceId==='base'&&!baseFailed&&++baseErrors===6){baseFailed=true;applyBase();toast('TomTom map unavailable, showing OpenStreetMap instead.')}
 else if(e.sourceId==='traffic'&&trafficOn&&++tileErrors===4)toast('Live traffic tiles are unavailable. Check the TomTom key in api/config.php and that Apache is running.')
 else if(e.sourceId==='ofm'||e.sourceId==='dem')console.warn('3D data unavailable:',e.error?.message)
})
map.on('sourcedata',e=>{if(e.tile&&e.sourceId==='base')baseErrors=0;else if(e.tile&&e.sourceId==='traffic')tileErrors=0})

// ---------- Theme ----------
function setTheme(t){
 root.dataset.theme=t
 document.cookie='roadwatch-theme='+t+';path=/;max-age=31536000;SameSite=Lax'   // index.php renders it next time
 $('#themeBtn').setAttribute('aria-label','Switch to '+(t==='dark'?'light':'dark')+' theme')
 applyBase();styleMap()
 render();drawChart();if(routes.length)drawRoutes(false)
}
$('#themeBtn').onclick=()=>setTheme(theme()==='dark'?'light':'dark')
$('#themeBtn').setAttribute('aria-label','Switch to '+(theme()==='dark'?'light':'dark')+' theme')
// Colours drawn by WebGL cannot use CSS variables, so they are set again on every theme change.
// Buildings: light stone over satellite photos in either theme (slate looks heavy on imagery), theme colours on the street map.
function buildingStyle(){
 if(!mapReady)return
 const sat=baseMode==='sat'&&!baseFailed
 map.setPaintProperty('buildings','fill-extrusion-color',sat?'#d6d0c4':theme()==='dark'?'#2c3541':'#dde2e9')
 map.setPaintProperty('buildings','fill-extrusion-opacity',sat?.85:.9)
}
// Buildings show in every base view whenever the map is tilted: with the 3D button or by right-/Ctrl-dragging.
function showBuildings(){if(mapReady)map.setLayoutProperty('buildings','visibility',is3D||map.getPitch()>=15?'visible':'none')}
map.on('pitchend',showBuildings)
function styleMap(){
 if(!mapReady)return
 const dark=theme()==='dark'
 map.setPaintProperty('bg','background-color',cssv('--map-bg'))
 buildingStyle()
 map.setSky(dark
  ?{'sky-color':'#0a1424','horizon-color':'#1d2c40','fog-color':'#0b0e12','sky-horizon-blend':.6,'horizon-fog-blend':.6,'fog-ground-blend':.7,'atmosphere-blend':['interpolate',['linear'],['zoom'],0,.8,8,.4,11,0]}
  :{'sky-color':'#8fbbea','horizon-color':'#e4edf7','fog-color':'#eef2f6','sky-horizon-blend':.6,'horizon-fog-blend':.6,'fog-ground-blend':.7,'atmosphere-blend':['interpolate',['linear'],['zoom'],0,1,8,.5,11,0]})
}

// ---------- Base map: TomTom street map or Esri satellite photos; TomTom satellite and OpenStreetMap as fallbacks ----------
function applyBase(){
 document.querySelectorAll('#baseSeg button').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.base===baseMode))
 if(!mapReady)return
 for(const id of ['labels','base']){if(map.getLayer(id))map.removeLayer(id);if(map.getSource(id))map.removeSource(id)}
 baseErrors=0
 const dark=theme()==='dark', tt='Map © <a href="https://www.tomtom.com/">TomTom</a>'
 const raster=(id,url,o={})=>{
  map.addSource(id,{type:'raster',tiles:[url],tileSize:256,maxzoom:o.maxzoom||20,attribution:o.attr||''})
  map.addLayer({id,type:'raster',source:id,paint:o.paint||{}},'traffic')
 }
 if(baseFailed){
  // OSM has no dark style: invert brightness and rotate hue instead.
  raster('base','https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxzoom:19,attr:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
   paint:dark?{'raster-brightness-min':.78,'raster-brightness-max':.1,'raster-hue-rotate':180,'raster-saturation':-.6}:{}})
 }else if(baseMode==='sat'&&!esriFailed){
  // Satellite view: Esri World Imagery, newer aerial photos than TomTom's, loaded straight from Esri (no key). Note the {y}/{x} order.
  raster('base','https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxzoom:19,
   attr:'Imagery: Powered by <a href="https://www.esri.com/">Esri</a> | Esri, Vantor, Earthstar Geographics, and the GIS User Community'})
  raster('labels','tt://labels/{z}/{x}/{y}',{attr:'Labels © <a href="https://www.tomtom.com/">TomTom</a>'})
 }else if(baseMode==='sat'){
  // Fallback when Esri fails: TomTom's own (older) satellite photos
  raster('base','tt://sat/{z}/{x}/{y}',{maxzoom:19,attr:tt})
  raster('labels','tt://labels/{z}/{x}/{y}')
 }else{
  raster('base','tt://'+(dark?'night':'main')+'/{z}/{x}/{y}',{attr:tt})
 }
 if(trafficOn)map.getSource('traffic').setTiles([flowUrl()])
 buildingStyle()
}
document.querySelectorAll('#baseSeg button').forEach(btn=>btn.onclick=()=>{baseMode=btn.dataset.base;store.set('roadwatch-base',baseMode);applyBase()})
if(!HAS_TOMTOM)$('#baseSeg').hidden=true

// ---------- 3D view: tilt, terrain and building heights ----------
function set3D(on,animate=true){
 is3D=on;store.set('roadwatch-3d',on?'1':'0')
 $('#viewBtn').setAttribute('aria-pressed',on)
 if(!mapReady)return
 showBuildings()
 map.setTerrain(on?{source:'dem',exaggeration:1.5}:null)
 const cam={pitch:on?60:0,bearing:on?-20:0}
 animate?map.easeTo({...cam,duration:900}):map.jumpTo(cam)
}
$('#viewBtn').onclick=()=>set3D(!is3D)
$('#northBtn').onclick=()=>map.easeTo({bearing:0,duration:500})
map.on('rotate',()=>$('#northBtn i').style.transform='rotate('+(-map.getBearing())+'deg)')

// Zoom + fit controls. Bounds are plain [west,south,east,north] arrays.
$('#zoomIn').onclick=()=>map.zoomIn();$('#zoomOut').onclick=()=>map.zoomOut()
const showZoom=()=>$('#zoomLevel').textContent=Math.round(map.getZoom())
map.on('zoomend',showZoom)
const bbox=()=>[180,90,-180,-90], validB=b=>b&&b[0]<=b[2]
function extend(b,g){
 const walk=c=>{if(typeof c[0]==='number'){b[0]=Math.min(b[0],c[0]);b[1]=Math.min(b[1],c[1]);b[2]=Math.max(b[2],c[0]);b[3]=Math.max(b[3],c[1])}else c.forEach(walk)}
 if(g?.coordinates)walk(g.coordinates);return b
}
// Leave room for an open report/route panel, which covers the left of the map on wide screens.
const fitPad=()=>{const sh=document.querySelector('#reportForm:not([hidden]),#routeForm:not([hidden])');return sh&&innerWidth>760?{top:60,right:60,bottom:60,left:sh.offsetWidth+40}:60}
const fitB=(b,maxZoom)=>map.fitBounds([[b[0],b[1]],[b[2],b[3]]],{maxZoom,padding:fitPad(),bearing:map.getBearing(),duration:800})
// A point to anchor a popup on a shape: the point itself, or the middle vertex of a line.
const mid=g=>{let c=g.coordinates;while(typeof c[0]!=='number')c=Array.isArray(c[0][0])?c[0]:c[Math.floor(c.length/2)];return c}
let lastBounds=null
$('#fitBtn').onclick=()=>{if(validB(lastBounds))fitB(lastBounds,12)}

// Clock (Perth time)
function tick(){
 const now=new Date()
 $('#clockTime').textContent=now.toLocaleTimeString('en-AU',{timeZone:'Australia/Perth',hour:'numeric',minute:'2-digit'})
 $('#clockDate').textContent=now.toLocaleDateString('en-AU',{timeZone:'Australia/Perth',weekday:'short',day:'numeric',month:'short',year:'numeric'})
}
tick();setInterval(tick,15000)

// ---------- Data shapes ----------
const KINDS=['All','Main Roads','Restrictions','Community','TomTom'], paths=['Incidents/FeatureServer/1','Closures/FeatureServer/4']
const TYPE_LABEL={crash:'Road Crash',breakdown:'Break Down / Tow Away',obstruction:'Debris / Obstruction',hazard:'Hazard'}
const IMPACT={blocked:[0,'Reported blocked'],lane:[1,'Lanes blocked'],clear:[2,'Not blocked']}
const STATUS=[{name:'Closed',color:'#dc3c3d'},{name:'Restricted',color:'#f18a59'},{name:'Caution',color:'#fbb315'}]
const TT_CAT={1:'Accident',2:'Fog',3:'Dangerous conditions',4:'Rain',5:'Ice',6:'Traffic jam',7:'Lane closed',8:'Road closed',9:'Roadworks',10:'Wind',11:'Flooding',14:'Broken down vehicle'}
const TT_MAG=['','Minor delay','Moderate delay','Major delay','']
// Bootstrap Icons per incident type (all sources); falls back to a warning triangle.
const ICONS=[
 [/road closed|closure/i,'sign-stop-fill'],[/roadworks|maintenance/i,'cone-striped'],[/jam|congestion|queu|stationary|slow traffic/i,'car-front-fill'],
 [/lane closed/i,'sign-merge-left-fill'],[/accident|crash/i,'exclamation-octagon-fill'],[/break ?down|tow|emergency bay|stopping bay/i,'tools'],
 [/flood|water/i,'water'],[/fire/i,'fire'],[/fog|visibility|smoke|dust/i,'cloud-fog2'],[/rain/i,'cloud-rain'],[/ice/i,'snow'],[/wind/i,'wind'],
 [/debris|tree|load|obstruction/i,'tree-fill'],[/pothole|surface/i,'cone'],
]
const iconFor=r=>{const t=(r.properties.IncidentTy||'')+' '+(r.status===0?'road closed':'');return (ICONS.find(([re])=>re.test(r.properties.IncidentTy||''))||ICONS.find(([re])=>re.test(t))||[0,'exclamation-triangle-fill'])[1]}
function iconTile(parent,r,extra){const t=add(parent,'span','',[UI.aico,r.status===2?'text-[#0b0b0b]':'text-white',r.community?UI.aicoCommunity:'',extra].join(' '));t.style.setProperty('--c',STATUS[r.status].color);t.setAttribute('aria-hidden','true');add(t,'i','','bi bi-'+iconFor(r));return t}
const inMetro=(lat,lng)=>lat>-32.8&&lat<-31.45&&lng>115.45&&lng<116.4
const ago=t=>{const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.floor(m/60)+' h ago':Math.floor(m/1440)+' d ago'}
const since=t=>{const d=new Date(t),o={timeZone:'Australia/Perth',day:'numeric',month:'short'};if(d.getFullYear()!==new Date().getFullYear())o.year='numeric';else{o.hour='numeric';o.minute='2-digit'}return 'since '+d.toLocaleString('en-AU',o)}
const format=d=>new Date(d).toLocaleString('en-AU',{timeZone:'Australia/Perth',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})
const hm=d=>new Date(d).toLocaleTimeString('en-AU',{timeZone:'Australia/Perth',hour:'numeric',minute:'2-digit'})
function timestamp(s){
 const m=s?.match(/^(\d+)\/(\d+)\/(\d{4}) (.+)$/)
 return m?Date.parse(m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0')+'T'+m[4]+'+08:00'):NaN
}
// Main Roads severity comes only from the feed's own condition fields.
function statusOf(p){
 const cond=p.ClosureTyp||p.TrafficCon||'', imp=p.TrafficImp||''
 if(/road closed|road closure/i.test(cond))return 0
 if(/specified conditions|single lane/i.test(cond)||/lane closed|single lane/i.test(imp))return 1
 return 2
}
const toTomTom=t=>{
 const c=t.geometry.type==='Point'?t.geometry.coordinates:t.geometry.coordinates[0]
 const status=t.category===8?0:(t.category===7||t.magnitude>=3)?1:2
 const chip=t.category===8?'Full closure':t.delay>=60?'+'+Math.round(t.delay/60)+' min delay':TT_MAG[t.magnitude]||'Live'
 const len=t.length?(t.length>=1000?(t.length/1000).toFixed(1)+' km':t.length+' m'):''
 return {type:'Feature',geometry:t.geometry,kind:4,tomtom:true,id:'t'+t.id,status,created:Date.parse(t.start),delay:t.delay||0,
  properties:{IncidentTy:TT_CAT[t.category]||'Traffic incident',ClosureTyp:chip,Road:t.from||t.road,
   Location:t.from&&t.to&&t.from!==t.to?t.from+' → '+t.to:(t.from||t.to),Suburb:'',
   Region:inMetro(c[1],c[0])?'Metro':'',TrafficImp:[t.description,len].filter(Boolean).join(' · ')}}
}
const toFeature=c=>({type:'Feature',geometry:{type:'Point',coordinates:[c.lng,c.lat]},kind:3,community:true,id:'c'+c.id,
 created:Date.parse(c.created_at),status:IMPACT[c.impact][0],
 properties:{IncidentTy:TYPE_LABEL[c.type],ClosureTyp:IMPACT[c.impact][1],Road:c.road,Location:c.road,Suburb:'',
  Region:inMetro(c.lat,c.lng)?'Metro':'',TrafficImp:c.description}})

let mode=0, rows=[], missing=[], checked=0, feedTime=NaN, fitKey=null, cong=null
let placeChosen=null   // a place picked from the search suggestions (then the text does not filter reports)
const byId=new Map()   // report id -> row, for features clicked on the map

function add(parent,tag,value='',cls=''){const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;parent.append(e);return e}
const countBy=(list,fn)=>{const m=new Map;for(const r of list){const k=fn(r);if(k)m.set(k,(m.get(k)||0)+1)}return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))}
function bars(el,entries,limit,empty){
 el.replaceChildren()
 if(!entries.length)return add(el,'p',empty,UI.empty)
 const shown=entries.slice(0,limit), max=Math.max(...shown.map(e=>e[1]))
 for(const [k,v] of shown){
  const row=add(el,'div','',UI.bar);row.title=k+': '+v
  add(row,'label',k,'truncate');add(row,'b',v,UI.barNum)
  add(add(row,'div','',UI.track),'div','',UI.trackFill).style.width=(v/max*100)+'%'
 }
}

function updateFeed(){
 const el=$('#feed'), span=el.querySelector('span')
 if(!checked)return
 const age=Date.now()-feedTime, down=missing.includes(1)&&missing.includes(2)
 const parts=[]
 if(missing.length)parts.push('Unavailable: '+missing.map(i=>i===1?'Main Roads incidents':i===2?'Main Roads restrictions':KINDS[i]).join(', '))
 parts.push('Updated '+hm(checked))
 if(Number.isFinite(feedTime)&&age>3600000)parts.push('Main Roads feed '+Math.floor(age/3600000)+' h old')
 if(Date.now()-checked>600000)parts.push('refresh overdue')
 span.textContent=parts.join(' · ')
 el.dataset.state=down?'down':(missing.length||age>3600000||Date.now()-checked>600000)?'stale':'ok'   // colours the dot (index.php)
}

// ---------- Congestion (api/congestion.php) ----------
// Word bands for "% extra travel time", always shown with the number.
const congBand=l=>l<10?['Light','#3fbf5a']:l<25?['Moderate','#fbb315']:l<45?['Heavy','#f18a59']:['Severe','#dc3c3d']
async function loadCongestion(){
 if(!HAS_TOMTOM)return
 try{
  const res=await fetch('api/congestion.php',{cache:'no-store',signal:AbortSignal.timeout(20000)})
  const d=await res.json();if(!res.ok)throw Error(d.error)
  cong=d
 }catch{cong=cong||{error:true}}
 renderCongestion();drawChart()
}
function renderCongestion(){
 const b=$('#statCong'), note=$('#statCongNote'), flow=$('#flow');flow.replaceChildren()
 if(!HAS_TOMTOM){b.textContent='—';note.textContent='Needs a TomTom key in api/config.php';add(flow,'p','Needs a TomTom key.',UI.empty);return}
 if(!cong||cong.error||!cong.latest){b.textContent='—';note.textContent=cong?.error?'Congestion data unavailable':'Measuring…';add(flow,'p',cong?.error?'Congestion data unavailable right now.':'Measuring…',UI.empty);return}
 const L_=cong.latest, [word,color]=congBand(L_.level)
 b.textContent=Math.round(L_.level)+'%';const em=add(b,'em',word,UI.badge);em.style.background=color
 note.textContent='Extra travel time on '+L_.measured+' major roads · '+hm(L_.at)
 const scale=Math.max(50,cong.peak?.level||0,L_.level)
 const row=(label,lvl,at,icon)=>{const r=add(flow,'div','',UI.frow),h=add(r,'div','',UI.frowHead),lb=add(h,'b','',UI.frowLabel);add(add(lb,'span','',UI.icoSm),'i','','bi bi-'+icon);lb.append(label);add(h,'span',Math.round(lvl)+'% · '+hm(at),UI.dim)
  const m=add(r,'div','',UI.meter);const f=add(m,'div','',UI.meterFill);f.style.cssText='width:'+Math.min(100,lvl/scale*100)+'%;background:'+congBand(lvl)[1]}
 if(cong.peak)row('Peak today',cong.peak.level,cong.peak.at,'graph-up-arrow')
 row('Current',L_.level,L_.at,'activity')
 const slow=[...L_.roads].sort((a,b)=>b.level-a.level).slice(0,3)
 const box=add(flow,'div','',UI.frow), sh=add(add(box,'div','',UI.frowHead),'b','',UI.frowLabel);add(add(sh,'span','',UI.icoSm),'i','','bi bi-hourglass-split');sh.append('Slowest right now')
 const ul=add(box,'ul','',UI.slowList)
 for(const r of slow){const li=add(ul,'li','',UI.slowItem);add(li,'span',r.name);add(li,'b',r.speed+' km/h'+(r.level>=1?' · +'+Math.round(r.level)+'%':''),'font-semibold')}
 if(!cong.history)add(flow,'small','Peak and history appear once MySQL is set up (sql/setup.sql).',UI.footnote)
}

// Line chart of the last 24 h. One series: no legend; hover shows the reading.
function drawChart(){
 const el=$('#chart');el.replaceChildren()
 const msg=t=>{const d=add(el,'div','',UI.msgbox);add(d,'p',t,UI.msg)}
 if(!HAS_TOMTOM)return msg('Needs a TomTom key in api/config.php.')
 if(!cong||cong.error)return msg(cong?.error?'Congestion data unavailable right now.':'Loading…')
 const hist=cong.history
 if(!hist)return msg('Live now: '+Math.round(cong.latest.level)+'%. The 24-hour history appears once MySQL is set up (sql/setup.sql).')
 if(hist.length<2)return msg('Collecting readings every '+cong.interval+' minutes ('+hist.length+' so far). The chart fills in over the day.')
 const W=el.clientWidth||300, H=el.clientHeight||150, pl=30, pr=8, pt=8, pb=20
 const end=Date.now(), start=end-864e5
 const pts=hist.map(h=>({t:Date.parse(h.at),v:h.level})).filter(p=>p.t>=start)
 const top=Math.max(10,Math.ceil(Math.max(...pts.map(p=>p.v))/10)*10)
 const x=t=>pl+(t-start)/(end-start)*(W-pl-pr), y=v=>pt+(1-v/top)*(H-pt-pb)
 const NS='http://www.w3.org/2000/svg', svg=document.createElementNS(NS,'svg')
 svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('class',UI.svg)
 svg.setAttribute('aria-label','Congestion over the last 24 hours, latest '+Math.round(pts.at(-1).v)+'%')
 const el_=(tag,attrs,cls)=>{const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(cls)e.setAttribute('class',CH[cls]);svg.append(e);return e}
 for(const v of [0,top/2,top]){el_('line',{x1:pl,x2:W-pr,y1:y(v),y2:y(v)},'gl');el_('text',{x:pl-6,y:y(v)+3.5,'text-anchor':'end'},'ax').textContent=v+'%'}
 // x ticks every 6 h on the Perth clock
 const six=216e5, first=Math.ceil((start+288e5)/six)*six-288e5
 for(let t=first;t<=end;t+=six)el_('text',{x:x(t),y:H-4,'text-anchor':'middle'},'ax').textContent=new Date(t).toLocaleTimeString('en-AU',{timeZone:'Australia/Perth',hour:'numeric'})
 // Break the line where readings are missing, rather than drawing through the gap.
 const gap=(cong.interval||15)*60000*2.5, runs=[[]]
 pts.forEach((p,i)=>{if(i&&p.t-pts[i-1].t>gap)runs.push([]);runs.at(-1).push(p)})
 for(const r of runs){
  if(r.length<2){el_('circle',{cx:x(r[0].t),cy:y(r[0].v),r:2.5},'pt');continue}
  const d=r.map((p,i)=>(i?'L':'M')+x(p.t).toFixed(1)+' '+y(p.v).toFixed(1)).join(' ')
  el_('path',{d:d+' L'+x(r.at(-1).t).toFixed(1)+' '+y(0)+' L'+x(r[0].t).toFixed(1)+' '+y(0)+' Z'},'ar')
  el_('path',{d},'ln')
 }
 const last=pts.at(-1);el_('circle',{cx:x(last.t),cy:y(last.v),r:4.5},'pt')
 // Hover: crosshair + tooltip on the nearest reading
 const xh=el_('line',{y1:pt,y2:H-pb},'xh'), dot=el_('circle',{r:4.5},'pt');xh.style.display=dot.style.display='none'
 const hit=el_('rect',{x:pl,y:0,width:W-pl-pr,height:H,fill:'transparent'})
 el.append(svg);const tip=add(el,'div','',UI.tip);tip.hidden=true
 hit.addEventListener('pointermove',e=>{
  const r=svg.getBoundingClientRect(), mx=(e.clientX-r.left)*W/r.width
  const p=pts.reduce((a,b)=>Math.abs(x(b.t)-mx)<Math.abs(x(a.t)-mx)?b:a)
  xh.setAttribute('x1',x(p.t));xh.setAttribute('x2',x(p.t));dot.setAttribute('cx',x(p.t));dot.setAttribute('cy',y(p.v))
  xh.style.display=dot.style.display='';tip.hidden=false
  tip.replaceChildren();add(tip,'b',Math.round(p.v)+'%','text-[13px]');tip.append(' · '+hm(p.t))
  tip.style.left=(x(p.t)/W*r.width)+'px';tip.style.top=(y(p.v)/H*r.height)+'px'
 })
 hit.addEventListener('pointerleave',()=>{xh.style.display=dot.style.display='none';tip.hidden=true})
}
addEventListener('resize',()=>{clearTimeout(drawChart.t);drawChart.t=setTimeout(drawChart,150)})

// ---------- Incident types: tall segmented bar, fixed colour per group ----------
const TYPE_GROUPS=[
 ['Road closed',['Road closed']],['Roadworks',['Roadworks']],['Traffic jam',['Traffic jam']],['Lane closed',['Lane closed']],
 ['Crashes',['Accident','Road Crash']],
 ['Hazards & damage',['Pothole / Road Surface Damage','Flooding','Debris / Trees / Lost Loads','Debris / Obstruction','Hazard','Bushfire','Dangerous conditions','Reduced Visibility (fog, smoke, dust over road)','Fog','Rain','Ice','Wind']],
]
function renderTypes(list){
 const el=$('#types');el.replaceChildren()
 if(!list.length)return add(el,'p','No reports',UI.empty)
 const counts=TYPE_GROUPS.map(()=>0);let other=0
 for(const r of list){const i=TYPE_GROUPS.findIndex(g=>g[1].includes(r.properties.IncidentTy));i<0?other++:counts[i]++}
 const parts=TYPE_GROUPS.map((g,i)=>({name:g[0],n:counts[i],color:'var(--s'+(i+1)+')',dark:i===3})).filter(p=>p.n)
 if(other)parts.push({name:'Other',n:other,color:'var(--other)'})
 const total=list.length, bar=add(el,'div','',UI.segBar);bar.setAttribute('role','img')
 bar.setAttribute('aria-label',parts.map(p=>p.name+' '+p.n).join(', '))
 for(const p of parts){
  const s=add(bar,'div',p.n/total>=.12?Math.round(p.n/total*100)+'%':'',UI.seg+(p.dark?' text-[#0b0b0b]':' text-white'));s.style.cssText='flex:'+p.n+';background:'+p.color;s.title=p.name+': '+p.n
 }
 const ul=add(el,'ul','',UI.typeList)
 for(const p of parts){const li=add(ul,'li','',UI.typeItem);add(li,'i','',UI.swatch).style.background=p.color;add(li,'span',p.name,'flex-1 truncate');add(li,'b',p.n,'font-semibold')}
}

// ---------- Main render ----------
function render(){
 const area=$('#area').value, term=placeChosen?'':$('#search').value.trim().toLowerCase()
 const match=r=>[r.properties.Road,r.properties.Location,r.properties.Suburb].join(' ').toLowerCase().includes(term)
 const filtered=rows.filter(match).filter(r=>!area||r.properties.Region===area)
 const shown=filtered.filter(r=>!mode||r.kind===mode||(mode===1&&r.kind===2))
 const allDown=missing.length>=(HAS_TOMTOM?4:3), dash=i=>allDown||(i===1&&missing.includes(1)&&missing.includes(2))||(i>2&&missing.includes(i))
 updateFeed()

 // Statistics
 const by=k=>filtered.filter(r=>k===1?r.kind<=2:r.kind===k).length
 $('#statInc').textContent=allDown?'—':filtered.length
 $('#statIncNote').textContent=['Main Roads '+by(1),HAS_TOMTOM?'TomTom '+by(4):'','Community '+by(3)].filter(Boolean).join(' · ')
 $('#statClosed').textContent=allDown?'—':filtered.filter(r=>r.status===0).length

 // Recent alerts: only sources with real start times (TomTom, community)
 const alerts=$('#alerts');alerts.replaceChildren()
 const timed=filtered.filter(r=>Number.isFinite(r.created)&&r.created<=Date.now()+6e4).sort((a,b)=>b.created-a.created).slice(0,5)
 if(!timed.length)add(alerts,'p',HAS_TOMTOM?'No timed alerts right now.':'Timed alerts come from TomTom and community reports.',UI.empty)
 for(const r of timed){
  const b=add(alerts,'button','',UI.alert);iconTile(b,r,'row-span-2')
  add(b,'strong',r.properties.IncidentTy||KINDS[r.kind],UI.alertTitle);add(b,'time',ago(r.created),UI.alertTime);add(b,'span',r.properties.Location||r.properties.Road,UI.alertText)
  b.onclick=()=>{mode=0;render();document.querySelector('#list [data-id="'+CSS.escape(r.id)+'"]')?.click()}
 }

 bars($('#hot'),countBy(shown,r=>r.properties.Road).filter(e=>e[1]>1),5,'No road has more than one report')
 renderTypes(shown)

 // Source tabs
 const nav=$('#tabs');nav.replaceChildren()
 KINDS.forEach((n,i)=>{
  if(i===2||(i===4&&!HAS_TOMTOM))return   // Main Roads incidents and restrictions share one tab
  const b=add(nav,'button',n,UI.tab);b.setAttribute('aria-pressed',i===mode)
  add(b,'span',dash(i)?'—':filtered.filter(r=>!i||r.kind===i||(i===1&&r.kind===2)).length,UI.tabCount)
  b.onclick=()=>{mode=i;render()}
 })

 // List + map
 const sort=$('#sort').value, road=(a,b)=>(a.properties.Road||'').localeCompare(b.properties.Road||'')
 const sorted=[...shown].sort(sort==='recent'?(a,b)=>(b.created||0)-(a.created||0)||a.status-b.status:sort==='road'?road:(a,b)=>a.status-b.status||road(a,b))
 $('#shown').textContent=shown.length?'· '+shown.length:''
 const list=$('#list');list.replaceChildren();byId.clear()
 const bounds=bbox(), ring=cssv('--ring'), feats=[]
 for(const r of sorted){
  const p=r.properties, s=STATUS[r.status]
  const card=add(list,'button','',UI.item);card.dataset.id=r.id
  iconTile(card,r,'row-span-4 self-start')
  const title=add(card,'strong',p.IncidentTy||KINDS[r.kind],UI.itemTitle)
  const label=p.ClosureTyp||p.TrafficCon||s.name
  if(label!==title.textContent){const chip=add(title,'span',label,UI.chip);chip.style.background=s.color}
  add(card,'p',p.Location||p.Road,UI.itemText)
  add(card,'p',(p.TrafficImp||'Impact not stated').trim(),UI.itemText)
  if(r.community){const m=add(card,'small','',UI.itemMeta);add(m,'span','Community · unverified',UI.src);m.append(' · '+ago(r.created))}
  else if(r.tomtom){const m=add(card,'small','',UI.itemMeta);add(m,'span','TomTom',UI.src);if(Number.isFinite(r.created))m.append(' · '+since(r.created))}
  else{const m=add(card,'small','',UI.itemMeta);add(m,'span','Main Roads WA',UI.src);m.append(' · '+[r.kind===1?'Incident':'Restriction',p.Suburb,p.Region].filter(Boolean).join(' · '))}
  if(!r.geometry?.coordinates){card.disabled=true;continue}
  byId.set(r.id,r);extend(bounds,r.geometry)
  // WebGL layers read their colours from the feature (see the 'rep-*' layers).
  feats.push({type:'Feature',geometry:r.geometry,properties:{id:r.id,color:s.color,tomtom:!!r.tomtom,community:!!r.community,
   fill:r.community?ring:s.color,stroke:r.community?s.color:ring}})
  card.onclick=()=>{selectCard(r.id,false);fitB(extend(bbox(),r.geometry),14);popAt(mid(r.geometry),reportPopup(r))
   if(innerWidth<=760)$('#map').scrollIntoView({block:'nearest'})}
 }
 onMap(()=>map.getSource('reports').setData({type:'FeatureCollection',features:feats}))
 if(!list.children.length)add(list,'p',dash(mode)?'Feed unavailable. Try refreshing.':'No matching reports in available feeds.',UI.empty)
 lastBounds=bounds

 // Only move the map when what is selected changes, not on an automatic refresh.
 const key=[area,mode,term].join('|')
 if(key!==fitKey&&checked){
  fitKey=key
  onMap(()=>validB(bounds)?fitB(bounds,area==='Metro'?11:8)
   :map.easeTo({center:area==='Metro'?[115.86,-31.95]:[122,-26],zoom:area==='Metro'?9:4,duration:800}))
 }
}
function reportPopup(r){
 const p=r.properties, pop=document.createElement('div')
 add(pop,'strong',p.IncidentTy||KINDS[r.kind],UI.popTitle);add(pop,'div',p.Location||p.Road)
 add(pop,'small',r.community?'Unverified community report · '+ago(r.created):r.tomtom?'TomTom · '+p.ClosureTyp:'Main Roads WA',UI.popNote)
 return pop
}
function selectCard(id,scroll){
 const list=$('#list');list.querySelectorAll('[aria-current]').forEach(e=>e.removeAttribute('aria-current'))
 const card=list.querySelector('[data-id="'+CSS.escape(id)+'"]');card?.setAttribute('aria-current','true');if(scroll)card?.scrollIntoView({block:'nearest'})
}

function syncRegions(){
 const sel=$('#area'), cur=sel.value
 const regions=[...new Set(rows.map(r=>r.properties.Region).filter(Boolean))].sort()
 sel.replaceChildren()
 add(sel,'option','All WA').value=''
 for(const r of new Set(['Metro',...regions,...(cur?[cur]:[])]))add(sel,'option',r==='Metro'?'Perth metro':r).value=r
 sel.value=cur
}

async function load(){
 if($('#refresh').disabled)return
 $('#refresh').disabled=true;$('#refresh').setAttribute('aria-busy','true');$('#refresh span').textContent='Checking…'
 const json=async(url,ms)=>{const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(ms)});const d=await res.json();if(!res.ok)throw Error(d.error);return d}
 const result=await Promise.allSettled([
  ...paths.map(async(path,i)=>{
   const data=await json('https://services2.arcgis.com/cHGEnmsJ165IBJRM/ArcGIS/rest/services/WebEoc_Road'+path+'/query?where=1%3D1&outFields=*&outSR=4326&f=geojson',15000)
   if(data.exceededTransferLimit||data.properties?.exceededTransferLimit)throw Error()
   return data.features.filter(f=>f.properties.publishExt==='Yes').map((f,j)=>({...f,kind:i+1,id:'m'+(f.properties.GlobalID||i+'-'+j),status:statusOf(f.properties)}))
  }),
  json('api/reports.php',10000).then(d=>d.reports.map(toFeature)),
  HAS_TOMTOM?json('api/tomtom.php?a=incidents',15000).then(d=>d.incidents.map(toTomTom)):Promise.resolve([])
 ])
 rows=[];missing=[];checked=Date.now()
 result.forEach((r,i)=>r.status==='fulfilled'?rows.push(...r.value):missing.push(i+1))
 // UpdateDate is the same on every Main Roads record: it is the feed's sync time, not a per-report time.
 const times=rows.map(r=>timestamp(r.properties.UpdateDate)).filter(Number.isFinite)
 feedTime=times.length?Math.max(...times):NaN
 syncRegions()
 $('#refresh').disabled=false;$('#refresh').removeAttribute('aria-busy');$('#refresh span').textContent='Refresh';render()
}

// ---------- Community accident reporting ----------
const form=$('#reportForm')
let pin=null
function toast(text){const t=$('#toast');t.textContent=text;t.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.hidden=true,5000)}
const pinText=ll=>{$('#locText').textContent='Pin placed at '+ll.lat.toFixed(5)+', '+ll.lng.toFixed(5);$('#loc').toggleAttribute('data-set',true)}
function setPin(ll){
 if(pin)pin.setLngLat(ll)
 else{
  const el=document.createElement('div');el.className=UI.pin;el.title='Drag to adjust'
  pin=new maplibregl.Marker({element:el,draggable:true}).setLngLat(ll).addTo(map)
  pin.on('dragend',()=>pinText(pin.getLngLat()))
 }
 pinText(pin.getLngLat())
}
function openReport(){
 if(!rform.hidden)closeRoute()
 form.hidden=false;document.body.dataset.picking='';$('#formMsg').textContent=''
 if(innerWidth<=760)$('#map').scrollIntoView({block:'start'})
 form.elements.type.focus()
}
function closeReport(){
 form.hidden=true;delete document.body.dataset.picking;form.reset()
 if(pin){pin.remove();pin=null}
 $('#locText').textContent='Tap the map to place the pin';$('#loc').toggleAttribute('data-set',false);$('#reportBtn').focus()
}
// One popup for the whole map. It does not close itself on a click: the click handler decides.
const popup=new maplibregl.Popup({closeOnClick:false,maxWidth:'280px',offset:12})
popup.on('close',clearSpeed)
function popAt(lngLat,content,offset=12){
 popup.remove();popup.setOffset(offset);popup.setLngLat(lngLat)
 typeof content==='string'?popup.setText(content):popup.setDOMContent(content)
 return popup.addTo(map)
}
const REP=['rep-pt','rep-dash','rep-line','rep-glow'], CLICKABLE=[...REP,'route-ends','route-line']
map.on('click',e=>{
 if(!form.hidden)return setPin(e.lngLat)
 const {x,y}=e.point, hits=map.queryRenderedFeatures([[x-6,y-6],[x+6,y+6]],{layers:CLICKABLE})
 const rep=hits.find(f=>REP.includes(f.layer.id)), rt=hits.find(f=>!REP.includes(f.layer.id))
 if(rep){const r=byId.get(rep.properties.id);if(r){selectCard(r.id,true);popAt(e.lngLat,reportPopup(r))}return}
 if(rt?.properties.role==='alt')return selectRoute(rt.properties.i)
 if(rt?.properties.label)return popAt(e.lngLat,rt.properties.label)
 if(popup.isOpen())return popup.remove()   // a click that only closes a popup does not start a speed lookup
 if(trafficOn)querySpeed(e.lngLat)
})
for(const id of CLICKABLE){map.on('mouseenter',id,()=>map.getCanvas().style.cursor='pointer');map.on('mouseleave',id,()=>map.getCanvas().style.cursor='')}
$('#reportBtn').onclick=()=>form.hidden?openReport():closeReport()
$('#closeReport').onclick=closeReport
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!form.hidden)closeReport();else if(!rform.hidden)closeRoute()})
$('#useLoc').onclick=()=>{
 if(!navigator.geolocation)return $('#formMsg').textContent='Your browser cannot share its location. Tap the map instead.'
 $('#locText').textContent='Finding your location…'
 navigator.geolocation.getCurrentPosition(p=>{const ll={lng:p.coords.longitude,lat:p.coords.latitude};setPin(ll);map.flyTo({center:ll,zoom:15})},
  ()=>{$('#locText').textContent=pin?'Pin placed':'Tap the map to place the pin';$('#formMsg').textContent='Location not available. Tap the map instead.'},{enableHighAccuracy:true,timeout:10000})
}
form.onsubmit=async e=>{
 e.preventDefault()
 const f=form.elements, msg=$('#formMsg')
 const missingField=!f.type.value?'Choose what happened.':!f.impact.value?'Say whether the road is blocked.':f.road.value.trim().length<2?'Enter the road name.'
  :f.description.value.trim().length<5?'Add a short description.':!pin?'Tap the map to place the pin where it happened.':''
 if(missingField)return msg.textContent=missingField
 const ll=pin.getLatLng(), btn=form.querySelector('[type=submit]')
 btn.disabled=true;btn.textContent='Sending…';msg.textContent=''
 try{
  const res=await fetch('api/reports.php',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(15000),
   body:JSON.stringify({type:f.type.value,impact:f.impact.value,road:f.road.value,description:f.description.value,lat:ll.lat,lng:ll.lng,website:f.website.value})})
  let data={};try{data=await res.json()}catch{}
  if(!res.ok)throw Error(data.error||'The report could not be sent ('+res.status+').')
  closeReport();toast('Report submitted. Thank you.')
  if(data.report){
   const r=toFeature(data.report)
   mode=3;$('#search').value='';if($('#area').value&&$('#area').value!==r.properties.Region)$('#area').value=r.properties.Region
   await load();document.querySelector('#list [data-id="'+r.id+'"]')?.click()
  }
 }catch(err){
  msg.textContent=err.name==='TypeError'||err.name==='TimeoutError'?'Could not reach the server. Community reports need the PHP server: open the app at http://localhost/traffic/.':err.message
 }finally{btn.disabled=false;btn.textContent='Submit report'}
}

// ---------- TomTom live traffic (through api/tomtom.php, which holds the key) ----------
let trafficOn=false, tileErrors=0
async function tomtom(query){
 const res=await fetch('api/tomtom.php?'+query,{signal:AbortSignal.timeout(20000)})
 let d={};try{d=await res.json()}catch{}
 if(!res.ok)throw Error(d.error||(res.status===404?'Live traffic needs the PHP server: open the app at http://localhost/traffic/.':'Live traffic is unavailable ('+res.status+').'))
 return d
}
function setTraffic(on){
 trafficOn=on;tileErrors=0
 onMap(()=>{if(on)map.getSource('traffic').setTiles([flowUrl()]);map.setLayoutProperty('traffic','visibility',on?'visible':'none')})
 $('#trafficBtn').setAttribute('aria-pressed',on);$('#trafficLegend').hidden=!on
 store.set('roadwatch-traffic',on?'1':'0')
}
$('#trafficBtn').onclick=()=>setTraffic(!trafficOn)
// Speed band: share of the road's free-flow speed, always shown with a word, not colour alone.
const band=r=>r>=.8?['Free flowing','#3fbf5a']:r>=.5?['Slow','#fbb315']:r>=.25?['Heavy','#f18a59']:['Very slow','#dc3c3d']
function clearSpeed(){onMap(()=>map.getSource('speed').setData(EMPTY))}
let speedAsk=0
async function querySpeed(ll){
 const ask=++speedAsk;popAt(ll,'Checking live speed…')
 try{
  // flowSegmentData counts zoom on 256 px tiles, one level above MapLibre's 512 px zoom.
  const d=await tomtom('a=flow&lat='+ll.lat.toFixed(6)+'&lon='+ll.lng.toFixed(6)+'&zoom='+(Math.round(map.getZoom())+1))
  if(ask!==speedAsk||!popup.isOpen())return
  const box=document.createElement('div');box.className=UI.speed
  if(d.roadClosure){add(box,'strong','Road closed',UI.speedTitle);add(box,'small','TomTom live traffic',UI.popNote)}
  else{
   const ratio=d.freeFlowSpeed?d.currentSpeed/d.freeFlowSpeed:1, [word,color]=band(ratio)
   add(box,'strong',word,UI.speedTitle)
   const big=add(box,'div');add(big,'span',d.currentSpeed+' km/h',UI.speedBig);big.append(' now')
   const m=add(box,'div','',UI.speedMeter);add(m,'div','',UI.meterFill).style.cssText='width:'+Math.min(100,ratio*100)+'%;background:'+color
   add(box,'div','Usually '+d.freeFlowSpeed+' km/h · '+Math.round(ratio*100)+'% of normal speed')
   if(d.currentTravelTime&&d.freeFlowTravelTime>0&&d.currentTravelTime>d.freeFlowTravelTime)
    add(box,'div','+'+Math.round(d.currentTravelTime-d.freeFlowTravelTime)+' s on this stretch')
   add(box,'small','TomTom live traffic'+(d.confidence!=null?' · confidence '+Math.round(d.confidence*100)+'%':''),UI.popNote)
   if(d.coordinates?.length>1)map.getSource('speed').setData({type:'Feature',properties:{color},
    geometry:{type:'LineString',coordinates:d.coordinates.map(([lat,lon])=>[lon,lat])}})
  }
  popup.setDOMContent(box)
 }catch(err){if(ask===speedAsk&&popup.isOpen())popup.setText(err.message)}
}

// ---------- Route planner ----------
const rform=$('#routeForm')
let routes=[], selRoute=0, myLoc=null
const fmtTime=s=>{const m=Math.round(s/60);return m<60?m+' min':Math.floor(m/60)+' h '+(m%60)+' min'}
function openRoute(){if(!form.hidden)closeReport();rform.hidden=false;$('#routeMsg').textContent='';rform.elements.from.focus()}
function closeRoute(){rform.hidden=true;$('#routeBtn').focus()}
$('#routeBtn').onclick=()=>rform.hidden?openRoute():closeRoute()
$('#closeRoute').onclick=closeRoute
rform.elements.from.oninput=()=>{myLoc=null}
$('#routeMyLoc').onclick=()=>{
 if(!navigator.geolocation)return $('#routeMsg').textContent='Your browser cannot share its location.'
 navigator.geolocation.getCurrentPosition(p=>{myLoc={lat:p.coords.latitude,lon:p.coords.longitude,name:'My location'};rform.elements.from.value='My location';$('#routeMsg').textContent=''},
  ()=>{$('#routeMsg').textContent='Location not available. Type a place instead.'},{enableHighAccuracy:true,timeout:10000})
}
// Reports within ~150 m of a route (flat-earth maths is fine at this scale).
function reportsNear(route){
 const k=Math.cos(-31.9*Math.PI/180)*111320, xy=([lat,lon])=>[lon*k,lat*110540]
 const pts=route.points.map(xy), near=[]
 const close=(px,py)=>{for(let i=1;i<pts.length;i++){const [ax,ay]=pts[i-1],[bx,by]=pts[i],dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy
  const t=l?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/l)):0, ex=ax+t*dx-px, ey=ay+t*dy-py;if(ex*ex+ey*ey<22500)return true}return false}
 for(const r of rows){
  if(!r.geometry)continue
  const g=r.geometry, coords=g.type==='Point'?[g.coordinates]:g.type==='LineString'?g.coordinates:g.type==='MultiLineString'?g.coordinates.flat():[]
  if(coords.some(([lon,lat])=>close(...xy([lat,lon]))))near.push(r)
 }
 return near
}
// Route points come as [lat,lon]; GeoJSON wants [lon,lat]. Colours and widths ride on each feature.
function drawRoutes(fit){
 const accent=cssv('--accent'), ll=pts=>pts.map(([a,b])=>[b,a]), feats=[]
 const line=(pts,props)=>feats.push({type:'Feature',geometry:{type:'LineString',coordinates:ll(pts)},properties:props})
 const dot=(p,props)=>feats.push({type:'Feature',geometry:{type:'Point',coordinates:[p[1],p[0]]},properties:props})
 routes.forEach((r,i)=>{if(i!==selRoute)line(r.points,{role:'alt',i,color:'#7b8794',w:5,o:.75,z:0})})
 const r=routes[selRoute]
 if(r){
  line(r.points,{role:'main',color:accent,w:6,o:1,z:1})
  for(const t of r.traffic){
   const seg=r.points.slice(t.from,t.to+1);if(!t.magnitude||seg.length<2)continue
   const color=t.magnitude>=3?'#dc3c3d':t.magnitude===2?'#f18a59':'#fbb315'
   const label=(t.category==='ROAD_CLOSURE'?'Road closure':t.category==='ROAD_WORK'?'Roadworks':'Traffic')+(t.delay?' · +'+fmtTime(t.delay):'')+(t.speed?' · '+t.speed+' km/h':'')
   line(seg,{role:'traffic',label,color,w:7,o:1,z:2})
  }
  dot(r.points[0],{label:'Start',fill:accent,stroke:'#fff'});dot(r.points.at(-1),{label:'Destination',fill:'#fff',stroke:accent})
 }
 onMap(()=>map.getSource('routes').setData({type:'FeatureCollection',features:feats}))
 if(fit&&r)fitB(extend(bbox(),{coordinates:ll(r.points)}),16)
}
function selectRoute(i){selRoute=i;drawRoutes(false);showRoutes()}
function showRoutes(){
 const box=$('#routeResults'), note=box.querySelector('[data-from]');box.replaceChildren();if(note)box.append(note)
 routes.forEach((r,i)=>{
  const b=add(box,'button','',UI.route);b.type='button';b.setAttribute('aria-pressed',i===selRoute)
  const t=add(b,'b',fmtTime(r.time),UI.routeTime);if(i===0)add(t,'span','Fastest',UI.routeTag)
  add(b,'span',(r.length/1000).toFixed(1)+' km',UI.routeLen)
  add(b,'p',r.delay>=60?'Includes '+fmtTime(r.delay)+' traffic delay':'No significant traffic delay',UI.routeText)
  const near=r.near
  add(b,'p',near.length?near.length+' report'+(near.length>1?'s':'')+' along this route':'No reports along this route',UI.routeText)
  if(near.length){const ul=add(b,'ul','',UI.routeList);near.slice(0,3).forEach(n=>add(ul,'li',(n.community?'Community: ':n.tomtom?'TomTom: ':'')+(n.properties.IncidentTy||KINDS[n.kind])+' · '+(n.properties.Road||'')));if(near.length>3)add(ul,'li','and '+(near.length-3)+' more')}
  b.onclick=()=>selectRoute(i)
 })
 const clear=add(box,'button','Clear route',UI.route);clear.type='button'
 clear.onclick=()=>{routes=[];drawRoutes(false);box.replaceChildren()}
}
rform.onsubmit=async e=>{
 e.preventDefault()
 const f=rform.elements, msg=$('#routeMsg'), btn=rform.querySelector('[type=submit]')
 if(f.from.value.trim().length<2||f.to.value.trim().length<2)return msg.textContent='Enter where you are starting and where you are going.'
 btn.disabled=true;btn.textContent='Finding routes…';msg.textContent=''
 try{
  const place=q=>tomtom('a=geocode&q='+encodeURIComponent(q))
  const [a,b]=await Promise.all([myLoc&&f.from.value==='My location'?myLoc:place(f.from.value.trim()),pickedTo&&f.to.value===pickedTo.name?pickedTo:place(f.to.value.trim())])
  const d=await tomtom('a=route&from='+a.lat.toFixed(6)+','+a.lon.toFixed(6)+'&to='+b.lat.toFixed(6)+','+b.lon.toFixed(6))
  routes=d.routes.map(r=>({...r,near:reportsNear(r)}));selRoute=0
  $('#routeResults').replaceChildren();add($('#routeResults'),'small','From '+a.name+' to '+b.name,UI.footnote).dataset.from=''
  drawRoutes(true);showRoutes()
  if(innerWidth<=760)$('#map').scrollIntoView({block:'start'})
 }catch(err){msg.textContent=err.message}
 finally{btn.disabled=false;btn.textContent='Find routes'}
}

// ---------- Search box suggestions, like a maps app: places (TomTom) and matching live reports ----------
const sInput=$('#search'), sBox=$('#suggest'), sCache=new Map()
let sItems=[], sActive=-1, sAsk=0, placeMarker=null, pickedTo=null
// Icon per kind of place (TomTom result type and POI category)
const placeIcon=p=>{
 const c=p.cat
 return /airport/.test(c)?'airplane-fill':/hospital|medical/.test(c)?'hospital-fill':/school|university|college|education/.test(c)?'mortarboard-fill'
  :/shop|mall|market|retail/.test(c)?'bag-fill':/station|railway|bus|transport|ferry/.test(c)?'train-front-fill':/park|garden|beach/.test(c)?'tree-fill'
  :/restaurant|cafe|food|pub|bar/.test(c)?'cup-hot-fill':/hotel|motel/.test(c)?'building':/fuel|petrol|gas/.test(c)?'fuel-pump-fill'
  :p.type==='Street'||p.type==='Cross Street'?'signpost-split-fill':p.type==='Geography'?'pin-map-fill':p.type==='POI'?'building-fill':'geo-alt-fill'
}
// Bold the part of the text that matches what was typed.
function mark(el,text,q){
 const i=q?text.toLowerCase().indexOf(q):-1
 if(i<0)return el.textContent=text
 el.append(text.slice(0,i));add(el,'b',text.slice(i,i+q.length),'font-bold');el.append(text.slice(i+q.length))
}
function openSuggest(open){
 sBox.hidden=!open;sInput.setAttribute('aria-expanded',open)
 if(!open){sActive=-1;sInput.removeAttribute('aria-activedescendant')}
}
function setActive(i){
 sItems.forEach((it,j)=>it.el.setAttribute('aria-selected',j===i))
 sActive=i;sInput.setAttribute('aria-activedescendant',sItems[i].el.id);sItems[i].el.scrollIntoView({block:'nearest'})
}
// places: array (results), [] (none), null (still loading or unavailable)
function drawSuggest(q,places,loading){
 sBox.replaceChildren();sItems=[];sActive=-1
 const term=q.toLowerCase()
 const reps=rows.filter(r=>r.geometry?.coordinates&&[r.properties.Road,r.properties.Location,r.properties.Suburb].join(' ').toLowerCase().includes(term))
  .sort((a,b)=>a.status-b.status).slice(0,4)
 const group=label=>{const g=add(sBox,'div','',UI.sGroup);g.setAttribute('role','group');g.setAttribute('aria-label',label);add(g,'div',label,UI.sHead).setAttribute('aria-hidden','true');return g}
 const option=(g,title,sub,pick,icon)=>{
  const o=add(g,'div','',UI.sOption);o.id='sg'+sItems.length;o.setAttribute('role','option');o.setAttribute('aria-selected','false')
  icon(o)
  const t=add(o,'span','',UI.sText);mark(add(t,'span','',UI.sTitle),title,term);if(sub)add(t,'span',sub,UI.sSub)
  o.onmousedown=e=>e.preventDefault()   // keep focus in the search box
  o.onclick=pick;sItems.push({el:o,pick})
 }
 if(HAS_TOMTOM){
  const g=group('Places')
  if(places?.length)places.forEach(p=>option(g,p.title,p.sub,()=>choosePlace(p),o=>add(add(o,'span','',UI.sIcon),'i','','bi bi-'+placeIcon(p))))
  else add(g,'div',loading?'Searching…':places?'No places found in WA':'Place search is unavailable right now',UI.sNote)
 }
 if(reps.length){
  const g=group('Live reports')
  reps.forEach(r=>option(g,r.properties.Location||r.properties.Road,[r.properties.IncidentTy||KINDS[r.kind],r.properties.ClosureTyp].filter(Boolean).join(' · '),()=>chooseReport(r),o=>iconTile(o,r,'')))
 }
 openSuggest(sBox.children.length>0)
}
function suggest(){
 const q=sInput.value.trim(), key=q.toLowerCase()
 clearTimeout(suggest.t)
 if(q.length<2)return openSuggest(false)
 if(!HAS_TOMTOM||sCache.has(key))return drawSuggest(q,sCache.get(key)??[],false)
 drawSuggest(q,null,true)
 const ask=++sAsk
 suggest.t=setTimeout(async()=>{   // wait for a pause in typing: each search counts towards the TomTom quota
  let places=null
  try{places=(await tomtom('a=suggest&q='+encodeURIComponent(q))).places;sCache.set(key,places)}catch{}
  if(ask===sAsk&&document.activeElement===sInput)drawSuggest(q,places,false)
 },250)
}
function clearPlace(){placeMarker?.remove()}
function choosePlace(p){
 placeChosen=p;sInput.value=p.title;openSuggest(false);render()   // a chosen place does not filter the report list
 const ll={lng:p.lon,lat:p.lat}
 if(!placeMarker){
  const el=document.createElement('div');el.className=UI.placePin;add(el,'i','','bi bi-geo-alt-fill')
  placeMarker=new maplibregl.Marker({element:el,anchor:'bottom'})
 }
 placeMarker.setLngLat(ll).addTo(map)
 if(p.box)map.fitBounds([[p.box[0],p.box[1]],[p.box[2],p.box[3]]],{padding:fitPad(),maxZoom:16,bearing:map.getBearing(),duration:1200})
 else map.flyTo({center:ll,zoom:16,duration:1200})
 const box=document.createElement('div');add(box,'strong',p.title,UI.popTitle);if(p.sub)add(box,'small',p.sub,UI.popNote)
 const row=add(box,'div','',UI.popActions)
 if(HAS_TOMTOM){
  const d=add(row,'button','',UI.popBtn);d.type='button';add(d,'i','','bi bi-signpost-2-fill');d.append('Directions')
  d.onclick=()=>{pickedTo={name:p.title,lat:p.lat,lon:p.lon};popup.remove();openRoute();rform.elements.to.value=p.title}
 }
 const rep=add(row,'button','',UI.popBtn);rep.type='button';add(rep,'i','','bi bi-plus-circle-fill');rep.append('Report here')
 rep.onclick=()=>{popup.remove();openReport();setPin(ll)}
 popAt(ll,box,[0,-36])
 if(innerWidth<=760)$('#map').scrollIntoView({block:'start'})
}
function chooseReport(r){
 placeChosen=null;sInput.value='';openSuggest(false);clearPlace();mode=0;render()
 document.querySelector('#list [data-id="'+CSS.escape(r.id)+'"]')?.click()
}
sInput.addEventListener('input',()=>{placeChosen=null;if(!sInput.value)clearPlace();render();suggest()})
sInput.addEventListener('focus',()=>{if(!placeChosen)suggest()})
sInput.addEventListener('blur',()=>setTimeout(()=>openSuggest(false),150))
sInput.addEventListener('keydown',e=>{
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault()
  if(sBox.hidden)return suggest()
  if(sItems.length)setActive((sActive+(e.key==='ArrowDown'?1:-1)+sItems.length)%sItems.length)
 }else if(e.key==='Enter'){
  e.preventDefault();(sItems[sActive]||sItems[0])?.pick()
 }else if(e.key==='Escape'&&!sBox.hidden){
  e.stopPropagation();openSuggest(false)
 }
})

// ---------- Collapsible left-hand cards: remember which ones are folded ----------
document.querySelectorAll('details[data-fold]').forEach(d=>{
 const key='roadwatch-fold-'+d.dataset.fold
 if(store.get(key)==='0')d.open=false
 d.addEventListener('toggle',()=>store.set(key,d.open?'1':'0'))
})

// ---------- Start ----------
applyBase()
if(!HAS_TOMTOM){$('#trafficBtn').hidden=true;$('#routeBtn').hidden=true}
else setTraffic(store.get('roadwatch-traffic')!=='0')
renderCongestion();drawChart()
$('#area').onchange=render;$('#sort').onchange=render
$('#refresh').onclick=()=>{load();loadCongestion()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-checked>300000){load();loadCongestion()}})
load();loadCongestion()
setInterval(()=>{if(!document.hidden){load();loadCongestion()}},300000);setInterval(updateFeed,30000)
