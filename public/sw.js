// Service worker: guarda os arquivos do simulador para funcionar sem internet.
// Páginas: rede primeiro (pega atualizações); demais arquivos: cache primeiro.
const CACHE = "gabutron-v1";

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["./", "./index.html"]).catch(() => {})));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
    guardarTudo().catch(() => {});
  })());
});

async function guardarTudo() {
  const r = await fetch("./arquivos.json", { cache: "no-store" });
  const { arquivos } = await r.json();
  const c = await caches.open(CACHE);
  await Promise.all(arquivos.map((a) => c.add(new Request(a, { cache: "reload" })).catch(() => {})));
}

self.addEventListener("message", (e) => {
  if (e.data === "guardar-tudo") {
    guardarTudo().then(async () => {
      for (const cl of await self.clients.matchAll()) cl.postMessage("guardado");
    }).catch(() => {});
  }
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((res) => {
      const copia = res.clone();
      caches.open(CACHE).then((c) => c.put("./", copia));
      return res;
    }).catch(() => caches.match("./").then((r) => r || caches.match("./index.html"))));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); }
    return res;
  })));
});
