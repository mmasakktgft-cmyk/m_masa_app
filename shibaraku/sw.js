// オフライン（電波の弱い場所）でも開けるよう、画面のファイルをキャッシュする。
// 通信できるときは常に最新を取りに行き、できないときと、2秒待っても届かないときはキャッシュを使う。
const CACHE = "shibaraku-v1";
const FILES = ["./", "./index.html", "./logic.js", "./art/sprites.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("shibaraku-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const cached = () => caches.match(req).then((r) => r || (req.mode === "navigate" ? caches.match("./index.html") : undefined));
  const net = fetch(req).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)));
    }
    return res;
  });
  const slow = new Promise((ok) => setTimeout(ok, 2000)).then(cached).then((r) => r || net);
  e.respondWith(Promise.race([net, slow]).catch(async () => (await cached()) || Response.error()));
});
