// Change the cache version whenever a release changes.
const CACHE="tabinokiroku-phase1-v1";
const FILES=["./","./index.html","./manifest.webmanifest","./css/app.css","./js/app.js","./js/core/settings.js","./js/core/repository.js","./js/core/icons.js","./js/core/demo.js","./js/views/render.js","./js/views/globe.js","./assets/icon-192.png","./assets/icon-512.png","./assets/icon-maskable.png"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("tabinokiroku-phase1-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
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
