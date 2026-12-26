import React, { useState, useRef } from 'react';
import {
  Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1,
  Volume2, Volume1, VolumeX, Heart, Mic2, ListMusic, Maximize2,
  PanelRight, Loader2, Home, Search, Compass, FastForward,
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
  const [navDragRatio, setNavDragRatio] = useState(null); // null or 0..3 continuous index while finger slides!
  const navBarRef = useRef(null);
  const navDragState = useRef({ active: false, startX: 0, moved: false, lastIdx: 0 });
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
  const activeTabIdx =
    route.view === 'browse'
      ? 1
      : isLibraryView
      ? 2
      : route.view === 'search'
      ? 3
      : 0;

  const TAB_ROUTES = [
    { view: 'home' },
    { view: 'browse' },
    { view: 'library' },
    { view: 'search' },
  ];

  const getRatioFromClientX = (clientX) => {
    const el = navBarRef.current;
    if (!el) return activeTabIdx;
    const rect = el.getBoundingClientRect();
    const pad = 5;
    const innerW = Math.max(1, rect.width - pad * 2);
    const slotW = innerW / 4;
    const rel = (clientX - rect.left - pad - slotW / 2) / slotW;
    return Math.max(0, Math.min(3, rel));
  };

  const handleNavPointerDown = (e) => {
    if (dockCompact) return;
    navDragState.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      moved: false,
      lastIdx: activeTabIdx,
    };
    // Do NOT call setPointerCapture on pointerdown — that steals click events from child buttons!
  };

  const handleNavPointerMove = (e) => {
    if (!navDragState.current.active || dockCompact) return;
    const dx = Math.abs(e.clientX - navDragState.current.startX);
    if (!navDragState.current.moved && dx > 10) {
      navDragState.current.moved = true;
      try {
        navBarRef.current?.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore
      }
    }
    if (!navDragState.current.moved) return;
    const ratio = getRatioFromClientX(e.clientX);
    setNavDragRatio(ratio);
    const nearest = Math.round(ratio);
    if (nearest !== navDragState.current.lastIdx) {
      navDragState.current.lastIdx = nearest;
      triggerHaptic();
    }
  };

  const handleNavPointerEnd = (e) => {
    if (!navDragState.current.active) return;
    const wasMoved = navDragState.current.moved;
    const pId = navDragState.current.pointerId;
    navDragState.current.active = false;
    navDragState.current.moved = false;
    if (wasMoved) {
      try {
        navBarRef.current?.releasePointerCapture?.(pId);
      } catch {
        // Ignore
      }
      const ratio = getRatioFromClientX(e.clientX);
      const targetIdx = Math.round(ratio);
      setNavDragRatio(null);
      triggerHaptic();
      onExpandDock?.();
      onNavigate(TAB_ROUTES[targetIdx]);
    } else {
      setNavDragRatio(null);
    }
  };

  const visualIdx = navDragRatio !== null ? navDragRatio : activeTabIdx;
  const isNavSliding = navDragRatio !== null;
  const visualRoundedIdx = Math.round(visualIdx);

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
            <FastForward size={22} fill="#fff" color="#fff" />
          </button>
          <div className="mobile-mini-progress">
            <div className="mobile-mini-progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {/* FINAL EXACT 4-Icon Single Liquid-Glass Pill with REAL Finger-Slide Capsule! */}
      <nav
        ref={navBarRef}
        className={`mobile-bottom-nav slide-pill-nav ${dockCompact ? 'compact' : ''} ${isNavSliding ? 'sliding' : ''}`}
        style={{ '--slide-idx': visualIdx }}
        aria-label="Mobile navigation"
        onPointerDown={handleNavPointerDown}
        onPointerMove={handleNavPointerMove}
        onPointerUp={handleNavPointerEnd}
        onPointerCancel={handleNavPointerEnd}
      >
        <div className="slide-capsule" aria-hidden="true" />

        <button
          type="button"
          className={`slide-tab-btn tab-edge tab-home ${visualRoundedIdx === 0 ? 'active' : ''}`}
          onClick={() => { triggerHaptic(); onExpandDock?.(); onNavigate({ view: 'home' }); }}
          aria-label="Home"
        >
          <Home size={24} fill={visualRoundedIdx === 0 ? '#ffffff' : 'none'} strokeWidth={2.1} />
        </button>

        <button
          type="button"
          className={`slide-tab-btn tab-mid ${visualRoundedIdx === 1 ? 'active' : ''}`}
          onClick={() => { triggerHaptic(); onExpandDock?.(); onNavigate({ view: 'browse' }); }}
          aria-label="Explore"
        >
          <Compass size={24} strokeWidth={2.1} />
        </button>

        <button
          type="button"
          className={`slide-tab-btn tab-mid ${visualRoundedIdx === 2 ? 'active' : ''}`}
          onClick={() => { triggerHaptic(); onExpandDock?.(); onNavigate({ view: 'library' }); }}
          aria-label="Library"
        >
          <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="8" width="16" height="13" rx="2.8" fill={visualRoundedIdx === 2 ? '#ffffff' : 'none'} />
            <path d="M7 5h10" />
            <path d="M9.5 2.5h5" />
            <path d="M12.5 11.4v4.4a1.45 1.45 0 1 1-1.1-1.4v-3.5l2.8-.7v1.7" stroke={visualRoundedIdx === 2 ? '#161618' : 'currentColor'} strokeWidth="1.65" />
          </svg>
        </button>

        <button
          type="button"
          className={`slide-tab-btn tab-edge tab-search ${visualRoundedIdx === 3 ? 'active' : ''}`}
          onClick={() => { triggerHaptic(); onExpandDock?.(); onNavigate({ view: 'search' }); }}
          aria-label="Search"
        >
          <Search size={24} strokeWidth={2.3} />
        </button>
      </nav>
    </>
  );
}
