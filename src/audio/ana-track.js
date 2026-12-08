/**
 * Ana track adapter for Quiet Grid feedback core 0.4.1.
 *
 * The core owns the track lifecycle, music bus and fade in/out. This adapter
 * owns the Casing/Closing Argument transport, ported from Casing:
 *   Cache API bucket -> fetch -> decode + RMS calibration -> blob URL ->
 *   hidden <audio loop> -> MediaElementAudioSource -> calibration gain.
 *
 * No network happens until the core calls the loader, which only happens
 * after unlock + setAmbient(true).
 */

export const TRACK_CACHE = 'closing-argument-audio-v1';
export const TRACK_FALLBACK_MS = 4000;
export const TRACK_RETRY_MS = 10000;
export const TRACK_TARGET_RMS_DB = -19.5;
export const OUTPUT_TRIM = 3;
export const TRACK_FADE_IN = 1.8;
export const TRACK_FADE_OUT = 1.5;
/** Quiet Grid music bus is 0.2; Casing's old track gain went straight to master. */
export const TRACK_MUSIC_COMPENSATION = 5;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function audioContextStat(buffer) {
  let sum = 0;
  let count = 0;
  let peak = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let index = 0; index < data.length; index += 1) {
      const value = data[index];
      sum += value * value;
      count += 1;
      if (Math.abs(value) > peak) peak = Math.abs(value);
    }
  }
  return {
    rms: count > 0 ? Math.sqrt(sum / count) : 0,
    peak,
  };
}

