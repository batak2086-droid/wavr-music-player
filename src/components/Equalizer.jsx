import React from 'react';

export function Equalizer({ paused = false, size = 14 }) {
  return (
    <span
      className={`eq-bars ${paused ? 'paused' : ''}`}
      style={{ height: size, width: size }}
      aria-label={paused ? 'Paused' : 'Playing'}
    >
      <span />
      <span />
      <span />
    </span>
  );
}
