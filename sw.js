const CACHE_NAME = "sniper-erp-shell-v73";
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
const SUPABASE_MODULE = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1";
const SHELL_URL = new URL("./index.html", self.registration.scope).href;
const SCOPE_URL = new URL(self.registration.scope);

async function cacheResponse(cache, url, requestOptions) {
  try {
    const request = new Request(url, requestOptions || { cache: "reload" });
    const response = await fetch(request);
    if (!response.ok || response.type === "opaque") return false;
    await cache.put(request, response.clone());
    if (response.url && response.url !== request.url) {
      await cache.put(response.url, response.clone());
    }
    return true;
  } catch (error) {
    console.warn("SNIPER offline cache item skipped:", url, error);
    return false;
  }
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Cache shell files independently. A missing optional image must not cancel
    // installation of the worker and leave the app without an offline fallback.
    await Promise.all(APP_SHELL.map(path => {
      const url = new URL(path, self.registration.scope).href;
      return cacheResponse(cache, url);
    }));

    // index.html is essential: without it a navigation cannot open the app offline.
    const shellReady = await cache.match(SHELL_URL);
    if (!shellReady) {
      throw new Error("SNIPER app shell could not be cached; service worker install aborted.");
    }

    // The app loads the Supabase UMD bundle from jsDelivr. Cache it during installation
    // so the local app shell can execute when the phone has no internet.
    const moduleReady = await cacheResponse(cache, SUPABASE_MODULE, {
      mode: "cors",
      credentials: "omit",
      cache: "reload"
    });
    if (!moduleReady) {
      console.warn("SNIPER Supabase module was not cached; offline data features may be unavailable.");
    }

    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(key => key.startsWith("sniper-erp-shell-") && key !== CACHE_NAME)
        .map(key => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

async function cachedAppShell(cache) {
  return (await cache.match(SHELL_URL)) ||
    (await cache.match(new URL("./", self.registration.scope).href)) ||
    null;
}

function offlineFallbackResponse() {
  return new Response(
    '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SNIPER ERP</title><body style="margin:0;background:#070d17;color:#eef4fb;font:16px Tahoma,Arial;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px;box-sizing:border-box"><main><h2>تعذر فتح نسخة SNIPER المحفوظة</h2><p>افتح التطبيق مرة واحدة مع اتصال بالإنترنت لتثبيت النسخة المحلية، ثم أعد المحاولة دون اتصال.</p></main></body></html>',
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const isSupabaseModule = url.hostname === "cdn.jsdelivr.net" && url.pathname.startsWith("/npm/@supabase/supabase-js@2.120.1");
  const isOwnOrigin = url.origin === SCOPE_URL.origin;
  if (!isOwnOrigin && !isSupabaseModule) return;

  if (isSupabaseModule) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok && response.type !== "opaque") {
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        return Response.error();
      }
    })());
    return;
  }

  if (request.mode === "navigate" || url.pathname.endsWith("/index.html")) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const shell = await cachedAppShell(cache);
      // In an installed PWA, do not wait for a doomed network navigation when
      // the device already reports offline. Serve the cached shell immediately.
      if (self.navigator && self.navigator.onLine === false) {
        const exactOffline = await cache.match(request, { ignoreSearch: true });
        return exactOffline || shell || offlineFallbackResponse();
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      try {
        const response = await fetch(request, { signal: controller.signal });
        if (response.ok) {
          try {
            await cache.put(request, response.clone());
            if (response.headers.get("content-type")?.includes("text/html")) {
              await cache.put(SHELL_URL, response.clone());
            }
          } catch (cacheError) {
            console.warn("SNIPER navigation cache update skipped:", cacheError);
          }
          return response;
        }
        if (response.status < 500) return response;
      } catch (networkError) {
        // A slow or disconnected mobile network must not hold the launch screen.
      } finally {
        clearTimeout(timeout);
      }

      const exact = await cache.match(request, { ignoreSearch: true });
      return exact || shell || offlineFallbackResponse();
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && response.type !== "opaque") {
        await cache.put(request, response.clone());
      }
      return response;
    } catch (networkError) {
      return Response.error();
    }
  })());
});
