import React, { useState } from 'react';
import {
  Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1,
  Volume2, Volume1, VolumeX, Heart, Mic2, ListMusic, Maximize2,
  PanelRight, Loader2, Home, Search,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { formatTime } from '../utils/format';
import { Artwork } from './Artwork';
import { triggerHaptic } from '../utils/platform';

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export function PlayerBar({
  route,
  dockCompact = false,
  onExpandDock,
  rightPanelMode,
  onToggleRightPanel,
  onToggleLyrics,
  onOpenFullscreen,
  onNavigateArtist,
  onNavigateAlbum,
  onNavigate,
  onCreatePlaylist,
}) {
  const {
    currentTrack, isPlaying, isLoading, currentTime, duration, buffered,
    volume, isMuted, shuffle, repeat, playbackRate, sleepRemaining,
    togglePlay, nextTrack, prevTrack, seek, setVolume, toggleMute,
    setPlaybackRate, toggleShuffle, cycleRepeat,
  } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();

  const [draggingSeek, setDraggingSeek] = useState(null);
  const displayTime = draggingSeek !== null ? draggingSeek : currentTime;
  const pct = duration > 0 ? Math.min(100, (displayTime / duration) * 100) : 0;
  const volPct = Math.round(volume * 100);
  const liked = currentTrack ? isLiked(currentTrack.id) : false;

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(playbackRate);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setPlaybackRate(next);
  };

  const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  const isLibraryView =
    route.view === 'library' ||
    route.view === 'liked' ||
    route.view === 'downloads' ||
    route.view === 'custom_playlist' ||
    route.view === 'api_playlist' ||
    route.view === 'recent';
  const isSearchView = route.view === 'search';
  const pillActiveIdx = isLibraryView ? 1 : 0;

  return (
    <>
      {/* Desktop Player Bar */}
      <footer className="player-bar" aria-label="Audio player">
        <div className="player-left">
          {currentTrack ? (
            <>
              <button className="player-art-btn" onClick={onOpenFullscreen} title="Expand player">
                <Artwork src={currentTrack.artworkSmall || currentTrack.artwork} alt={currentTrack.title} trackId={currentTrack.id} iconSize={22} />
              </button>
              <div className="player-track-meta">
                <span
                  className="player-track-title"
                  onClick={() =>
                    currentTrack.albumId
                      ? onNavigateAlbum?.(currentTrack.albumId)
                      : onOpenFullscreen?.()
                  }
                >
                  {currentTrack.title}
                </span>
                <span
                  className="player-track-artist"
                  onClick={() => currentTrack.artistId && onNavigateArtist?.(currentTrack.artistId)}
                >
                  {currentTrack.artist}
                </span>
              </div>
              <button
                className={`icon-btn ${liked ? 'active' : ''}`}
                onClick={() => toggleLike(currentTrack)}
                aria-label={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                style={{ marginLeft: 4 }}
              >
                <Heart size={16} fill={liked ? '#e3d5b8' : 'none'} />
              </button>
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#706b62', fontSize: 13 }}>
              <div className="player-art-btn" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ListMusic size={20} opacity={0.4} />
              </div>
              <span>Pick a song to start listening</span>
            </div>
          )}
        </div>

        <div className="player-center">
          <div className="player-controls">
            <button
              className={`ctrl-icon-btn ${shuffle ? 'active' : ''}`}
              onClick={toggleShuffle}
              title={`Shuffle: ${shuffle ? 'On' : 'Off'}`}
              aria-label="Toggle shuffle"
            >
              <Shuffle size={16} />
            </button>

            <button
              className="ctrl-icon-btn"
              onClick={prevTrack}
              disabled={!currentTrack}
              title="Previous"
              aria-label="Previous track"
            >
              <SkipBack size={18} fill="currentColor" />
            </button>

            <button
              className="ctrl-play-btn"
              onClick={togglePlay}
              disabled={!currentTrack}
              title={isPlaying ? 'Pause' : 'Play'}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isLoading ? (
                <Loader2 size={18} className="spin" />
              ) : isPlaying ? (
                <Pause size={18} fill="#12100d" />
              ) : (
                <Play size={18} fill="#12100d" style={{ marginLeft: 2 }} />
              )}
            </button>

            <button
              className="ctrl-icon-btn"
              onClick={() => nextTrack(false)}
              disabled={!currentTrack}
              title="Next"
              aria-label="Next track"
            >
              <SkipForward size={18} fill="currentColor" />
            </button>

            <button
              className={`ctrl-icon-btn ${repeat !== 'off' ? 'active' : ''}`}
              onClick={cycleRepeat}
              title={`Repeat: ${repeat}`}
              aria-label="Toggle repeat"
            >
              {repeat === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}
            </button>
          </div>

          <div className="progress-row">
            <span style={{ minWidth: 34, textAlign: 'right' }}>{formatTime(displayTime)}</span>
            <div className="slider-wrap">
              <div className="slider-track">
                <div className="slider-buffered" style={{ width: `${buffered}%` }} />
                <div className="slider-fill" style={{ width: `${pct}%` }} />
              </div>
              <div className="slider-thumb" style={{ left: `${pct}%` }} />
              <input
                type="range"
                className="slider-input"
                min={0}
                max={Math.max(duration, 1)}
                step={0.1}
                value={displayTime}
                disabled={!currentTrack}
                aria-label="Seek progress"
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setDraggingSeek(val);
                  seek(val);
                }}
                onMouseUp={() => setDraggingSeek(null)}
                onTouchEnd={() => setDraggingSeek(null)}
              />
            </div>
            <span style={{ minWidth: 34 }}>{formatTime(duration)}</span>
          </div>
        </div>

        <div className="player-right">
          {sleepRemaining > 0 && (
            <span className="source-badge full" style={{ fontSize: 10 }}>
              ZZZ {formatTime(sleepRemaining)}
            </span>
          )}
          <button
            className={`icon-btn ${route.view === 'lyrics' ? 'active' : ''}`}
            onClick={onToggleLyrics}
            title="Lyrics"
            aria-label="Show lyrics"
          >
            <Mic2 size={17} />
          </button>

          <button
            className={`icon-btn ${rightPanelMode === 'now_playing' ? 'active' : ''}`}
            onClick={() => onToggleRightPanel('now_playing')}
            title="Now Playing view"
            aria-label="Now playing view"
          >
            <PanelRight size={17} />
          </button>

          <button
            className={`icon-btn ${rightPanelMode === 'queue' ? 'active' : ''}`}
            onClick={() => onToggleRightPanel('queue')}
            title="Queue"
            aria-label="Show queue"
          >
            <ListMusic size={17} />
          </button>

          <button className="speed-btn" onClick={cycleSpeed} title="Playback speed">
            {playbackRate}x
          </button>

          <button className="icon-btn" onClick={toggleMute} title={isMuted ? 'Unmute' : 'Mute'} aria-label="Toggle mute">
            <VolumeIcon size={18} />
          </button>

          <div className="slider-wrap volume-wrap">
            <div className="slider-track">
              <div className="slider-fill" style={{ width: `${volPct}%` }} />
            </div>
            <div className="slider-thumb" style={{ left: `${volPct}%` }} />
            <input
              type="range"
              className="slider-input"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              aria-label="Volume"
              onChange={(e) => setVolume(e.target.value)}
            />
          </div>

          <button
            className="icon-btn"
            onClick={onOpenFullscreen}
            disabled={!currentTrack}
            title="Full screen"
            aria-label="Full screen player"
          >
            <Maximize2 size={16} />
          </button>
        </div>
      </footer>

      {/* Mobile Floating Glass Pill Mini-Player (morphs smoothly into center of dock on scroll!) */}
      {currentTrack && (
        <div
          className={`mobile-mini-player ${dockCompact ? 'compact' : ''}`}
          onClick={() => {
            if (dockCompact) onExpandDock?.();
            onOpenFullscreen?.();
          }}
        >
          <div className="mini-art-box">
            <Artwork src={currentTrack.artworkSmall || currentTrack.artwork} alt={currentTrack.title} trackId={currentTrack.id} iconSize={16} />
          </div>
          <div className="mini-meta">
            <div className="mini-title">{currentTrack.title}</div>
            <div className="mini-artist">{currentTrack.artist}</div>
          </div>
          <button
            className="icon-btn mini-play-btn"
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isLoading ? (
              <Loader2 size={18} className="spin" />
            ) : isPlaying ? (
              <Pause size={21} fill="#fff" color="#fff" />
            ) : (
              <Play size={21} fill="#fff" color="#fff" />
            )}
          </button>
          <button
            className="icon-btn mini-next-btn"
            onClick={(e) => {
              e.stopPropagation();
              nextTrack(false);
            }}
            aria-label="Next track"
          >
            <SkipForward size={21} fill="#fff" color="#fff" />
          </button>
          <div className="mobile-mini-progress">
            <div className="mobile-mini-progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {/* Exact Screenshot Bottom Navigation: [Home | Your Library] glass pill + separate Search circle */}
      <nav
        className={`mobile-bottom-nav exact-duo-nav ${dockCompact ? 'compact' : ''}`}
        aria-label="Mobile navigation"
      >
        <div
          className={`duo-pill-bar ${isSearchView ? 'dimmed' : ''}`}
          style={{ '--duo-idx': pillActiveIdx }}
        >
          <div className="duo-sliding-pill" aria-hidden="true" />

          <button
            type="button"
            className={`duo-tab-btn duo-home ${!isLibraryView && !isSearchView ? 'active' : ''}`}
            onClick={() => { triggerHaptic(); onExpandDock?.(); onNavigate({ view: 'home' }); }}
            aria-label="Home"
          >
            <Home size={22} fill={!isLibraryView && !isSearchView ? '#ffffff' : 'none'} strokeWidth={2.2} />
            <span className="duo-tab-label">Home</span>
          </button>

          <button
            type="button"
            className={`duo-tab-btn duo-library ${isLibraryView ? 'active' : ''}`}
            onClick={() => { triggerHaptic(); onExpandDock?.(); onNavigate({ view: 'library' }); }}
            aria-label="Your Library"
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="7" y="3" width="14" height="14" rx="2.5" fill={!isLibraryView ? 'none' : 'currentColor'} fillOpacity={isLibraryView ? '0.92' : '0'} />
              <path d="M15 7v5.2a1.7 1.7 0 1 1-1.2-1.6V7.8l3.2-.8v1.9" stroke={isLibraryView ? '#121316' : 'currentColor'} strokeWidth="1.7" />
              <path d="M3 8v10a3 3 0 0 0 3 3h10" />
            </svg>
            <span className="duo-tab-label">Your Library</span>
          </button>
        </div>

        <button
          type="button"
          className={`duo-search-orb ${isSearchView ? 'active' : ''}`}
          onClick={() => { triggerHaptic(); onExpandDock?.(); onNavigate({ view: 'search' }); }}
          aria-label="Search"
        >
          <Search size={24} strokeWidth={2.4} />
        </button>
      </nav>
    </>
  );
}
