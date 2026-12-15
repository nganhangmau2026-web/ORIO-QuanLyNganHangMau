/**
 * ============================================================================
 *  SERVICE WORKER PWA (V4.2.1 ZERO-DATA-LOSS & 5-YEAR CACHE HYGIENE) — ORIO
 *  - Cập nhật V4.2.1: Nâng phiên bản cache lên v7, tách CORE_SHELL_ASSETS và
 *    thăm dò an toàn OPTIONAL_LOGO_ASSETS (.png / .jpg) kèm kiểm tra MIME
 *    "image/" để không bao giờ lưu nhầm trang HTML SPA fallback vào cache ảnh
 *  - Giữ nguyên cắt tỉa ASSET_CACHE tối đa 60 tệp (FIFO) sau 50–100 lần deploy
 *    Vercel trong 5 năm
 *  - Bảo toàn: KHÔNG gọi self.skipWaiting() cưỡng bức khi install — chờ người
 *    dùng bấm nút "Cập nhật mới" trên Header; tuyệt đối KHÔNG cache GAS API
 * ============================================================================
 */

const SHELL_CACHE = "orio-bloodbank-shell-v7";
const ASSET_CACHE = "orio-bloodbank-assets-v7";
const ACTIVE_CACHES = [SHELL_CACHE, ASSET_CACHE];
const MAX_ASSET_CACHE_ENTRIES = 60;
const CORE_SHELL_ASSETS = ["/", "/index.html", "/manifest.json"];
const OPTIONAL_LOGO_ASSETS = [
  "/orio-bloodbank-logo.png",
  "/orio-bloodbank-logo.jpg",
];

function laPhanHoiAnhHopLe(response) {
  if (!response || !response.ok || response.type !== "basic") return false;
  const ct = (response.headers.get("content-type") || "").toLowerCase();
  return ct.startsWith("image/");
}

function laDuongDanAnh(pathname) {
  return /\.(png|jpg|jpeg|webp|svg|ico)$/i.test(pathname || "");
}

async function trimCacheIfNeeded(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= maxEntries) return;
    const excess = keys.length - maxEntries;
    for (let i = 0; i < excess; i++) {
      await cache.delete(keys[i]);
    }
  } catch {
    // Bỏ qua nếu trình duyệt hạn chế quyền xóa cache
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then(async (cache) => {
        await cache.addAll(CORE_SHELL_ASSETS);
        await Promise.all(
          OPTIONAL_LOGO_ASSETS.map(async (logoPath) => {
            try {
              const res = await fetch(logoPath, { cache: "no-store" });
              if (laPhanHoiAnhHopLe(res)) {
                await cache.put(logoPath, res);
              }
            } catch {
              // Bỏ qua tệp ảnh không tồn tại trên server
            }
          })
        );
      })
      .catch(() => undefined)
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => !ACTIVE_CACHES.includes(k))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => trimCacheIfNeeded(ASSET_CACHE, MAX_ASSET_CACHE_ENTRIES))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 1. Điều hướng trang: Network-First (luôn cập nhật index.html khi có mạng)
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches
              .open(SHELL_CACHE)
              .then((c) => c.put("/index.html", copy))
              .catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match("/index.html"))
    );
    return;
  }

  // 2. Tài nguyên có content-hash của Vite (/assets/*): Cache-First + tự cắt tỉa > 60 mục
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.open(ASSET_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((networkRes) => {
            if (
              networkRes &&
              networkRes.status === 200 &&
              networkRes.type === "basic"
            ) {
              cache
                .put(req, networkRes.clone())
                .then(() =>
                  trimCacheIfNeeded(ASSET_CACHE, MAX_ASSET_CACHE_ENTRIES)
                )
                .catch(() => undefined);
            }
            return networkRes;
          });
        })
      )
    );
    return;
  }

  // 3. Các tệp tĩnh cùng nguồn khác (logo, manifest): Network-First + chặn cache nhầm HTML cho ảnh
  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (
          networkRes &&
          networkRes.status === 200 &&
          networkRes.type === "basic"
        ) {
          const hopLeDeCache = laDuongDanAnh(url.pathname)
            ? laPhanHoiAnhHopLe(networkRes)
            : true;
          if (hopLeDeCache) {
            const copy = networkRes.clone();
            caches
              .open(SHELL_CACHE)
              .then((c) => c.put(req, copy))
              .catch(() => undefined);
          }
        }
        return networkRes;
      })
      .catch(() => caches.match(req))
  );
});
