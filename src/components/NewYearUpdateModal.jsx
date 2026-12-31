import React, { useEffect, useState } from 'react';
import { Sparkles, Download, X, CheckCircle2, ArrowRight } from 'lucide-react';
import { isWavrApp, getAppVersion, triggerHaptic } from '../utils/platform';

const LATEST_VERSION = '2.8.0';
const DOWNLOAD_URL =
  'https://github.com/batak2086-droid/wavr-music-player/releases/download/v2.8.0/wavr-v2.8.apk';

function parseVer(v) {
  return String(v || '0.0.0')
    .trim()
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
}

export function isVersionOlder(current, target = LATEST_VERSION) {
  const a = parseVer(current);
  const b = parseVer(target);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i++) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av < bv) return true;
    if (av > bv) return false;
  }
  return false;
}

export function shouldShowNewYearUpdate() {
  if (!isWavrApp()) return false;
  const ver = getAppVersion();
  if (!ver) return false;
  return isVersionOlder(ver, LATEST_VERSION);
}

export function NewYearUpdateModal({ onOpenChange }) {
  const [open, setOpen] = useState(false);
  const [currentVersion, setCurrentVersion] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const ver = getAppVersion();
    const needsUpdate = shouldShowNewYearUpdate();
    if (ver) setCurrentVersion(ver);

    // Expose a tiny helper so the popup can be previewed if needed
    window.openWavrUpdatePopup = () => {
      setCurrentVersion(getAppVersion() || '2.7.0');
      setOpen(true);
    };

    if (!needsUpdate) {
      return () => {
        delete window.openWavrUpdatePopup;
      };
    }

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => {
      setOpen(true);
      triggerHaptic();
    }, prefersReduced ? 120 : 1620);

    return () => {
      window.clearTimeout(timer);
      delete window.openWavrUpdatePopup;
    };
  }, []);

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  useEffect(() => {
    window.closeWavrUpdatePopup = () => setOpen(false);
    return () => {
      delete window.closeWavrUpdatePopup;
    };
  }, []);

  if (!open) return null;

  const handleClose = () => {
    triggerHaptic();
    setOpen(false);
  };

  const handleUpdate = () => {
    triggerHaptic();
  };

  return (
    <div className="modal-overlay ny-update-overlay" onClick={handleClose}>
      <div
        className="modal-card ny-update-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="New Year Update v2.8.0"
      >
        <div className="ny-sparkles" aria-hidden="true">
          <i /><i /><i /><i /><i /><i />
        </div>

        <button className="icon-btn ny-close-btn" onClick={handleClose} aria-label="Close update popup">
          <X size={18} />
        </button>

        <div className="ny-badge">
          <Sparkles size={13} />
          <span>NEW YEAR UPDATE • v{LATEST_VERSION}</span>
        </div>

        <h2 className="ny-title">Happy New Year 2027!</h2>
        <p className="ny-sub">
          New Year par <strong>wavr v2.8</strong> update kar lijiye — kal subah naye saal ke saath aur bhi smooth &amp; bug-free music experience paayein!
        </p>

        <div className="ny-version-pill">
          <span>v{currentVersion || '2.7.0'}</span>
          <ArrowRight size={14} />
          <strong>v{LATEST_VERSION}</strong>
        </div>

        <ul className="ny-highlights">
          <li>
            <CheckCircle2 size={15} />
            <span>Stuck lock-screen notification glitch fixed</span>
          </li>
          <li>
            <CheckCircle2 size={15} />
            <span>App Recents se hatate hi music &amp; bar auto-clear</span>
          </li>
          <li>
            <CheckCircle2 size={15} />
            <span>Faster music loading &amp; 0-lag animations</span>
          </li>
          <li>
            <CheckCircle2 size={15} />
            <span>Jam Together live sync &amp; Sleep Fade-Out</span>
          </li>
        </ul>

        <div className="ny-actions">
          <a
            href={DOWNLOAD_URL}
            download="wavr-v2.8.apk"
            className="ny-update-btn"
            onClick={handleUpdate}
          >
            <Download size={17} />
            <span>Update Now (v2.8)</span>
          </a>
          <button type="button" className="ny-later-btn" onClick={handleClose}>
            Later
          </button>
        </div>

        <div className="ny-credit">
          Made with <span aria-label="love">❤️</span> <strong>Harsh Tiwari</strong>
        </div>
      </div>
    </div>
  );
}
