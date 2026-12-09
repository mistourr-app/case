/* Closing Argument service worker template. The build replaces both placeholders. */

const BUILD_ID = '461473c96a';
const CACHE = `closing-argument-${BUILD_ID}`;
const PRECACHE = ["CREDITS.md","assets/icons/apple-touch-icon.png","assets/icons/favicon.svg","assets/icons/icon-192.png","assets/icons/icon-512.png","assets/icons/icon-maskable-512.png","index.html","manifest.webmanifest","src/app.js","src/audio/ana-track.js","src/audio/feedback-kit.js","src/engine/brand.js","src/engine/cases.js","src/engine/clue-text.js","src/engine/constants.js","src/engine/deduction.js","src/engine/game.js","src/engine/generator.js","src/engine/levels.js","src/engine/puzzle.js","src/engine/rng.js","src/engine/themes.js","src/main.js","src/storage/save.js","src/storage/settings.js","src/styles/base.css","src/styles/board.css","src/styles/case.css","src/styles/home.css","src/styles/layout.css","src/styles/pause.css","src/styles/vendor/quiet-grid/fonts/InterVariable.woff2","src/styles/vendor/quiet-grid/fonts/JetBrainsMono-Bold.woff2","src/styles/vendor/quiet-grid/fonts/JetBrainsMono-Medium.woff2","src/styles/vendor/quiet-grid/fonts/JetBrainsMono-Regular.woff2","src/styles/vendor/quiet-grid/quiet-grid-feedback.js","src/styles/vendor/quiet-grid/quiet-grid.css","src/styles/vendor/quiet-grid/quiet-grid.js","src/styles/vendor/quiet-grid/theme-sweeper-case-dark.css","src/styles/vendor/quiet-grid/theme-sweeper-case.css","src/ui/board.js","src/ui/case-file.js","src/ui/found-badges.js","src/ui/home.js","src/ui/icons.js","src/ui/pause.js"];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        // A unique query bypasses the old SW's cache-first handler, so a new
        // cache can never be seeded with stale JS/CSS.
        cache.addAll(
          PRECACHE.map(
            (url) => new Request(`${url}?sw=${BUILD_ID}`, { cache: 'reload' }),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('closing-argument-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(new URL('./index.html', self.location).href, {
          ignoreSearch: true,
        }),
      ),
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request);
    }),
  );
});
