import { useEffect } from 'react';

// Smooth iOS-style rubber-band overscroll bounce on touch devices & mobile WebView!
export function useElasticBounce(scrollRef) {
  useEffect(() => {
    const el = scrollRef?.current;
    if (!el) return;

    let startY = 0;
    let pulling = false;
    let currentOffset = 0;

    const getInner = () => el.querySelector('.bounce-stage') || el.firstElementChild;

    const setOffset = (y, animate = false) => {
      const inner = getInner();
      if (!inner) return;
      inner.style.transition = animate
        ? 'transform 0.52s cubic-bezier(0.22, 1.28, 0.36, 1)'
        : 'none';
      inner.style.transform = y === 0 ? '' : `translate3d(0, ${y}px, 0)`;
      currentOffset = y;
    };

    const onTouchStart = (e) => {
      if (e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      pulling = false;
    };

    const onTouchMove = (e) => {
      if (e.touches.length !== 1) return;
      const y = e.touches[0].clientY;
      const dy = y - startY;
      const atTop = el.scrollTop <= 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;

      if (atTop && dy > 0) {
        pulling = true;
        // Damped rubber-band resistance (feels natural & bouncy!)
        const resistance = Math.min(72, Math.pow(dy, 0.78) * 1.4);
        setOffset(resistance, false);
      } else if (atBottom && dy < 0) {
        pulling = true;
        const resistance = -Math.min(72, Math.pow(-dy, 0.78) * 1.4);
        setOffset(resistance, false);
      } else if (pulling && currentOffset !== 0) {
        pulling = false;
        setOffset(0, true);
      }
    };

    const onTouchEnd = () => {
      if (pulling || currentOffset !== 0) {
        pulling = false;
        setOffset(0, true);
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [scrollRef]);
}
