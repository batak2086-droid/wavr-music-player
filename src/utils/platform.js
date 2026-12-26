export function isWavrApp() {
  if (typeof window === 'undefined') return false;
  if (window.WavrNative && typeof window.WavrNative.isApp === 'function') {
    try {
      return Boolean(window.WavrNative.isApp());
    } catch {
      return true;
    }
  }
  return typeof navigator !== 'undefined' && /wavrApp\//i.test(navigator.userAgent || '');
}

export function getAppVersion() {
  if (typeof window !== 'undefined' && window.WavrNative?.getVersion) {
    try {
      return window.WavrNative.getVersion();
    } catch {
      // Fallback
    }
  }
  const m = (typeof navigator !== 'undefined' ? navigator.userAgent : '').match(/wavrApp\/([\d.]+)/i);
  return m ? m[1] : null;
}

export function triggerHaptic() {
  try {
    if (window.WavrNative?.haptic) {
      window.WavrNative.haptic();
    } else if (navigator?.vibrate) {
      navigator.vibrate(12);
    }
  } catch {
    // Ignore
  }
}

export function reloadLatestApp() {
  try {
    if (window.WavrNative?.clearCacheAndReload) {
      window.WavrNative.clearCacheAndReload();
      return;
    }
  } catch {
    // Fallback
  }
  window.location.reload();
}
