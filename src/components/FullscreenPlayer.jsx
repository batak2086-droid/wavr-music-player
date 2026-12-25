import React, { useEffect, useState, useRef } from 'react';
import {
  ChevronDown, Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1,
  Heart, MessageSquareQuote, Loader2, MoreVertical, Volume2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { fetchSyncedLyrics } from '../api/musicApi';
import { formatTime } from '../utils/format';
import { Artwork } from './Artwork';

export function FullscreenPlayer({ isOpen, onClose, onOpenMenu }) {
  const {
    currentTrack, isPlaying, isLoading, currentTime, duration,
    shuffle, repeat, volume, setVolume, lyricsOffset,
    togglePlay, nextTrack, prevTrack, seek, toggleShuffle, cycleRepeat,
  } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();

  const [showLyrics, setShowLyrics] = useState(true);
  const [lyricsData, setLyricsData] = useState({ loading: false, synced: [], plain: '', found: false });
  const activeLineRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !currentTrack) return;
    let alive = true;
    setLyricsData({ loading: true, synced: [], plain: '', found: false });
    fetchSyncedLyrics(currentTrack).then((res) => {
      if (alive) setLyricsData({ loading: false, ...res });
    });
    return () => { alive = false; };
  }, [isOpen, currentTrack?.id]);

  const activeIdx = React.useMemo(() => {
    if (!lyricsData.synced.length) return -1;
    const adjusted = currentTime + lyricsOffset;
    let idx = -1;
    for (let i = 0; i < lyricsData.synced.length; i++) {
      if (adjusted >= lyricsData.synced[i].time - 0.25) idx = i;
      else break;
    }
    return idx;
  }, [currentTime, lyricsData.synced, lyricsOffset]);

  useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIdx]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !currentTrack) return null;

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const liked = isLiked(currentTrack.id);

  return (
    <div className="fullscreen-player" role="dialog" aria-modal="true" aria-label="Now playing">
      {currentTrack.artwork && (
        <div
          className="fs-bg-blur"
          style={{ backgroundImage: `url("${currentTrack.artwork}")` }}
        />
      )}
      <div className="fs-content">
        <div className="fs-header">
          <button className="glass-circle-btn" onClick={onClose} aria-label="Close">
            <ChevronDown size={22} />
          </button>
          <div style={{ textAlign: 'center' }}>
            <span className="wavr-wordmark" style={{ fontSize: 22 }}>wavr</span>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'rgba(245,242,235,0.6)', marginTop: 2 }}>
              {currentTrack.source === 'saavn' ? '320kbps Full Track' : 'Full Track'}
            </div>
          </div>
          <button
            className="glass-circle-btn"
            onClick={(e) => onOpenMenu?.(e, currentTrack, null)}
            aria-label="More options"
          >
            <MoreVertical size={20} />
          </button>
        </div>

        <div className={`fs-body ${!showLyrics ? 'no-lyrics' : ''}`}>
          <div>
            <div className="fs-art">
              <Artwork src={currentTrack.artwork} alt={currentTrack.title} iconSize={72} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, maxWidth: 400, marginLeft: 'auto', marginRight: 'auto', gap: 12 }}>
              <div style={{ minWidth: 0, textAlign: showLyrics ? 'left' : 'center', flex: 1 }}>
                <div style={{ fontSize: 22, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {currentTrack.title}
                </div>
                <div style={{ fontSize: 15, color: 'rgba(245,242,235,0.68)' }}>
                  {currentTrack.artist}
                </div>
              </div>
              <button className="icon-btn" onClick={() => toggleLike(currentTrack)} aria-label="Like">
                <Heart size={22} fill={liked ? '#e3d5b8' : 'none'} color={liked ? '#e3d5b8' : '#fff'} />
              </button>
            </div>
          </div>

          {showLyrics && (
            <div className="fs-lyrics-box">
              {lyricsData.loading ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'rgba(245,242,235,0.65)', padding: 16 }}>
                  <Loader2 size={18} className="spin" /> Finding synced lyrics…
                </div>
              ) : lyricsData.synced.length > 0 ? (
                lyricsData.synced.map((line, i) => (
                  <button
                    key={`${i}_${line.time}`}
                    ref={i === activeIdx ? activeLineRef : null}
                    className={`lyric-line ${i === activeIdx ? 'active' : i < activeIdx ? 'past' : ''}`}
                    style={{ fontSize: 'clamp(17px, 2.2vw, 25px)' }}
                    onClick={() => seek(Math.max(0, line.time - lyricsOffset))}
                  >
                    {line.text}
                  </button>
                ))
              ) : lyricsData.plain ? (
                <div style={{ whiteSpace: 'pre-line', fontSize: 18, fontWeight: 700, lineHeight: 1.7, color: 'rgba(245,242,235,0.85)' }}>
                  {lyricsData.plain}
                </div>
              ) : (
                <div style={{ color: 'rgba(245,242,235,0.55)', fontSize: 16, fontWeight: 600, padding: 16 }}>
                  No synced lyrics found for this song yet.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="fs-footer">
          <div className="progress-row" style={{ maxWidth: '100%' }}>
            <span>{formatTime(currentTime)}</span>
            <div className="slider-wrap">
              <div className="slider-track">
                <div className="slider-fill" style={{ width: `${pct}%` }} />
              </div>
              <div className="slider-thumb" style={{ left: `${pct}%`, transform: 'translate(-50%, -50%) scale(1)' }} />
              <input
                type="range"
                className="slider-input"
                min={0}
                max={Math.max(duration, 1)}
                step={0.1}
                value={currentTime}
                onChange={(e) => seek(parseFloat(e.target.value))}
              />
            </div>
            <span>{formatTime(duration)}</span>
          </div>

          <div className="player-controls" style={{ justifyContent: 'center', gap: 22 }}>
            <button className={`ctrl-icon-btn ${shuffle ? 'active' : ''}`} onClick={toggleShuffle}>
              <Shuffle size={20} />
            </button>
            <button className="ctrl-icon-btn" onClick={prevTrack}>
              <SkipBack size={26} fill="currentColor" />
            </button>
            <button className="big-play-btn" onClick={togglePlay}>
              {isLoading ? (
                <Loader2 size={24} className="spin" />
              ) : isPlaying ? (
                <Pause size={24} fill="#12100d" />
              ) : (
                <Play size={24} fill="#12100d" style={{ marginLeft: 3 }} />
              )}
            </button>
            <button className="ctrl-icon-btn" onClick={() => nextTrack(false)}>
              <SkipForward size={26} fill="currentColor" />
            </button>
            <button className={`ctrl-icon-btn ${repeat !== 'off' ? 'active' : ''}`} onClick={cycleRepeat}>
              {repeat === 'one' ? <Repeat1 size={20} /> : <Repeat size={20} />}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, maxWidth: 220 }}>
              <Volume2 size={16} color="rgba(245,242,235,0.65)" />
              <div className="slider-wrap">
                <div className="slider-track">
                  <div className="slider-fill" style={{ width: `${Math.round(volume * 100)}%` }} />
                </div>
                <input
                  type="range"
                  className="slider-input"
                  min={0}
                  max={1}
                  step={0.01}
                  value={volume}
                  onChange={(e) => setVolume(e.target.value)}
                />
              </div>
            </div>

            <button
              className={`icon-btn ${showLyrics ? 'active' : ''}`}
              onClick={() => setShowLyrics((v) => !v)}
              title="Toggle lyrics"
            >
              <MessageSquareQuote size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
