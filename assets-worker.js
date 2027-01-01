// Install a complete revision before retiring the previous shell. Never cache the API.
const cacheName = "kaizen-web-auto-03";
const core = [
  "./",
  "index.html",
  "welcome.html",
  "providers.js",
  "auth-config.js",
  "study-sync.js",
  "insights-tag.js",
  "signin.js",
  "performance.html",
  "entry.css",
  "style.css",
  "ecosystem.css",
  "font.woff2",
  "manifest.webmanifest",
  "brand/flow.svg",
  "brand/favicon.svg",
  "brand/icon-192.png",
  "brand/icon-512.png",
  "brand/maskable-192.png",
  "brand/maskable-512.png",
  "medium/dusk.webp",
  "lite/dusk.webp",
  ..."account checkpoints clock common engine hub icons identity image-worker island learn main media paper reader sessions settings shell qr spotify spotify-config stats studio study wallpapers"
    .split(" ")
    .map((x) => x + ".js"),
  "pdf/pdf.min.mjs",
  "pdf/pdf.worker.min.mjs",
  "pdf/pdf_viewer.mjs",
  "pdf/pdf_viewer.css",
  "pdf/pdf-lib.min.js",
  "widget.html",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      let cache = await caches.open(cacheName);
      for (let i = 0; i < core.length; i += 5)
        await cache.addAll(
          core
            .slice(i, i + 5)
            .map((url) => new Request(url, { cache: "reload" })),
        );
      // Only switch after every file in this build has been stored. No page reload.
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (let key of await caches.keys())
        if (key.startsWith("kaizen-web-") && key !== cacheName)
          await caches.delete(key);
      await clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  let r = e.request;
  if (
    r.method !== "GET" ||
    !r.url.startsWith(self.registration.scope) ||
    r.headers.has("Range")
  )
    return;
  let path = r.url.slice(self.registration.scope.length).split("?")[0];
  if (path==="auth-config.js" || path==="firebase-settings.js") {
    e.respondWith((async()=>{
      const c=await caches.open(cacheName);
      try{
        const response=await fetch(r,{cache:"no-store"});
        if(response.ok && response.headers.get("Content-Type")?.includes("javascript")){
          await c.put("auth-config.js",response.clone()).catch(()=>{});
          return response;
        }
      }catch{}
      return await c.match("auth-config.js") || new Response("window.kaizenAuthConfig=null;",{headers:{"Content-Type":"application/javascript"}});
    })());
    return;
  }
  if (
    path &&
    !core.includes(path) &&
    !/^(brand\/|pdf\/|thumb\/|medium\/|lite\/|[a-z]+\.(jpg|webp)$)/.test(path)
  )
    return;
  e.respondWith(
    (async () => {
      let c = await caches.open(cacheName),
        old = await c.match(path || "./");
      if (old) return old;
      let res = await fetch(r);
      if (
        res.ok &&
        !res.redirected &&
        !res.headers.get("Cache-Control")?.includes("no-store")
      )
        await c.put(path || "./", res.clone()).catch(() => {});
      return res;
    })(),
  );
});
