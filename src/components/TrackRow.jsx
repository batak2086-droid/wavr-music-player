import React from 'react';
import { Play, Pause, Heart, MoreHorizontal } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { formatTime, formatCount, formatDateShort } from '../utils/format';
import { Artwork } from './Artwork';
import { Equalizer } from './Equalizer';

export function TrackRow({
  track,
  index,
  list,
  contextName = '',
  compact = false,
  showAddedDate = false,
  playlistId = null,
  onOpenMenu,
  onNavigateArtist,
  onNavigateAlbum,
}) {
  const { currentTrack, isPlaying, playTrack } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();

  const isCurrent = currentTrack?.id === track.id;
  const liked = isLiked(track.id);

  const handlePlay = () => playTrack(track, list, contextName);

  return (
    <div
      className={`track-row ${compact ? 'compact' : ''} ${isCurrent ? 'active' : ''}`}
      onClick={handlePlay}
      onContextMenu={(e) => {
        e.preventDefault();
        onOpenMenu?.(e, track, playlistId);
      }}
    >
      <div className="track-index-cell">
        {isCurrent ? (
          <span className="row-eq">
            <Equalizer paused={!isPlaying} />
          </span>
        ) : (
          <span className="row-index-num">{index + 1}</span>
        )}
        <span className="row-play-icon">
          {isCurrent && isPlaying ? <Pause size={15} fill="#fff" /> : <Play size={15} fill="#fff" />}
        </span>
      </div>

      <div className="track-main-cell">
        <div className="track-thumb">
          <Artwork src={track.artworkSmall || track.artwork} alt={track.title} trackId={track.id} iconSize={18} />
        </div>
        <div className="track-titles">
          <div className="track-title-line">
            <span className={`track-title ${isCurrent ? 'playing' : ''}`}>{track.title}</span>
          </div>
          <div className="track-artist-line">
            {track.explicit && <span className="explicit-tag">E</span>}
            <span
              className="track-artist-link"
              onClick={(e) => {
                if (track.artistId && onNavigateArtist) {
                  e.stopPropagation();
                  onNavigateArtist(track.artistId);
                }
              }}
            >
              {track.artist}
            </span>
          </div>
        </div>
      </div>

      {!compact && (
        <div
          className="track-album-cell"
          onClick={(e) => {
            if (track.albumId && onNavigateAlbum) {
              e.stopPropagation();
              onNavigateAlbum(track.albumId);
            }
          }}
        >
          {track.album}
        </div>
      )}

      {!compact && (
        <div className="track-meta-cell track-col-meta">
          {showAddedDate
            ? formatDateShort(track.addedAt || track.playedAt)
            : track.playCount !== null
            ? formatCount(track.playCount)
            : track.genre || '—'}
        </div>
      )}

      <div className="track-right-cell">
        <button
          className={`row-action-btn ${liked ? 'liked' : ''}`}
          aria-label={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
          onClick={(e) => {
            e.stopPropagation();
            toggleLike(track);
          }}
        >
          <Heart size={15} fill={liked ? '#e3d5b8' : 'none'} />
        </button>
        <span style={{ minWidth: 36, textAlign: 'right' }}>
          {formatTime(track.duration)}
        </span>
        <button
          className="row-action-btn"
          aria-label="More options"
          onClick={(e) => {
            e.stopPropagation();
            onOpenMenu?.(e, track, playlistId);
          }}
        >
          <MoreHorizontal size={16} />
        </button>
      </div>
    </div>
  );
}
