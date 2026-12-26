import React, { useEffect, useState } from 'react';
import { Music } from 'lucide-react';
import { hashColor } from '../utils/color';

export function Artwork({ src, alt = '', trackId = null, tracks = null, gradient = null, round = false, iconSize = 24, className = '' }) {
  const [stage, setStage] = useState(0); // 0 = primary src, 1 = /offline-art/<id>, 2 = music icon

  useEffect(() => {
    setStage(0);
  }, [src, trackId]);

  // 4-tile mosaic for custom playlists with 4+ tracks
  if (!src && Array.isArray(tracks) && tracks.length >= 4) {
    const imgs = tracks.slice(0, 4).map((t) => t.artworkSmall || t.artwork).filter(Boolean);
    if (imgs.length === 4) {
      return (
        <div className={`mosaic-cover ${className}`} style={{ borderRadius: round ? '50%' : undefined }}>
          {imgs.map((url, i) => (
            <img key={i} src={url} alt="" loading="lazy" />
          ))}
        </div>
      );
    }
  }

  const primarySrc = src || (Array.isArray(tracks) && tracks[0] ? tracks[0].artwork || tracks[0].artworkSmall : '');
  const offlineArtSrc = trackId ? `/offline-art/${encodeURIComponent(trackId)}` : null;
  const resolvedSrc =
    stage === 0 ? primarySrc : stage === 1 ? offlineArtSrc : '';

  if (resolvedSrc) {
    return (
      <img
        src={resolvedSrc}
        alt={alt}
        className={className}
        loading="lazy"
        onError={() => {
          if (stage === 0 && offlineArtSrc) setStage(1);
          else setStage(2);
        }}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          borderRadius: round ? '50%' : undefined,
        }}
      />
    );
  }

  return (
    <div
      className={className}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: gradient || hashColor(alt || 'music'),
        color: 'rgba(255,255,255,0.85)',
        borderRadius: round ? '50%' : undefined,
      }}
    >
      <Music size={iconSize} />
    </div>
  );
}
