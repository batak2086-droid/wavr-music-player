import React, { useEffect, useState, useCallback } from 'react';

/**
 * Lightweight, offline-safe, GPU-accelerated launch intro overlay for wavr.
 * Plays once per fresh app open (~1.45s) and cleanly unmounts itself.
 */
export function SplashIntro() {
  const [phase, setPhase] = useState('enter'); // 'enter' | 'exit' | 'done'

  const triggerExit = useCallback(() => {
    setPhase((p) => (p === 'enter' ? 'exit' : p));
  }, []);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setPhase('done');
      return undefined;
    }

    const exitTimer = window.setTimeout(triggerExit, 1080);
    const doneTimer = window.setTimeout(() => setPhase('done'), 1560);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [triggerExit]);

  if (phase === 'done') return null;

  return (
    <div
      className={`wavr-intro ${phase === 'exit' ? 'exiting' : ''}`}
      onClick={triggerExit}
      aria-hidden="true"
    >
      <div className="wavr-intro-aura" />
      <div className="wavr-intro-ring" />

      <div className="wavr-intro-core">
        <div className="wavr-intro-wordmark" data-text="wavr">
          wavr
        </div>

        <div className="wavr-intro-wave" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>
    </div>
  );
}
