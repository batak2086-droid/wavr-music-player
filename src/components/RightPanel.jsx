import React from 'react';
import { X, Heart, ChevronUp, ChevronDown, Trash2, Mic2, Infinity as InfinityIcon } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { formatCount } from '../utils/format';
import { Artwork } from './Artwork';
import { Equalizer } from './Equalizer';

export function RightPanel({
  mode,
  onChangeMode,
  onClose,
  onNavigateArtist,
  onOpenLyrics,
}) {
  const {
    currentTrack, isPlaying, queue, upNextFromContext, contextName,
    autoPlayEnabled, toggleAutoPlay, autoPlayQueue, playAutoPlayTrack,
    playTrack, removeFromQueue, moveQueueItem, clearQueue,
  } = usePlayer();
  const { isLiked, toggleLike } = useLibrary();

  if (!mode) return null;

  const liked = currentTrack ? isLiked(currentTrack.id) : false;

  return (
    <aside className="right-panel" aria-label={mode === 'queue' ? 'Queue' : 'Now Playing'}>
      <div className="right-panel-header">
        <div className="right-panel-tabs">
          <button
            className={`chip ${mode === 'now_playing' ? 'active' : ''}`}
            onClick={() => onChangeMode('now_playing')}
          >
            Now Playing
          </button>
          <button
            className={`chip ${mode === 'queue' ? 'active' : ''}`}
            onClick={() => onChangeMode('queue')}
          >
            Queue {queue.length > 0 ? `(${queue.length})` : ''}
          </button>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close panel">
          <X size={18} />
        </button>
      </div>

      <div className="right-panel-body">
        {mode === 'now_playing' ? (
          currentTrack ? (
            <>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#b3b3b3' }}>
                {contextName || currentTrack.album}
              </div>

              <div className="np-art">
                <Artwork src={currentTrack.artwork} alt={currentTrack.title} iconSize={48} />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 20, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {currentTrack.title}
                  </div>
                  <div
                    style={{ fontSize: 14, color: '#b3b3b3', cursor: 'pointer' }}
                    onClick={() => currentTrack.artistId && onNavigateArtist?.(currentTrack.artistId)}
                  >
                    {currentTrack.artist}
                  </div>
                </div>
                <button
                  className={`icon-btn ${liked ? 'active' : ''}`}
                  onClick={() => toggleLike(currentTrack)}
                  aria-label="Like"
                >
                  <Heart size={20} fill={liked ? '#e52e3d' : 'none'} />
                </button>
              </div>

              <div className="np-info-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>About this track</span>
                  <span className="source-badge full">FULL TRACK</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 12, color: '#b3b3b3' }}>
                  {currentTrack.genre && <span>Genre: <strong style={{ color: '#fff' }}>{currentTrack.genre}</strong></span>}
                  {currentTrack.playCount !== null && (
                    <span>Plays: <strong style={{ color: '#fff' }}>{formatCount(currentTrack.playCount)}</strong></span>
                  )}
                  {currentTrack.bpm && <span>BPM: <strong style={{ color: '#fff' }}>{Math.round(currentTrack.bpm)}</strong></span>}
                  {currentTrack.mood && <span>Mood: <strong style={{ color: '#fff' }}>{currentTrack.mood}</strong></span>}
                </div>
                {currentTrack.description && (
                  <p style={{ margin: '4px 0 0 0', fontSize: 12, color: '#b3b3b3', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {currentTrack.description}
                  </p>
                )}
                <button
                  className="outline-pill-btn"
                  style={{ alignSelf: 'flex-start', marginTop: 4, gap: 6 }}
                  onClick={onOpenLyrics}
                >
                  <Mic2 size={14} /> Open Lyrics
                </button>
              </div>

              {(queue[0] || upNextFromContext[0]) && (
                <div className="np-info-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>Next in queue</span>
                    <button
                      style={{ fontSize: 12, fontWeight: 700, color: '#b3b3b3' }}
                      onClick={() => onChangeMode('queue')}
                    >
                      Open queue
                    </button>
                  </div>
                  {(() => {
                    const nxt = queue[0] || upNextFromContext[0];
                    return (
                      <div className="queue-item" style={{ padding: 4 }} onClick={() => playTrack(nxt)}>
                        <div style={{ width: 40, height: 40, borderRadius: 4, overflow: 'hidden', flexShrink: 0 }}>
                          <Artwork src={nxt.artworkSmall || nxt.artwork} alt={nxt.title} iconSize={16} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {nxt.title}
                          </div>
                          <div style={{ fontSize: 12, color: '#b3b3b3', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {nxt.artist}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </>
          ) : (
            <div className="empty-state">
              <p>Play any track to view details and artwork here.</p>
            </div>
          )
        ) : (
          /* Queue View */
          <>
            {currentTrack && (
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Now playing</div>
                <div className="queue-item" style={{ background: 'rgba(255,255,255,0.06)' }}>
                  <div style={{ width: 42, height: 42, borderRadius: 4, overflow: 'hidden', flexShrink: 0 }}>
                    <Artwork src={currentTrack.artworkSmall || currentTrack.artwork} alt={currentTrack.title} iconSize={16} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#e52e3d', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {currentTrack.title}
                    </div>
                    <div style={{ fontSize: 12, color: '#b3b3b3', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {currentTrack.artist}
                    </div>
                  </div>
                  <Equalizer paused={!isPlaying} />
                </div>
              </div>
            )}

            {queue.length > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>Next in queue</span>
                  <button
                    className="outline-pill-btn"
                    style={{ padding: '3px 10px', fontSize: 11 }}
                    onClick={clearQueue}
                  >
                    Clear queue
                  </button>
                </div>
                {queue.map((t, i) => (
                  <div key={`${t.id}_${i}`} className="queue-item" onClick={() => {
                    removeFromQueue(i);
                    playTrack(t);
                  }}>
                    <div style={{ width: 38, height: 38, borderRadius: 4, overflow: 'hidden', flexShrink: 0 }}>
                      <Artwork src={t.artworkSmall || t.artwork} alt={t.title} iconSize={14} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.title}
                      </div>
                      <div style={{ fontSize: 12, color: '#b3b3b3', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.artist}
                      </div>
                    </div>
                    <div className="queue-item-controls" onClick={(e) => e.stopPropagation()}>
                      <button className="icon-btn" style={{ width: 24, height: 24 }} onClick={() => moveQueueItem(i, -1)} aria-label="Move up">
                        <ChevronUp size={14} />
                      </button>
                      <button className="icon-btn" style={{ width: 24, height: 24 }} onClick={() => moveQueueItem(i, 1)} aria-label="Move down">
                        <ChevronDown size={14} />
                      </button>
                      <button className="icon-btn" style={{ width: 24, height: 24 }} onClick={() => removeFromQueue(i)} aria-label="Remove">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {upNextFromContext.length > 0 && (
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8, color: '#b3b3b3' }}>
                  Next from: {contextName || 'Playlist'}
                </div>
                {upNextFromContext.map((t, i) => (
                  <div
                    key={`${t.id}_ctx_${i}`}
                    className="queue-item"
                    onClick={() => playTrack(t)}
                  >
                    <div style={{ width: 38, height: 38, borderRadius: 4, overflow: 'hidden', flexShrink: 0 }}>
                      <Artwork src={t.artworkSmall || t.artwork} alt={t.title} iconSize={14} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.title}
                      </div>
                      <div style={{ fontSize: 12, color: '#b3b3b3', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.artist}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {currentTrack && (
              <div style={{ marginTop: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: '#e52e3d' }}>
                    <InfinityIcon size={15} /> AutoPlay
                  </span>
                  <button
                    className={`chip ${autoPlayEnabled ? 'active' : ''}`}
                    style={{ padding: '3px 10px', fontSize: 11 }}
                    onClick={toggleAutoPlay}
                  >
                    {autoPlayEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                {autoPlayEnabled && autoPlayQueue.slice(0, 8).map((t, i) => (
                  <div
                    key={`rap_${t.id}_${i}`}
                    className="queue-item"
                    onClick={() => playAutoPlayTrack(i)}
                  >
                    <div style={{ width: 38, height: 38, borderRadius: 6, overflow: 'hidden', flexShrink: 0 }}>
                      <Artwork src={t.artworkSmall || t.artwork} alt={t.title} iconSize={14} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.title}
                      </div>
                      <div style={{ fontSize: 12, color: '#a69ea0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.artist}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!currentTrack && queue.length === 0 && (
              <div className="empty-state">
                <p>Your queue is empty. Right-click or tap ⋯ on any song to add it here.</p>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
