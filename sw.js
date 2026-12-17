const CACHE_NAME = "sniper-erp-shell-v46";
const APP_SHELL = [
  "./",
  "./index.html",
  "./guide.html",
  "./assets/sanad-digital-logo.svg",
  "./manifest.webmanifest",
  "./assets/sniper-logo.svg",
  "./assets/sniper-original-logo.webp",
  "./assets/sniper-wallpaper.svg",
  "./assets/sniper-icon.svg",
  "./assets/sniper-icon-192.png",
  "./assets/sniper-icon-512.png"
];
const SUPABASE_MODULE = "https://esm.sh/@supabase/supabase-js@2?bundle";
self.addEventListener("install", event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    try{await cache.add(SUPABASE_MODULE)}catch(error){console.warn("Optional Supabase module pre-cache skipped",error)}
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith("sniper-erp-shell-")&&key!==CACHE_NAME).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  const isSupabaseModule=url.hostname==="esm.sh";
  const isOwnOrigin=url.origin===self.location.origin;
  if(!isOwnOrigin&&!isSupabaseModule)return;
  if(isSupabaseModule){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE_NAME),cached=await cache.match(request);
      if(cached)return cached;
      const response=await fetch(request);
      if(response.ok&&response.type!=="opaque")await cache.put(request,response.clone());
      return response;
    })());
    return;
  }
  if(request.mode==="navigate"||url.pathname.endsWith("/index.html")){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE_NAME);
      try{
        const response=await fetch(request);
        if(response.ok)await cache.put(request,response.clone());
        return response;
      }catch(networkError){
        const exact=await cache.match(request);
        if(exact)return exact;
        const appShell=await cache.match("./index.html");
        return appShell||Response.error();
      }
    })());
    return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME),cached=await cache.match(request);
    if(cached)return cached;
    const response=await fetch(request);
    if(response.ok)await cache.put(request,response.clone());
    return response;
  })());
});
