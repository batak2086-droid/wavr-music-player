import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  Play, Pause, SkipBack, SkipForward, MoreHorizontal, ChevronRight,
  MessageSquareQuote, Infinity as InfinityIcon, ListMusic, Volume1, Volume2, VolumeX,
  Share, Loader2, Trash2, Equal, Sparkles, Heart, Radio, Copy, Moon, AlignLeft,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { useJam } from '../context/JamContext';
import { fetchSyncedLyrics } from '../api/musicApi';
import { formatTime } from '../utils/format';
import { Artwork } from './Artwork';
import { loadStore, saveStore } from '../utils/storage';
import { triggerHaptic } from '../utils/platform';

export function FullscreenPlayer({ isOpen, isClosing = false, mode = 'player', onModeChange, onClose, onOpenMenu }) {
  const {
    currentTrack, isPlaying, isLoading, currentTime, duration,
    volume, setVolume, lyricsOffset, contextName,
    queue, autoPlayEnabled, toggleAutoPlay, autoPlayQueue, autoPlayLoading,
    playTrack, playAutoPlayTrack, removeAutoPlayItem, removeFromQueue, clearQueue,
    togglePlay, nextTrack, prevTrack, seek, sleepRemaining, isFadingOut, setSleepTimer,
  } = usePlayer();
  const { showToast, isLiked, toggleLike } = useLibrary();
  const { isInJam, memberCount, openJamModal } = useJam();

  const setMode = (next) => {
    const value = typeof next === 'function' ? next(mode) : next;
    onModeChange?.(value);
  };
  const [lyricsData, setLyricsData] = useState({ loading: false, synced: [], plain: '', found: false });
  const [deviceOpen, setDeviceOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [quality, setQuality] = useState(() => loadStore('audio_quality', '320kbps'));
  const [lyricsScale, setLyricsScale] = useState(() => loadStore('lyrics_scale', 1));
  const [cleanRead, setCleanRead] = useState(() => loadStore('lyrics_clean_read', false));
  const [sleepSelectedMins, setSleepSelectedMins] = useState(0);
  const longPressTimerRef = useRef(null);
  const longPressFiredRef = useRef(false);

  const changeLyricsScale = (delta) => {
    setLyricsScale((prev) => {
      const next = Math.max(0.8, Math.min(1.4, Number((prev + delta).toFixed(2))));
      saveStore('lyrics_scale', next);
      return next;
    });
    triggerHaptic();
  };

  const toggleCleanRead = () => {
    setCleanRead((prev) => {
      const next = !prev;
      saveStore('lyrics_clean_read', next);
      return next;
    });
    triggerHaptic();
  };

  const copyText = async (text, toastMsg = 'Lyrics copied!') => {
    if (!text) return;
    triggerHaptic();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        showToast(toastMsg, 'success');
        return;
      }
    } catch {
      // Fallback below for Android WebView
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ta.style.top = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) showToast(toastMsg, 'success');
      else showToast('Could not copy lyrics', 'error');
    } catch {
      showToast('Could not copy lyrics', 'error');
    }
  };

  const handleCopyFullLyrics = () => {
    const body = lyricsData.synced.length > 0
      ? lyricsData.synced.map((l) => l.text).join('\n')
      : lyricsData.plain;
    if (!body) {
      showToast('No lyrics to copy yet', 'info');
      return;
    }
    copyText(`${currentTrack.title} — ${currentTrack.artist}\n\n${body}`, 'Full lyrics copied!');
  };

  const startLineHold = (text) => {
    longPressFiredRef.current = false;
    clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      copyText(text, 'Copied lyric line!');
    }, 480);
  };

  const cancelLineHold = () => {
    clearTimeout(longPressTimerRef.current);
  };
  const sheetRef = useRef(null);
  const rafRef = useRef(0);
  const dragYRef = useRef(0);
  const dragStartRef = useRef({ y: 0, t: 0, active: false, moved: false });
  const coverRef = useRef(null);
  const coverSwipeRef = useRef({ active: false, x: 0, y: 0, dx: 0, t: 0, locked: '' });
  const coverRafRef = useRef(0);
  const lastTapRef = useRef(0);
  const [coverEnterDir, setCoverEnterDir] = useState(''); // '' | 'next' | 'prev'
  const [heartBursts, setHeartBursts] = useState([]); // [{ id, x, y }]
  const activeLineRef = useRef(null);

  const liked = currentTrack ? isLiked(currentTrack.id) : false;

  const spawnHeartBurst = (clientX, clientY) => {
    const rect = coverRef.current?.getBoundingClientRect();
    const x = rect ? Math.max(24, Math.min(rect.width - 24, clientX - rect.left)) : 140;
    const y = rect ? Math.max(24, Math.min(rect.height - 24, clientY - rect.top)) : 140;
    const id = `hb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setHeartBursts((prev) => [...prev.slice(-3), { id, x, y }]);
    window.setTimeout(() => {
      setHeartBursts((prev) => prev.filter((b) => b.id !== id));
    }, 820);
  };

  const triggerDoubleTapLike = (e) => {
    if (!currentTrack) return;
    const touch = e?.changedTouches?.[0] || e;
    spawnHeartBurst(touch?.clientX ?? 0, touch?.clientY ?? 0);
    triggerHaptic();
    if (!isLiked(currentTrack.id)) {
      toggleLike(currentTrack);
    }
  };

  const handleCoverTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    e.stopPropagation();
    const t = e.touches[0];
    coverSwipeRef.current = { active: true, x: t.clientX, y: t.clientY, dx: 0, t: Date.now(), locked: '' };
  };

  const handleCoverTouchMove = (e) => {
    const st = coverSwipeRef.current;
    if (!st.active || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - st.x;
    const dy = t.clientY - st.y;
    if (!st.locked && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      st.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (st.locked === 'y') {
      // Let vertical pull-down dismiss bubble straight to the sheet handler!
      return;
    }
    if (st.locked === 'x') {
      e.stopPropagation();
      st.dx = dx;
      if (coverRafRef.current) return;
      coverRafRef.current = requestAnimationFrame(() => {
        coverRafRef.current = 0;
        const el = coverRef.current;
        if (!el) return;
        const x = st.dx;
        const rot = (x * 0.032).toFixed(2);
        const op = Math.max(0.42, 1 - Math.abs(x) / 380).toFixed(2);
        el.style.transition = 'none';
        el.style.transform = `translate3d(${x}px, 0, 0) rotate(${rot}deg)`;
        el.style.opacity = op;
      });
    }
  };

  const handleCoverTouchEnd = (e) => {
    const st = coverSwipeRef.current;
    if (!st.active) return;
    st.active = false;
    if (coverRafRef.current) {
      cancelAnimationFrame(coverRafRef.current);
      coverRafRef.current = 0;
    }
    const el = coverRef.current;

    if (st.locked === 'x') {
      e.stopPropagation();
      const dt = Math.max(1, Date.now() - st.t);
      const velocity = Math.abs(st.dx) / dt;
      if (st.dx < -72 || (st.dx < -35 && velocity > 0.45)) {
        triggerHaptic();
        if (el) {
          el.style.transition = 'transform 0.18s ease-in, opacity 0.18s ease-in';
          el.style.transform = 'translate3d(-115%, 0, 0) rotate(-6deg)';
          el.style.opacity = '0';
        }
        window.setTimeout(() => {
          setCoverEnterDir('next');
          nextTrack(false);
          if (el) {
            el.style.transition = '';
            el.style.transform = '';
            el.style.opacity = '';
          }
        }, 170);
      } else if (st.dx > 72 || (st.dx > 35 && velocity > 0.45)) {
        triggerHaptic();
        if (el) {
          el.style.transition = 'transform 0.18s ease-in, opacity 0.18s ease-in';
          el.style.transform = 'translate3d(115%, 0, 0) rotate(6deg)';
          el.style.opacity = '0';
        }
        window.setTimeout(() => {
          setCoverEnterDir('prev');
          prevTrack();
          if (el) {
            el.style.transition = '';
            el.style.transform = '';
            el.style.opacity = '';
          }
        }, 170);
      } else if (el) {
        el.style.transition = 'transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s ease';
        el.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
        el.style.opacity = '1';
      }
      return;
    }

    // Double-tap heart burst detection when user didn't drag!
    if (!st.locked) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        lastTapRef.current = 0;
        triggerDoubleTapLike(e);
      } else {
        lastTapRef.current = now;
      }
    }
  };

  const resetSheetStyle = (animate = false) => {
    const el = sheetRef.current;
    if (!el) return;
    if (animate) {
      el.style.transition = 'transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), border-radius 0.32s cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = 'translate3d(0, 0, 0) scale(1)';
      el.style.borderRadius = '0px';
      window.setTimeout(() => {
        if (sheetRef.current && !dragStartRef.current.active && !closing && !isClosing) {
          sheetRef.current.style.transition = '';
          sheetRef.current.style.transform = '';
          sheetRef.current.style.borderRadius = '';
        }
      }, 340);
    } else {
      el.style.transition = '';
      el.style.transform = '';
      el.style.borderRadius = '';
    }
  };

  useEffect(() => {
    if (isOpen) {
      setClosing(false);
      dragYRef.current = 0;
      setDragging(false);
      setDeviceOpen(false);
      resetSheetStyle(false);
    }
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isOpen]);

  const animateClose = () => {
    if (closing || isClosing) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setDeviceOpen(false);
    setDragging(false);
    // Clear inline drag styles so CSS amMinimizeToPill animates seamlessly from --min-start-y!
    const el = sheetRef.current;
    if (el) {
      el.style.transition = '';
      el.style.transform = '';
      el.style.borderRadius = '';
    }
    onClose?.();
  };

  const handleTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    const tgt = e.target;
    if (tgt.closest('input, button, a, .am-device-card')) return;
    // If inside scrollable lyrics/queue, only allow pull-down when already at top
    const scrollable = tgt.closest('.am-lyrics-scroll, .am-queue-scroll');
    if (scrollable && scrollable.scrollTop > 4) return;
    dragStartRef.current = { y: e.touches[0].clientY, t: Date.now(), active: true, moved: false };
  };

  const handleTouchMove = (e) => {
    if (!dragStartRef.current.active) return;
    const dy = e.touches[0].clientY - dragStartRef.current.y;
    if (dy > 6) {
      if (!dragStartRef.current.moved) {
        dragStartRef.current.moved = true;
        setDragging(true);
      }
      dragYRef.current = Math.min(dy, window.innerHeight);
      if (rafRef.current) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        const el = sheetRef.current;
        if (!el) return;
        const y = dragYRef.current;
        const progress = Math.min(1, y / 360);
        el.style.transition = 'none';
        el.style.transform = `translate3d(0, ${y}px, 0) scale(${(1 - progress * 0.085).toFixed(3)})`;
        el.style.borderRadius = `${Math.round(progress * 38)}px`;
      });
    } else if (dragStartRef.current.moved) {
      dragYRef.current = 0;
      const el = sheetRef.current;
      if (el) {
        el.style.transition = 'none';
        el.style.transform = 'translate3d(0, 0, 0) scale(1)';
        el.style.borderRadius = '0px';
      }
    }
  };

  const handleTouchEnd = () => {
    if (!dragStartRef.current.active) return;
    const wasMoved = dragStartRef.current.moved;
    const startTime = dragStartRef.current.t;
    dragStartRef.current.active = false;
    dragStartRef.current.moved = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    const y = dragYRef.current;
    const dt = Math.max(1, Date.now() - startTime);
    const velocity = y / dt; // px/ms
    if (wasMoved && (y > 110 || velocity > 0.55)) {
      triggerHaptic();
      animateClose();
    } else if (wasMoved) {
      setDragging(false);
      dragYRef.current = 0;
      resetSheetStyle(true);
    }
  };

  const cycleQuality = () => {
    const order = ['320kbps', '160kbps', '96kbps'];
    const next = order[(order.indexOf(quality) + 1) % order.length];
    setQuality(next);
    saveStore('audio_quality', next);
    triggerHaptic();
    showToast(`Quality set to ${next}`, 'success');
  };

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

  const effectiveClosing = closing || isClosing;
  let minimizeVars = undefined;
  {
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
    const miniEl = typeof document !== 'undefined' ? document.querySelector('.mobile-mini-player') : null;
    const rect = miniEl?.getBoundingClientRect?.();
    const targetTop = Math.round(rect && rect.height > 0 ? rect.top : vh - 144);
    const targetH = Math.round(rect && rect.height > 0 ? rect.height : 60);
    const targetLeft = Math.round(rect && rect.width > 0 ? rect.left : 16);
    const targetRight = Math.round(rect && rect.width > 0 ? Math.max(0, vw - rect.right) : 16);
    const targetBottom = Math.round(Math.max(0, vh - (targetTop + targetH)));
    const startY = Math.round(dragYRef.current || 0);
    const startScale = Number((1 - Math.min(1, startY / 420) * 0.06).toFixed(3));
    const startRadius = Math.round(Math.min(1, startY / 360) * 34);
    minimizeVars = {
      '--clip-top': `${Math.max(0, targetTop)}px`,
      '--clip-right': `${targetRight}px`,
      '--clip-bottom': `${targetBottom}px`,
      '--clip-left': `${targetLeft}px`,
      '--min-start-y': `${startY}px`,
      '--min-start-scale': `${startScale}`,
      '--min-start-radius': `${startRadius}px`,
    };
  }

  return (
    <div
      ref={sheetRef}
      className={`am-player ${effectiveClosing ? 'closing' : ''} ${dragging ? 'dragging' : ''}`}
      style={minimizeVars}
      role="dialog"
      aria-modal="true"
      aria-label="Now playing"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {currentTrack.artwork && (
        <div className="am-bg" style={{ backgroundImage: `url("${currentTrack.artwork}")` }} />
      )}
      <div className="am-scrim" />
      <div className="am-adaptive-glow" aria-hidden="true" />

      <div className="am-inner">
        <div className="am-handle" onClick={animateClose} title="Swipe down or tap to close" />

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
          <div key="mode-player" className="am-mode-panel">
            <div className="am-art-stage">
              <div
                ref={coverRef}
                key={`cover_${currentTrack.id}`}
                className={`am-cover ${coverEnterDir ? `swipe-in-${coverEnterDir}` : ''}`}
                onTouchStart={handleCoverTouchStart}
                onTouchMove={handleCoverTouchMove}
                onTouchEnd={handleCoverTouchEnd}
                onTouchCancel={handleCoverTouchEnd}
                onDoubleClick={triggerDoubleTapLike}
                onAnimationEnd={() => {
                  if (coverEnterDir) setCoverEnterDir('');
                }}
              >
                <Artwork src={currentTrack.artwork} alt={currentTrack.title} trackId={currentTrack.id} iconSize={72} />
                {heartBursts.map((b) => (
                  <span
                    key={b.id}
                    className="am-heart-burst"
                    style={{ left: b.x, top: b.y }}
                    aria-hidden="true"
                  >
                    <Heart size={76} fill="#e3d5b8" color="#fff6df" strokeWidth={1.5} />
                    <i /><i /><i /><i /><i /><i />
                  </span>
                ))}
              </div>
            </div>

            <div className="am-track-row">
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="am-track-title">{currentTrack.title}</div>
                <div className="am-track-artist">{currentTrack.artist}</div>
              </div>
              <button
                className={`am-circle-btn ${liked ? 'liked' : ''}`}
                onClick={() => { triggerHaptic(); toggleLike(currentTrack); }}
                aria-label={liked ? 'Remove from Liked Songs' : 'Like song'}
              >
                <Heart size={18} fill={liked ? '#e3d5b8' : 'none'} color={liked ? '#e3d5b8' : '#ffffff'} />
              </button>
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
          </div>
        )}

        {/* MODE 2: IMMERSIVE SYNCED LYRICS (Screenshots 1 & 13) */}
        {mode === 'lyrics' && (
          <div key="mode-lyrics" className="am-mode-panel" style={{ '--lyric-scale': lyricsScale }}>
            {!lyricsData.loading && (lyricsData.synced.length > 0 || lyricsData.plain) && (
              <div className="lyrics-tools-bar">
                <button type="button" className="lyrics-tool-btn" onClick={() => changeLyricsScale(-0.15)} aria-label="Smaller text">
                  A-
                </button>
                <button type="button" className="lyrics-tool-btn" onClick={() => changeLyricsScale(0.15)} aria-label="Larger text">
                  A+
                </button>
                <button
                  type="button"
                  className={`lyrics-tool-btn ${cleanRead ? 'active' : ''}`}
                  onClick={toggleCleanRead}
                  aria-label="Toggle clean reading mode"
                >
                  <AlignLeft size={13} />
                  <span>{cleanRead ? 'Clean' : 'Karaoke'}</span>
                </button>
                <button type="button" className="lyrics-tool-btn" onClick={handleCopyFullLyrics} aria-label="Copy all lyrics">
                  <Copy size={13} />
                  <span>Copy</span>
                </button>
              </div>
            )}
            <div className={`am-lyrics-scroll ${cleanRead ? 'clean-read' : ''}`}>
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
                    onClick={() => {
                      if (longPressFiredRef.current) {
                        longPressFiredRef.current = false;
                        return;
                      }
                      seek(Math.max(0, line.time - lyricsOffset));
                    }}
                    onTouchStart={() => startLineHold(line.text)}
                    onTouchEnd={cancelLineHold}
                    onTouchMove={cancelLineHold}
                    onTouchCancel={cancelLineHold}
                  >
                    {line.text}
                  </button>
                ))}
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)', paddingTop: 12, fontWeight: 600 }}>
                  Hold any line to copy • Synced by LRCLIB ({lyricsOffset >= 0 ? '+' : ''}{lyricsOffset.toFixed(1)}s)
                </div>
              </>
            ) : lyricsData.plain ? (
              <div className="am-plain-lyrics">
                {lyricsData.plain}
              </div>
            ) : (
              <div style={{ color: 'rgba(255,255,255,0.62)', fontSize: 20, fontWeight: 700, paddingTop: 40 }}>
                Lyrics aren&apos;t available for this song yet.
              </div>
            )}
            </div>
          </div>
        )}

        {/* MODE 3: QUEUE + SMART AUTOPLAY (Screenshot 14!) */}
        {mode === 'queue' && (
          <div key="mode-queue" className="am-queue-scroll am-mode-panel">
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

          <div className="am-volume-row">
            <button
              type="button"
              className="am-vol-btn"
              onClick={() => {
                triggerHaptic();
                setVolume(Math.max(0, Number((Number(volume) - 0.1).toFixed(2))));
              }}
              aria-label="Decrease volume"
            >
              {volume <= 0.01 ? <VolumeX size={17} /> : <Volume1 size={17} />}
            </button>
            <div className="am-vol-slider">
              <div className="am-vol-track">
                <div className="am-vol-fill" style={{ width: `${Math.round(volume * 100)}%` }} />
              </div>
              <input
                type="range"
                className="slider-input"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                aria-label="Volume"
                onChange={(e) => setVolume(parseFloat(e.target.value))}
              />
            </div>
            <button
              type="button"
              className="am-vol-btn"
              onClick={() => {
                triggerHaptic();
                setVolume(Math.min(1, Number((Number(volume) + 0.1).toFixed(2))));
              }}
              aria-label="Increase volume"
            >
              <Volume2 size={17} />
            </button>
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
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: -2 }}>
            <button
              type="button"
              className={`am-device-pill-btn ${deviceOpen ? 'active' : ''}`}
              onClick={() => { triggerHaptic(); setDeviceOpen((v) => !v); }}
            >
              <span>{quality}{autoPlayEnabled ? ' • AutoPlay' : ''}</span>
            </button>
            <button
              type="button"
              className={`am-device-pill-btn jam-inline-pill ${isInJam ? 'active' : ''}`}
              onClick={openJamModal}
            >
              {isInJam ? <span className="jam-live-dot" /> : <Radio size={12} />}
              <span>{isInJam ? `Jam • ${memberCount || 1}` : 'Jam'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Video 1 Floating Liquid-Glass Device & Audio Quality Popover */}
      {deviceOpen && (
        <div className="am-device-backdrop" onClick={() => setDeviceOpen(false)}>
          <div className="am-device-card" onClick={(e) => e.stopPropagation()}>
            <div className="am-device-head">
              <div className="am-device-thumb">
                <Artwork src={currentTrack.artworkSmall || currentTrack.artwork} alt={currentTrack.title} trackId={currentTrack.id} iconSize={16} />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="am-device-song">{currentTrack.title}</div>
                <div className="am-device-artist">{currentTrack.artist}</div>
              </div>
              <div className={`am-eq-dots ${isPlaying ? 'playing' : ''}`} aria-hidden="true">
                <i /><i /><i /><i />
              </div>
            </div>

            <div className="am-device-output am-device-vol-pill">
              <div className="am-device-output-fill" style={{ width: `${Math.round(volume * 100)}%` }} />
              <div className="am-device-output-row">
                {volume <= 0.01 ? <VolumeX size={18} /> : volume < 0.5 ? <Volume1 size={18} /> : <Volume2 size={18} />}
                <span>Volume</span>
                <span style={{ marginLeft: 'auto', opacity: 0.85, fontVariantNumeric: 'tabular-nums' }}>
                  {Math.round(volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                className="slider-input"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                aria-label="Volume level"
                onChange={(e) => setVolume(parseFloat(e.target.value))}
              />
            </div>

            <div className="am-device-actions">
              <button
                type="button"
                className={`am-device-action-btn ${autoPlayEnabled ? 'on' : ''}`}
                onClick={() => { triggerHaptic(); toggleAutoPlay(); }}
              >
                <InfinityIcon size={15} />
                <span>AutoPlay {autoPlayEnabled ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                className="am-device-action-btn"
                onClick={cycleQuality}
              >
                <Sparkles size={15} />
                <span>{quality}</span>
              </button>
            </div>

            <div className="sleep-fade-section">
              <div className="sleep-fade-head">
                <Moon size={14} color="var(--accent)" />
                <span>Sleep Fade-Out</span>
                {sleepRemaining > 0 && (
                  <span className="sleep-fade-badge">
                    {isFadingOut ? 'Fading… ' : ''}{formatTime(sleepRemaining)}
                  </span>
                )}
              </div>
              <div className="sleep-fade-chips">
                {[0, 15, 30, 45, 60].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    className={`sleep-chip ${mins === 0 ? (sleepRemaining <= 0 ? 'active' : '') : (sleepRemaining > 0 && sleepSelectedMins === mins ? 'active' : '')}`}
                    onClick={() => { triggerHaptic(); setSleepSelectedMins(mins); setSleepTimer(mins); }}
                  >
                    {mins === 0 ? 'Off' : `${mins}m`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
