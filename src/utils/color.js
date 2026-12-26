const colorCache = new Map();

const FALLBACK_PALETTES = [
  '#1e3264',
  '#8d67ab',
  '#148a08',
  '#dc148c',
  '#e8115b',
  '#006450',
  '#503750',
  '#477d95',
  '#b02897',
  '#a56752',
  '#1d4d32',
  '#532888',
];

export function hashColor(str = '') {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return FALLBACK_PALETTES[Math.abs(hash) % FALLBACK_PALETTES.length];
}

export function extractDominantColor(imageUrl, fallbackKey = '') {
  if (!imageUrl) return Promise.resolve(hashColor(fallbackKey));
  if (colorCache.has(imageUrl)) return Promise.resolve(colorCache.get(imageUrl));

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const fallback = hashColor(fallbackKey || imageUrl);

    const timer = setTimeout(() => {
      colorCache.set(imageUrl, fallback);
      resolve(fallback);
    }, 3500);

    img.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        canvas.width = 24;
        canvas.height = 24;
        ctx.drawImage(img, 0, 0, 24, 24);
        const data = ctx.getImageData(0, 0, 24, 24).data;
        let r = 0, g = 0, b = 0, count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const alpha = data[i + 3];
          if (alpha < 128) continue;
          const pr = data[i], pg = data[i + 1], pb = data[i + 2];
          const max = Math.max(pr, pg, pb);
          const min = Math.min(pr, pg, pb);
          const lum = (pr * 0.299 + pg * 0.587 + pb * 0.114);
          if (lum < 25 || lum > 235) continue;
          const weight = 1 + (max - min) / 100;
          r += pr * weight;
          g += pg * weight;
          b += pb * weight;
          count += weight;
        }
        if (count === 0) {
          colorCache.set(imageUrl, fallback);
          resolve(fallback);
          return;
        }
        // Slightly darken overly bright colors for crisp white text contrast
        let fr = Math.round(r / count);
        let fg = Math.round(g / count);
        let fb = Math.round(b / count);
        const avgLum = fr * 0.299 + fg * 0.587 + fb * 0.114;
        if (avgLum > 155) {
          const scale = 135 / avgLum;
          fr = Math.round(fr * scale);
          fg = Math.round(fg * scale);
          fb = Math.round(fb * scale);
        }
        const rgb = `rgb(${fr}, ${fg}, ${fb})`;
        colorCache.set(imageUrl, rgb);
        resolve(rgb);
      } catch {
        colorCache.set(imageUrl, fallback);
        resolve(fallback);
      }
    };

    img.onerror = () => {
      clearTimeout(timer);
      colorCache.set(imageUrl, fallback);
      resolve(fallback);
    };

    img.src = imageUrl;
  });
}

const rgbCache = new Map();

function hexToRgbTuple(hex = '#e3d5b8') {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return `${r}, ${g}, ${b}`;
  }
  return '227, 213, 184';
}

export async function extractAdaptiveRgb(imageUrl, fallbackKey = '') {
  const cacheKey = imageUrl || fallbackKey || 'default';
  if (rgbCache.has(cacheKey)) return rgbCache.get(cacheKey);
  try {
    const col = await extractDominantColor(imageUrl, fallbackKey);
    const match = col.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i);
    if (match) {
      let r = Number(match[1]);
      let g = Number(match[2]);
      let b = Number(match[3]);
      // Slightly boost saturation so ambient glow feels alive against obsidian black
      const avg = (r + g + b) / 3;
      r = Math.max(0, Math.min(255, Math.round(avg + (r - avg) * 1.28)));
      g = Math.max(0, Math.min(255, Math.round(avg + (g - avg) * 1.28)));
      b = Math.max(0, Math.min(255, Math.round(avg + (b - avg) * 1.28)));
      const tuple = `${r}, ${g}, ${b}`;
      rgbCache.set(cacheKey, tuple);
      return tuple;
    }
    const tuple = hexToRgbTuple(col);
    rgbCache.set(cacheKey, tuple);
    return tuple;
  } catch {
    return '227, 213, 184';
  }
}

export const PLAYLIST_GRADIENTS = [
  'linear-gradient(135deg, #450af5 0%, #c4efd9 100%)',
  'linear-gradient(135deg, #1db954 0%, #191414 100%)',
  'linear-gradient(135deg, #e13300 0%, #f59b23 100%)',
  'linear-gradient(135deg, #dc148c 0%, #503750 100%)',
  'linear-gradient(135deg, #006450 0%, #1e3264 100%)',
  'linear-gradient(135deg, #8d67ab 0%, #e8115b 100%)',
  'linear-gradient(135deg, #477d95 0%, #0d73ec 100%)',
  'linear-gradient(135deg, #b49bc8 0%, #2d46b9 100%)',
];
