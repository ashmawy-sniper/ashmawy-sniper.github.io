const CACHE="sniper-lite-shell-v1";
const SHELL=["./","./index.html","./manifest.webmanifest","../assets/sniper-logo.svg","../assets/sniper-icon-192.png","../assets/sniper-icon-512.png","../assets/sniper-wallpaper.svg"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
 const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);if(u.origin!==self.location.origin)return;
 if(r.mode==="navigate"){e.respondWith(fetch(r).then(x=>{const c=x.clone();caches.open(CACHE).then(k=>k.put("./index.html",c));return x;}).catch(()=>caches.match("./index.html")));return;}
 e.respondWith(caches.match(r).then(x=>x||fetch(r).then(y=>{if(y.ok){const c=y.clone();caches.open(CACHE).then(k=>k.put(r,c));}return y;})));
});