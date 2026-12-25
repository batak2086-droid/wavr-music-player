import React from 'react';
import { Play, Pause } from 'lucide-react';
import { Artwork } from './Artwork';

export function MediaCard({
  title,
  subtitle,
  artwork,
  tracks,
  gradient,
  round = false,
  badge = null,
  isPlaying = false,
  onClick,
  onPlay,
}) {
  return (
    <div
      className="media-card"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.();
        }
      }}
    >
      <div className={`media-card-art-wrap ${round ? 'round' : ''}`}>
        <Artwork src={artwork} alt={title} tracks={tracks} gradient={gradient} round={round} iconSize={40} />
        {badge && (
          <span className={`source-badge card-badge-corner ${badge === 'FULL' ? 'full' : 'preview'}`}>
            {badge}
          </span>
        )}
        {onPlay && (
          <button
            className={`card-play-fab ${isPlaying ? 'visible' : ''}`}
            aria-label={isPlaying ? `Pause ${title}` : `Play ${title}`}
            onClick={(e) => {
              e.stopPropagation();
              onPlay();
            }}
          >
            {isPlaying ? <Pause size={20} fill="#000" /> : <Play size={20} fill="#000" style={{ marginLeft: 2 }} />}
          </button>
        )}
      </div>
      <div style={{ minWidth: 0 }}>
        <div className="media-card-title">{title}</div>
        <div className="media-card-sub">{subtitle}</div>
      </div>
    </div>
  );
}
