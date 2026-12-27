import React, { useEffect, useState, useRef, useMemo } from 'react';
import { Loader2, Mic2, Copy, AlignLeft } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { fetchSyncedLyrics } from '../api/musicApi';
import { extractDominantColor } from '../utils/color';
import { loadStore, saveStore } from '../utils/storage';

export function LyricsPage({ onTintChange }) {
  const { currentTrack, currentTime, lyricsOffset, seek } = usePlayer();
  const { showToast } = useLibrary();
  const [data, setData] = useState({ loading: false, synced: [], plain: '', found: false });
  const [scale, setScale] = useState(() => loadStore('lyrics_scale', 1));
  const [cleanRead, setCleanRead] = useState(() => loadStore('lyrics_clean_read', false));
  const activeRef = useRef(null);

  const changeScale = (delta) => {
    setScale((prev) => {
      const next = Math.max(0.8, Math.min(1.4, Number((prev + delta).toFixed(2))));
      saveStore('lyrics_scale', next);
      return next;
    });
  };

  const toggleClean = () => {
    setCleanRead((prev) => {
      const next = !prev;
      saveStore('lyrics_clean_read', next);
      return next;
    });
  };

  const copyAll = async () => {
    const body = data.synced.length > 0 ? data.synced.map((l) => l.text).join('\n') : data.plain;
    if (!body) return;
    const text = `${currentTrack.title} — ${currentTrack.artist}\n\n${body}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        showToast('Full lyrics copied!', 'success');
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
      if (ok) showToast('Full lyrics copied!', 'success');
      else showToast('Could not copy lyrics', 'error');
    } catch {
      showToast('Could not copy lyrics', 'error');
    }
  };

  useEffect(() => {
    if (!currentTrack) {
      onTintChange?.('#282828');
      return;
    }
    let alive = true;
    extractDominantColor(currentTrack.artwork, currentTrack.title).then((c) => {
      if (alive) onTintChange?.(c);
    });
    setData({ loading: true, synced: [], plain: '', found: false });
    fetchSyncedLyrics(currentTrack).then((res) => {
      if (alive) setData({ loading: false, ...res });
    });
    return () => { alive = false; };
  }, [currentTrack?.id, currentTrack?.artwork, currentTrack?.title, onTintChange]);

  const activeIdx = useMemo(() => {
    if (!data.synced.length) return -1;
    const adjusted = currentTime + lyricsOffset;
    let idx = -1;
    for (let i = 0; i < data.synced.length; i++) {
      if (adjusted >= data.synced[i].time - 0.25) idx = i;
      else break;
    }
    return idx;
  }, [currentTime, data.synced, lyricsOffset]);

  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIdx]);

  if (!currentTrack) {
    return (
      <div className="empty-state" style={{ paddingTop: 90 }}>
        <Mic2 size={44} opacity={0.5} />
        <h3>Play a track to see synced lyrics</h3>
        <p>Lyrics are powered by LRCLIB and sync automatically with playback.</p>
      </div>
    );
  }

  return (
    <div className="lyrics-view ambient-content">
      <div className={`lyrics-container ${cleanRead ? 'clean-read' : ''}`} style={{ '--lyric-scale': scale }}>
        <div style={{ marginBottom: 12, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(255,255,255,0.68)' }}>
              Lyrics {data.synced.length > 0 ? '• Synced (click any line to seek)' : ''}
            </div>
            <h1 style={{ fontSize: 28, fontWeight: 900, margin: '4px 0 0 0' }}>{currentTrack.title}</h1>
            <div style={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600 }}>{currentTrack.artist}</div>
          </div>

          {!data.loading && (data.synced.length > 0 || data.plain) && (
            <div className="lyrics-tools-bar" style={{ marginBottom: 0 }}>
              <button type="button" className="lyrics-tool-btn" onClick={() => changeScale(-0.15)} aria-label="Smaller text">A-</button>
              <button type="button" className="lyrics-tool-btn" onClick={() => changeScale(0.15)} aria-label="Larger text">A+</button>
              <button type="button" className={`lyrics-tool-btn ${cleanRead ? 'active' : ''}`} onClick={toggleClean}>
                <AlignLeft size={13} />
                <span>{cleanRead ? 'Clean' : 'Karaoke'}</span>
              </button>
              <button type="button" className="lyrics-tool-btn" onClick={copyAll}>
                <Copy size={13} />
                <span>Copy</span>
              </button>
            </div>
          )}
        </div>

        {data.loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 18, fontWeight: 700, color: 'rgba(255,255,255,0.7)', paddingTop: 24 }}>
            <Loader2 size={22} className="spin" /> Fetching lyrics from LRCLIB…
          </div>
        ) : data.synced.length > 0 ? (
          data.synced.map((line, i) => (
            <button
              key={`${i}_${line.time}`}
              ref={i === activeIdx ? activeRef : null}
              className={`lyric-line ${i === activeIdx ? 'active' : i < activeIdx ? 'past' : ''}`}
              onClick={() => seek(Math.max(0, line.time - lyricsOffset))}
            >
              {line.text}
            </button>
          ))
        ) : data.plain ? (
          <div className="am-plain-lyrics" style={{ whiteSpace: 'pre-line', fontWeight: 700, lineHeight: 1.65, color: 'rgba(255,255,255,0.9)' }}>
            {data.plain}
          </div>
        ) : (
          <div style={{ paddingTop: 32, color: 'rgba(255,255,255,0.72)', fontSize: 22, fontWeight: 700 }}>
            Looks like we don&apos;t have the lyrics for this track yet.
          </div>
        )}
      </div>
    </div>
  );
}
