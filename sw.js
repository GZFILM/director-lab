/* Director Lab service worker: the app opens with no internet, or with Wi-Fi that leads nowhere.
   Page: network first, but after 3 seconds the saved copy opens. Music, fonts and icons: saved copy first. */
const CACHE = "directorlab-v0.3.1", KEEP = [CACHE, "directorlab-fonts"];
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./music/suspense.mp3", "./music/comedy.mp3", "./music/quiet.mp3", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/alab-logo.png"];
const FONT = /^https:\/\/fonts\.(googleapis|gstatic)\.com$/;
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: "reload" }))))); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("directorlab-") && !KEEP.includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const find = r => caches.match(r, { ignoreVary: true });
/* only a real, full answer from our own address is saved: not an error, a sign-in page of a Wi-Fi network, or part of a file */
const good = res => res.status === 200 && res.type === "basic" && !res.redirected;
const save = (name, r, res) => { const cp = res.clone(); return caches.open(name).then(c => c.put(r, cp)).catch(() => {}); };
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  if (FONT.test(u.origin)) { e.respondWith(find(r).then(m => m || fetch(r).then(res => { if (res.ok || res.type === "opaque") e.waitUntil(save("directorlab-fonts", r, res)); return res; }))); return; }
  if (u.origin !== location.origin || u.searchParams.has("check")) return; /* ?check: the menu asks the site itself which version is live */
  if (/\.(mp3|png|jpg)$/.test(u.pathname)) {
    e.respondWith(find(r).then(m => m || fetch(r).then(res => { if (good(res)) e.waitUntil(save(CACHE, r, res)); return res; })));
    return;
  }
  const page = r.mode === "navigate";
  const net = fetch(r).then(res => { if (good(res)) e.waitUntil(save(CACHE, page ? "./" : r, res)); return res; });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const saved = await caches.match(page ? "./" : r, { ignoreVary: true, ignoreSearch: true });
    if (!saved) return net;
    return Promise.race([net.then(res => res.ok ? res : saved, () => saved), new Promise(ok => setTimeout(() => ok(saved), 3000))]);
  })());
});
