import React, { useEffect, useState, useRef, useMemo } from 'react';
import { Loader2, Mic2 } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { fetchSyncedLyrics } from '../api/musicApi';
import { extractDominantColor } from '../utils/color';

export function LyricsPage({ onTintChange }) {
  const { currentTrack, currentTime, lyricsOffset, seek } = usePlayer();
  const [data, setData] = useState({ loading: false, synced: [], plain: '', found: false });
  const activeRef = useRef(null);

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
      <div className="lyrics-container">
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(255,255,255,0.68)' }}>
            Lyrics {data.synced.length > 0 ? '• Synced (click any line to seek)' : ''}
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 900, margin: '4px 0 0 0' }}>{currentTrack.title}</h1>
          <div style={{ color: 'rgba(255,255,255,0.75)', fontWeight: 600 }}>{currentTrack.artist}</div>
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
          <div style={{ whiteSpace: 'pre-line', fontSize: 24, fontWeight: 700, lineHeight: 1.65, color: 'rgba(255,255,255,0.9)' }}>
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
