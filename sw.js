// Change the cache version whenever a release changes.
const CACHE="tabinokiroku-phase5-flat-v1";
const FILES=["./","./index.html","./manifest.webmanifest","./app.css","./app.js","./settings.js","./repository.js","./icons.js","./demo.js","./render.js","./globe.js","./icon-192.png","./icon-512.png","./icon-maskable.png","./geo-ui.js","./geodata.js","./region-map.js","./visits.js","./geo-index.json","./world-mask.png","./earth.jpg","./regions-africa.json","./regions-asia.json","./regions-europe.json","./regions-namerica.json","./regions-samerica.json","./regions-oceania.json","./regions-other.json","./trips-model.js","./trip-store.js","./photos.js","./trip-ui.js","./trip-controller.js","./planning-model.js","./planning-store.js","./planning-ui.js","./planning-controller.js","./collection-model.js","./collection-store.js","./collection-ui.js"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES.map(file=>new Request(file,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>(key.startsWith("tabinokiroku-phase1-")||key.startsWith("tabinokiroku-phase2-")||key.startsWith("tabinokiroku-phase3-")||key.startsWith("tabinokiroku-phase4-")||key.startsWith("tabinokiroku-phase5-"))&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=="GET"||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 // Never cache future authenticated API requests. Only the bundled static file allowlist.
 const known=FILES.some(file=>new URL(file,self.registration.scope).href===url.href);
 if(event.request.mode==="navigate"){
   event.respondWith(fetch(event.request).catch(()=>caches.match(new URL("./index.html",self.registration.scope).href)));
 }else if(known){
   event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));
 }
});
