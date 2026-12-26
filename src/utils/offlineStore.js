import { loadStore, saveStore } from './storage';

const CACHE_NAME = 'wavr-offline-audio-v1';
const META_KEY = 'offline_downloads';
const blobUrlCache = new Map();

export function getOfflineMeta() {
  return loadStore(META_KEY, []);
}

function setOfflineMeta(list) {
  saveStore(META_KEY, list);
}

async function cacheArtworkSilently(cache, track) {
  if (!track?.artwork) return;
  try {
    const res = await fetch(track.artwork);
    if (res.ok) {
      await cache.put(`/offline-art/${encodeURIComponent(track.id)}`, res);
    }
  } catch {
    // Non-critical
  }
}

export async function isTrackCachedOffline(trackId) {
  if (!trackId || typeof caches === 'undefined') return false;
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(`/offline-audio/${encodeURIComponent(trackId)}`);
    return Boolean(hit);
  } catch {
    return false;
  }
}

export async function saveTrackOffline(track, onProgress) {
  if (!track?.id || !track?.streamUrl) throw new Error('Track has no audio stream');
  if (typeof caches === 'undefined') throw new Error('Offline storage not supported here');

  const urlsToTry = [track.streamUrl, ...(track.fallbackStreamUrls || [])].filter(Boolean);
  let lastErr;

  for (const url of urlsToTry) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const contentType = res.headers.get('content-type') || 'audio/mp4';
      const totalBytes = Number(res.headers.get('content-length')) || 0;

      let blob;
      if (res.body && typeof res.body.getReader === 'function') {
        const reader = res.body.getReader();
        const chunks = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.byteLength;
          if (totalBytes > 0 && onProgress) {
            onProgress(Math.min(99, Math.round((received / totalBytes) * 100)));
          }
        }
        blob = new Blob(chunks, { type: contentType });
      } else {
        blob = await res.blob();
      }

      const cache = await caches.open(CACHE_NAME);
      const cacheKey = `/offline-audio/${encodeURIComponent(track.id)}`;
      await cache.put(
        cacheKey,
        new Response(blob, {
          status: 200,
          headers: {
            'Content-Type': blob.type || contentType,
            'Content-Length': String(blob.size),
          },
        })
      );

      // Also save cover art offline so artwork displays crisply in Airplane Mode!
      cacheArtworkSilently(cache, track);

      const existing = getOfflineMeta().filter((t) => t.id !== track.id);
      const entry = {
        ...track,
        downloadedAt: new Date().toISOString(),
        sizeBytes: blob.size,
      };
      const updated = [entry, ...existing];
      setOfflineMeta(updated);
      onProgress?.(100);
      return entry;
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr || new Error('Failed to download track inside app');
}

export async function getOfflineAudioUrl(trackId) {
  if (!trackId || typeof caches === 'undefined') return null;
  if (blobUrlCache.has(trackId)) return blobUrlCache.get(trackId);
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(`/offline-audio/${encodeURIComponent(trackId)}`);
    if (!hit) return null;
    const blob = await hit.blob();
    const url = URL.createObjectURL(blob);
    blobUrlCache.set(trackId, url);
    return url;
  } catch {
    return null;
  }
}

export async function removeTrackOffline(trackId) {
  if (blobUrlCache.has(trackId)) {
    try { URL.revokeObjectURL(blobUrlCache.get(trackId)); } catch {}
    blobUrlCache.delete(trackId);
  }
  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(CACHE_NAME);
      await cache.delete(`/offline-audio/${encodeURIComponent(trackId)}`);
      await cache.delete(`/offline-art/${encodeURIComponent(trackId)}`);
    }
  } catch {
    // Ignore
  }
  const updated = getOfflineMeta().filter((t) => t.id !== trackId);
  setOfflineMeta(updated);
  return updated;
}

export async function clearAllOfflineTracks() {
  for (const url of blobUrlCache.values()) {
    try { URL.revokeObjectURL(url); } catch {}
  }
  blobUrlCache.clear();
  try {
    if (typeof caches !== 'undefined') {
      await caches.delete(CACHE_NAME);
    }
  } catch {
    // Ignore
  }
  setOfflineMeta([]);
  return [];
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 100) return `${mb.toFixed(0)} MB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
