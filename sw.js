/* Closing Argument service worker template. The build replaces both placeholders.
 *
 * Update policy: network-first for everything same-origin. A cache is only a
 * fallback for offline use. Cache-first caused a known failure mode where new
 * HTML ran against old JS from the previous build; the game then generated the
 * same case forever. Network-first makes that impossible while online.
 *
 * When an update replaces an old cache, controlled windows are navigated to the
 * new build. Without that, an installed PWA can stay on old JS for days.
 */

const BUILD_ID = '9f0ddb8ce0';
const CACHE = `closing-argument-${BUILD_ID}`;
const PRECACHE = ["CREDITS.md","assets/icons/apple-touch-icon.png","assets/icons/favicon.svg","assets/icons/icon-192.png","assets/icons/icon-512.png","assets/icons/icon-maskable-512.png","index.html","manifest.webmanifest","src/app.js","src/audio/ana-track.js","src/audio/feedback-kit.js","src/build.js","src/engine/brand.js","src/engine/case-content.js","src/engine/case-content.ru.js","src/engine/cases.js","src/engine/clue-text.js","src/engine/clue-text.ru.js","src/engine/constants.js","src/engine/deduction.js","src/engine/game.js","src/engine/generator.js","src/engine/levels.js","src/engine/puzzle.js","src/engine/rng.js","src/engine/themes.js","src/i18n/en.js","src/i18n/index.js","src/i18n/ru.js","src/main.js","src/storage/save.js","src/storage/settings.js","src/styles/base.css","src/styles/board.css","src/styles/case.css","src/styles/layout.css","src/styles/vendor/quiet-grid/fonts/InterVariable-Cyrillic.woff2","src/styles/vendor/quiet-grid/fonts/InterVariable.woff2","src/styles/vendor/quiet-grid/fonts/JetBrainsMono-Bold-Cyrillic.woff2","src/styles/vendor/quiet-grid/fonts/JetBrainsMono-Bold.woff2","src/styles/vendor/quiet-grid/fonts/JetBrainsMono-Medium-Cyrillic.woff2","src/styles/vendor/quiet-grid/fonts/JetBrainsMono-Medium.woff2","src/styles/vendor/quiet-grid/fonts/JetBrainsMono-Regular-Cyrillic.woff2","src/styles/vendor/quiet-grid/fonts/JetBrainsMono-Regular.woff2","src/styles/vendor/quiet-grid/quiet-grid-feedback.js","src/styles/vendor/quiet-grid/quiet-grid.css","src/styles/vendor/quiet-grid/quiet-grid.js","src/styles/vendor/quiet-grid/theme-sweeper-case-dark.css","src/styles/vendor/quiet-grid/theme-sweeper-case.css","src/ui/board.js","src/ui/case-file.js","src/ui/found-badges.js","src/ui/home.js","src/ui/icons.js","src/ui/pause.js"];
const PRECACHE_PATHS = new Set(
  PRECACHE.map((relative) => new URL(relative, self.location).pathname),
);

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Fetch each entry separately: one flaky asset must not block the update.
      await Promise.all(
        PRECACHE.map(async (url) => {
          try {
            await cache.add(
              new Request(`${url}?sw=${BUILD_ID}`, { cache: 'reload' }),
            );
          } catch (error) {
            /* A missing optional asset is not worth pinning the old worker. */
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const stale = keys.filter(
        (key) => key.startsWith('closing-argument-') && key !== CACHE,
      );
      await Promise.all(stale.map((key) => caches.delete(key)));
      await self.clients.claim();
      // First install has no previous cache; an update does. Reload those
      // windows so they cannot keep executing the previous build's JS.
      if (stale.length > 0) {
        const windows = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        await Promise.all(
          windows.map(async (client) => {
            try {
              await client.navigate(client.url);
            } catch (error) {
              /* Safari can refuse while a dialog is open; next open recovers. */
            }
          }),
        );
      }
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

async function networkFirst(request, { fallbackUrl = null, cacheable = true } = {}) {
  try {
    // Revalidate HTTP cache entries as well, so a 10-minute max-age cannot
    // pair a new service worker with old JS.
    const response = await fetch(request, { cache: 'no-cache' });
    if (cacheable && response && response.ok && response.type === 'basic') {
      const cache = await caches.open(CACHE);
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (fallbackUrl) {
      const fallback = await caches.match(fallbackUrl, { ignoreSearch: true });
      if (fallback) return fallback;
    }
    throw error;
  }
}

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
      networkFirst(request, {
        fallbackUrl: new URL('./index.html', self.location).href,
        // The shell is precached as index.html; do not add page URLs with
        // debug/query strings to the cache.
        cacheable: false,
      }),
    );
    return;
  }

  // Only the shell and the version file are worth caching. Audio and other
  // media fall through to the network instead of bloating the offline cache.
  const cacheable =
    PRECACHE_PATHS.has(url.pathname) || url.pathname.endsWith('/version.json');
  event.respondWith(networkFirst(request, { cacheable }));
});