export function createAnaLoader({
  cacheName = TRACK_CACHE,
  fetchRef,
  cachesRef,
  documentRef,
  now = Date.now,
  createObjectURL,
  revokeObjectURL,
} = {}) {
  let handle = null;
  let loading = null;
  let retryAt = 0;
  let destroyed = false;
  let state = {
    status: 'idle',
    cached: false,
    rms: 0,
    peak: 0,
    gain: 0,
    error: null,
  };

  function refs() {
    return {
      fetch: fetchRef ?? globalThis.fetch,
      caches: cachesRef ?? globalThis.caches,
      document: documentRef ?? globalThis.document,
      createObjectURL:
        createObjectURL ?? globalThis.URL?.createObjectURL?.bind(globalThis.URL),
      revokeObjectURL:
        revokeObjectURL ?? globalThis.URL?.revokeObjectURL?.bind(globalThis.URL),
    };
  }

  async function openCache(caches, name) {
    if (!caches || typeof caches.open !== 'function') return null;
    try {
      return await caches.open(name);
    } catch {
      return null;
    }
  }

  async function fetchAudio(urls, fetchApi) {
    let lastError = null;
    for (const url of urls) {
      try {
        const response = await fetchApi(url, { cache: 'no-store' });
        if (!response.ok) {
          lastError = new Error(`Track HTTP ${response.status}.`);
          continue;
        }
        return { url, response };
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError ?? new Error('Track fetch failed.');
  }

  async function load({ context, destination, config }) {
    if (destroyed) throw new Error('Ana loader was destroyed.');
    if (handle) return handle;
    if (now() < retryAt) throw new Error('Ana retry is delayed.');

    const { fetch: fetchApi, caches, document: doc, createObjectURL: makeUrl, revokeObjectURL: revokeUrl } =
      refs();
    if (typeof fetchApi !== 'function') throw new Error('fetch is unavailable.');
    if (!doc || typeof doc.createElement !== 'function') {
      throw new Error('document is unavailable.');
    }
    if (typeof makeUrl !== 'function' || typeof revokeUrl !== 'function') {
      throw new Error('Object URLs are unavailable.');
    }
    if (typeof context.decodeAudioData !== 'function') {
      throw new Error('decodeAudioData is unavailable.');
    }
    if (typeof context.createMediaElementSource !== 'function') {
      throw new Error('MediaElementAudioSourceNode is unavailable.');
    }
    if (typeof context.createGain !== 'function') {
      throw new Error('AudioContext.createGain is unavailable.');
    }

    const configUrl = typeof config?.url === 'string' ? config.url : null;
    if (!configUrl) throw new Error('Ana track URL is missing.');
    const urls = [configUrl, ...(config?.alternates ?? [])];
    const cache = await openCache(caches, config?.cacheName || cacheName);

    state.status = 'loading';
    let blob = null;
    let cached = false;
    try {
      if (cache) {
        const hit = await cache.match(configUrl);
        if (hit) {
          blob = await hit.blob();
          cached = true;
        }
      }
    } catch {
      // Runtime cache is optional; the network fetch still works.
    }

    let responseUrl = configUrl;
    if (!blob) {
      const fetched = await fetchAudio(urls, fetchApi);
      responseUrl = fetched.url;
      if (cache) {
        try {
          await cache.put(configUrl, fetched.response.clone());
          cached = true;
        } catch {
          // Quota/private mode must not block playback.
        }
      }
      blob = await fetched.response.blob();
    }

    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await context.decodeAudioData(arrayBuffer.slice(0));
    const stats = audioContextStat(decoded);
    if (!stats.rms) throw new Error('Track is silent.');

    const target = 10 ** (TRACK_TARGET_RMS_DB / 20);
    const musicTrim = OUTPUT_TRIM * (1 / TRACK_MUSIC_COMPENSATION);
    const gainValue = clamp(
      target / (stats.rms * musicTrim),
      0.005,
      10,
    );

    const audio = doc.createElement('audio');
    audio.loop = config?.loop !== false;
    audio.preload = 'auto';
    audio.playsInline = true;
    audio.setAttribute('aria-hidden', 'true');
    audio.style.display = 'none';
    if (doc.body && typeof doc.body.appendChild === 'function') {
      doc.body.appendChild(audio);
    }

    const source = context.createMediaElementSource(audio);
    const gain = context.createGain();
    gain.gain.value = gainValue;
    source.connect(gain);
    gain.connect(destination);

    const blobUrl = makeUrl(new Blob([arrayBuffer], { type: 'audio/mpeg' }));
    audio.src = blobUrl;
    audio.load();

    let disposed = false;
    const trackHandle = {
      cached,
      sourceUrl: responseUrl,
      gainValue,
      start() {
        if (disposed) return false;
        if (!audio.paused) return true;
        return audio.play();
      },
      stop() {
        if (disposed) return false;
        audio.pause();
        return true;
      },
      destroy() {
        if (disposed) return false;
        disposed = true;
        destroyed = true;
        try {
          audio.pause();
        } catch {
          // Removing a broken element must not throw.
        }
        try {
          audio.removeAttribute('src');
          audio.load();
        } catch {
          // Best effort.
        }
        try {
          audio.remove();
        } catch {
          // Best effort.
        }
        try {
          source.disconnect();
          gain.disconnect();
        } catch {
          // Already disconnected.
        }
        try {
          revokeUrl(blobUrl);
        } catch {
          // Best effort.
        }
        if (handle === trackHandle) handle = null;
        state.status = 'disposed';
      },
    };

    state = {
      status: 'ready',
      cached,
      rms: stats.rms,
      peak: stats.peak,
      gain: gainValue,
      error: null,
    };
    return trackHandle;
  }

  function loader(options) {
    if (loading) return loading;
    loading = load(options)
      .then((trackHandle) => {
        handle = trackHandle;
        loading = null;
        return trackHandle;
      })
      .catch((error) => {
        loading = null;
        retryAt = now() + TRACK_RETRY_MS;
        state = {
          ...state,
          status: 'error',
          error: error instanceof Error ? error.message : String(error),
        };
        throw error;
      });
    return loading;
  }

  loader.getState = () => ({ ...state, retryAt });
  return loader;
}

/** Removal plan helper: delete the runtime cache without touching settings. */
export async function removeAnaCache({ cachesRef } = {}) {
  const caches = cachesRef ?? globalThis.caches;
  if (!caches || typeof caches.delete !== 'function') return false;
  try {
    return await caches.delete(TRACK_CACHE);
  } catch {
    return false;
  }
}
