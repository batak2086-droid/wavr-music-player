import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  Play, Pause, SkipBack, SkipForward, MoreHorizontal, ChevronRight,
  MessageSquareQuote, Infinity as InfinityIcon, ListMusic, Volume1, Volume2,
  Share, Loader2, Trash2, Equal,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { fetchSyncedLyrics } from '../api/musicApi';
import { formatTime } from '../utils/format';
import { Artwork } from './Artwork';

export function FullscreenPlayer({ isOpen, mode = 'player', onModeChange, onClose, onOpenMenu }) {
  const {
    currentTrack, isPlaying, isLoading, currentTime, duration,
    volume, setVolume, lyricsOffset, contextName,
    queue, autoPlayEnabled, toggleAutoPlay, autoPlayQueue, autoPlayLoading,
    playTrack, playAutoPlayTrack, removeAutoPlayItem, removeFromQueue, clearQueue,
    togglePlay, nextTrack, prevTrack, seek,
  } = usePlayer();
  const { showToast } = useLibrary();

  const setMode = (next) => {
    const value = typeof next === 'function' ? next(mode) : next;
    onModeChange?.(value);
  };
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

  const activeIdx = useMemo(() => {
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
    if (mode === 'lyrics' && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIdx, mode]);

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
  const remaining = Math.max(0, (duration || 0) - currentTime);
  const activeLyricText = activeIdx >= 0 ? lyricsData.synced[activeIdx]?.text : lyricsData.synced[0]?.text;

  const handleShare = async () => {
    const shareText = `${currentTrack.title} — ${currentTrack.artist} (on wavr)`;
    try {
      if (navigator.share) await navigator.share({ title: currentTrack.title, text: shareText, url: window.location.href });
      else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText} ${window.location.href}`);
        showToast('Copied song link', 'success');
      }
    } catch {
      // Dismissed
    }
  };

  return (
    <div className="am-player" role="dialog" aria-modal="true" aria-label="Now playing">
      {currentTrack.artwork && (
        <div className="am-bg" style={{ backgroundImage: `url("${currentTrack.artwork}")` }} />
      )}
      <div className="am-scrim" />

      <div className="am-inner">
        <div className="am-handle" onClick={onClose} title="Close player" />

        {/* Mini-header for Lyrics & Queue modes (Exact match to Screenshots 1, 13, 14!) */}
        {mode !== 'player' ? (
          <div className="am-mini-head">
            <div className="am-mini-art" onClick={() => setMode('player')} style={{ cursor: 'pointer' }}>
              <Artwork src={currentTrack.artworkSmall || currentTrack.artwork} alt={currentTrack.title} trackId={currentTrack.id} iconSize={20} />
            </div>
            <div style={{ minWidth: 0, flex: 1, cursor: 'pointer' }} onClick={() => setMode('player')}>
              <div style={{ fontSize: 16, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {currentTrack.title}
              </div>
              <div style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.68)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {currentTrack.artist}
              </div>
            </div>
            {mode === 'lyrics' ? (
              <button className="am-circle-btn" onClick={handleShare} aria-label="Share song">
                <Share size={17} />
              </button>
            ) : null}
            <button
              className="am-circle-btn"
              onClick={(e) => onOpenMenu?.(e, currentTrack, null)}
              aria-label="More options"
            >
              <MoreHorizontal size={18} />
            </button>
          </div>
        ) : (
          <div style={{ textAlign: 'center', fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.68)', marginBottom: 10 }}>
            Playing from {contextName || (currentTrack.source === 'saavn' ? 'India 320kbps' : 'Global')}
          </div>
        )}

        {/* MODE 1: ARTWORK PLAYER (Screenshots 4 & 6) */}
        {mode === 'player' && (
          <>
            <div className="am-art-stage">
              <div className="am-cover">
                <Artwork src={currentTrack.artwork} alt={currentTrack.title} trackId={currentTrack.id} iconSize={72} />
              </div>
            </div>

            <div className="am-track-row">
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="am-track-title">{currentTrack.title}</div>
                <div className="am-track-artist">{currentTrack.artist}</div>
              </div>
              <button
                className="am-circle-btn"
                onClick={(e) => onOpenMenu?.(e, currentTrack, null)}
                aria-label="More options"
              >
                <MoreHorizontal size={18} />
              </button>
            </div>

            {activeLyricText && (
              <button className="am-lyric-peek" onClick={() => setMode('lyrics')}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{activeLyricText}</span>
                <ChevronRight size={16} style={{ flexShrink: 0, opacity: 0.7 }} />
              </button>
            )}
          </>
        )}

        {/* MODE 2: IMMERSIVE SYNCED LYRICS (Screenshots 1 & 13) */}
        {mode === 'lyrics' && (
          <div className="am-lyrics-scroll">
            {lyricsData.loading ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'rgba(255,255,255,0.72)', paddingTop: 28, fontSize: 18, fontWeight: 700 }}>
                <Loader2 size={20} className="spin" /> Finding synced lyrics…
              </div>
            ) : lyricsData.synced.length > 0 ? (
              <>
                {lyricsData.synced.map((line, i) => (
                  <button
                    key={`${i}_${line.time}`}
                    ref={i === activeIdx ? activeLineRef : null}
                    className={`am-lyric-line ${i === activeIdx ? 'active' : i < activeIdx ? 'past' : ''}`}
                    onClick={() => seek(Math.max(0, line.time - lyricsOffset))}
                  >
                    {line.text}
                  </button>
                ))}
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)', paddingTop: 12, fontWeight: 600 }}>
                  Lyrics synced by LRCLIB • Offset {lyricsOffset >= 0 ? '+' : ''}{lyricsOffset.toFixed(1)}s
                </div>
              </>
            ) : lyricsData.plain ? (
              <div style={{ whiteSpace: 'pre-line', fontSize: 22, fontWeight: 700, lineHeight: 1.6, color: 'rgba(255,255,255,0.88)' }}>
                {lyricsData.plain}
              </div>
            ) : (
              <div style={{ color: 'rgba(255,255,255,0.62)', fontSize: 20, fontWeight: 700, paddingTop: 40 }}>
                Lyrics aren&apos;t available for this song yet.
              </div>
            )}
          </div>
        )}

        {/* MODE 3: QUEUE + SMART AUTOPLAY (Screenshot 14!) */}
        {mode === 'queue' && (
          <div className="am-queue-scroll">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <h2 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Queue</h2>
              {queue.length > 0 && (
                <button
                  style={{ fontSize: 14, fontWeight: 600, color: 'rgba(255,255,255,0.75)' }}
                  onClick={clearQueue}
                >
                  Clear
                </button>
              )}
            </div>

            {queue.length > 0 && (
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'rgba(255,255,255,0.58)', marginBottom: 6 }}>
                  Up Next
                </div>
                {queue.map((t, i) => (
                  <div
                    key={`q_${t.id}_${i}`}
                    className="am-queue-row"
                    onClick={() => {
                      removeFromQueue(i);
                      playTrack(t);
                    }}
                  >
                    <div className="am-queue-art">
                      <Artwork src={t.artworkSmall || t.artwork} alt={t.title} trackId={t.id} iconSize={16} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.title}
                      </div>
                      <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.62)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.artist}
                      </div>
                    </div>
                    <button
                      className="icon-btn"
                      style={{ color: 'rgba(255,255,255,0.55)' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFromQueue(i);
                      }}
                      aria-label="Remove from queue"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* ∞ AutoPlay Section (Exact match to Screenshot 14!) */}
            <div className="am-autoplay-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <InfinityIcon size={22} color={autoPlayEnabled ? '#fff' : 'rgba(255,255,255,0.45)'} />
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>AutoPlay</div>
                  <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.62)' }}>
                    Similar music, selected to play next
                  </div>
                </div>
              </div>
              <button
                className={`toggle-switch ${autoPlayEnabled ? 'on' : ''}`}
                onClick={toggleAutoPlay}
                role="switch"
                aria-checked={autoPlayEnabled}
                aria-label="Toggle AutoPlay"
              >
                <span className="toggle-knob" />
              </button>
            </div>

            {autoPlayEnabled && (
              autoPlayLoading && autoPlayQueue.length === 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '16px 6px', color: 'rgba(255,255,255,0.65)' }}>
                  <Loader2 size={18} className="spin" /> Picking similar-vibe songs…
                </div>
              ) : (
                autoPlayQueue.map((t, i) => (
                  <div
                    key={`ap_${t.id}_${i}`}
                    className="am-queue-row"
                    onClick={() => playAutoPlayTrack(i)}
                  >
                    <div className="am-queue-art">
                      <Artwork src={t.artworkSmall || t.artwork} alt={t.title} trackId={t.id} iconSize={16} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.title}
                      </div>
                      <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.62)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.artist}
                      </div>
                    </div>
                    <button
                      className="icon-btn"
                      style={{ color: 'rgba(255,255,255,0.45)' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeAutoPlayItem(i);
                      }}
                      aria-label="Remove suggestion"
                    >
                      <Equal size={18} />
                    </button>
                  </div>
                ))
              )
            )}
          </div>
        )}

        {/* Controls Footer (shared seamlessly across all 3 modes!) */}
        <div className="am-controls-area">
          <div>
            <div className="slider-wrap" style={{ height: 18 }}>
              <div className="slider-track" style={{ height: 6, background: 'rgba(255,255,255,0.24)' }}>
                <div className="slider-fill" style={{ width: `${pct}%`, background: '#fff' }} />
              </div>
              <input
                type="range"
                className="slider-input"
                min={0}
                max={Math.max(duration, 1)}
                step={0.1}
                value={currentTime}
                aria-label="Seek"
                onChange={(e) => seek(parseFloat(e.target.value))}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'rgba(255,255,255,0.6)', fontVariantNumeric: 'tabular-nums', marginTop: 2 }}>
              <span>{formatTime(currentTime)}</span>
              <span>-{formatTime(remaining)}</span>
            </div>
          </div>

          <div className="am-transport">
            <button onClick={prevTrack} aria-label="Previous">
              <SkipBack size={34} fill="#fff" />
            </button>
            <button onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'}>
              {isLoading ? (
                <Loader2 size={42} className="spin" />
              ) : isPlaying ? (
                <Pause size={44} fill="#fff" />
              ) : (
                <Play size={44} fill="#fff" style={{ marginLeft: 4 }} />
              )}
            </button>
            <button onClick={() => nextTrack(false)} aria-label="Next">
              <SkipForward size={34} fill="#fff" />
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Volume1 size={16} color="rgba(255,255,255,0.6)" />
            <div className="slider-wrap" style={{ height: 16 }}>
              <div className="slider-track" style={{ height: 5, background: 'rgba(255,255,255,0.24)' }}>
                <div className="slider-fill" style={{ width: `${Math.round(volume * 100)}%`, background: '#fff' }} />
              </div>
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
            <Volume2 size={16} color="rgba(255,255,255,0.6)" />
          </div>

          <div className="am-bottom-dock">
            <button
              className={`am-dock-btn ${mode === 'lyrics' ? 'active' : ''}`}
              onClick={() => setMode((m) => (m === 'lyrics' ? 'player' : 'lyrics'))}
              aria-label="Lyrics"
            >
              <MessageSquareQuote size={20} />
            </button>
            <button
              className={`am-dock-btn ${autoPlayEnabled ? 'active' : ''}`}
              onClick={toggleAutoPlay}
              title={`AutoPlay: ${autoPlayEnabled ? 'ON' : 'OFF'}`}
              aria-label="Toggle AutoPlay"
            >
              <InfinityIcon size={22} />
            </button>
            <button
              className={`am-dock-btn ${mode === 'queue' ? 'active' : ''}`}
              onClick={() => setMode((m) => (m === 'queue' ? 'player' : 'queue'))}
              aria-label="Queue & AutoPlay"
            >
              <ListMusic size={21} />
            </button>
          </div>
          <div style={{ textAlign: 'center', fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.5)', marginTop: -4 }}>
            This device {autoPlayEnabled ? '• AutoPlay ON' : ''}
          </div>
        </div>
      </div>
    </div>
  );
}
