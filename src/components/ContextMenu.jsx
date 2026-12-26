import React, { useEffect, useState } from 'react';
import {
  Share, Sparkles, Radio, ListStart, ListPlus, Download, Trash2,
  Disc3, Mic, Info, Moon, SlidersHorizontal, Heart, Plus, Check,
} from 'lucide-react';
import {
  useLibrary,
} from '../context/LibraryContext';
import { formatBytes } from '../utils/offlineStore';
import { usePlayer } from '../context/PlayerContext';
import { loadStore, saveStore } from '../utils/storage';
import { formatTime } from '../utils/format';

const SLEEP_OPTIONS = [0, 5, 15, 30, 60];

export function ContextMenu({
  state,
  onClose,
  onNavigateArtist,
  onNavigateAlbum,
  onCreatePlaylist,
  onShowSongInfo,
}) {
  const {
    playlists, isLiked, toggleLike, addTrackToPlaylist,
    removeTrackFromPlaylist, showToast,
    isDownloaded, downloadTrack, removeDownload, downloadProgress,
  } = useLibrary();
  const {
    addToQueue, playNext, startRadio, sleepRemaining, setSleepTimer,
    lyricsOffset, setLyricsOffset,
  } = usePlayer();

  const [subView, setSubView] = useState(null); // null | 'playlist' | 'sleep' | 'lyrics_offset' | 'quality'
  const [quality, setQuality] = useState(() => loadStore('audio_quality', '320kbps'));

  useEffect(() => {
    setSubView(null);
  }, [state?.track?.id, Boolean(state)]);

  useEffect(() => {
    if (!state) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, onClose]);

  if (!state?.track) return null;
  const { track, playlistId } = state;
  const liked = isLiked(track.id);

  const handleShare = async () => {
    const shareText = `${track.title} — ${track.artist} (on wavr)`;
    try {
      if (navigator.share) {
        await navigator.share({ title: track.title, text: shareText, url: window.location.href });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText} ${window.location.href}`);
        showToast('Link copied to clipboard', 'success');
      }
    } catch {
      // User dismissed share sheet
    }
    onClose();
  };

  const handleDownload = () => {
    if (isDownloaded(track.id)) {
      removeDownload(track.id);
    } else {
      downloadTrack(track);
    }
    onClose();
  };

  const handleSelectQuality = (q) => {
    setQuality(q);
    saveStore('audio_quality', q);
    showToast(`Quality set to ${q} (next tracks)`, 'success');
    onClose();
  };

  return (
    <div className="wavr-sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="wavr-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="wavr-sheet-handle" />

        {subView === 'playlist' ? (
          <>
            <button className="wavr-sheet-item" onClick={() => setSubView(null)}>
              <span style={{ color: '#e3d5b8', fontSize: 13 }}>← Back</span>
              <span style={{ marginLeft: 'auto', fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>Add to playlist</span>
            </button>
            <div className="wavr-sheet-sep" />
            <button
              className="wavr-sheet-item"
              onClick={() => {
                onClose();
                onCreatePlaylist?.(track);
              }}
            >
              <Plus size={19} /> <span>New playlist</span>
            </button>
            {playlists.map((pl) => {
              const exists = pl.tracks.some((t) => t.id === track.id);
              return (
                <button
                  key={pl.id}
                  className="wavr-sheet-item"
                  onClick={() => {
                    addTrackToPlaylist(pl.id, track);
                    onClose();
                  }}
                >
                  <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {pl.name}
                  </span>
                  {exists && <Check size={16} color="#e3d5b8" />}
                </button>
              );
            })}
          </>
        ) : subView === 'sleep' ? (
          <>
            <button className="wavr-sheet-item" onClick={() => setSubView(null)}>
              <span style={{ color: '#e3d5b8', fontSize: 13 }}>← Back</span>
              <span style={{ marginLeft: 'auto', fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>Sleep timer</span>
            </button>
            <div className="wavr-sheet-sep" />
            {SLEEP_OPTIONS.map((m) => (
              <button
                key={m}
                className="wavr-sheet-item"
                onClick={() => {
                  setSleepTimer(m);
                  onClose();
                }}
              >
                <Moon size={18} />
                <span>{m === 0 ? 'Off' : `${m} minutes`}</span>
              </button>
            ))}
          </>
        ) : subView === 'quality' ? (
          <>
            <button className="wavr-sheet-item" onClick={() => setSubView(null)}>
              <span style={{ color: '#e3d5b8', fontSize: 13 }}>← Back</span>
              <span style={{ marginLeft: 'auto', fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>Audio quality</span>
            </button>
            <div className="wavr-sheet-sep" />
            {[
              { id: '320kbps', label: '320kbps (High)' },
              { id: '160kbps', label: '160kbps (Standard)' },
              { id: '96kbps', label: '96kbps (Data Saver)' },
            ].map((opt) => (
              <button key={opt.id} className="wavr-sheet-item" onClick={() => handleSelectQuality(opt.id)}>
                <Sparkles size={18} />
                <span style={{ flex: 1 }}>{opt.label}</span>
                {quality === opt.id && <Check size={16} color="#e3d5b8" />}
              </button>
            ))}
          </>
        ) : subView === 'lyrics_offset' ? (
          <div style={{ padding: '6px 14px 10px 14px' }}>
            <button className="wavr-sheet-item" style={{ paddingLeft: 2 }} onClick={() => setSubView(null)}>
              <span style={{ color: '#e3d5b8', fontSize: 13 }}>← Back</span>
              <span style={{ marginLeft: 'auto', fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>Lyrics offset</span>
            </button>
            <div style={{ textAlign: 'center', fontSize: 22, fontWeight: 800, color: '#e3d5b8', margin: '10px 0' }}>
              {lyricsOffset >= 0 ? '+' : ''}{lyricsOffset.toFixed(1)}s
            </div>
            <input
              type="range"
              min={-3}
              max={3}
              step={0.1}
              value={lyricsOffset}
              onChange={(e) => setLyricsOffset(parseFloat(e.target.value))}
              style={{ width: '100%', accentColor: '#e3d5b8' }}
            />
            <button
              className="outline-pill-btn"
              style={{ width: '100%', marginTop: 12 }}
              onClick={() => setLyricsOffset(0)}
            >
              Reset to 0.0s
            </button>
          </div>
        ) : (
          <>
            <button className="wavr-sheet-share" onClick={handleShare}>
              <Share size={21} />
              <span>Share</span>
            </button>

            <button className="wavr-sheet-item" onClick={() => setSubView('quality')}>
              <Sparkles size={20} />
              <div>
                <div>Upgrade quality</div>
                <div className="wavr-sheet-sub">Currently {quality}</div>
              </div>
            </button>

            <button className="wavr-sheet-item" onClick={() => { toggleLike(track); onClose(); }}>
              <Heart size={20} fill={liked ? '#e3d5b8' : 'none'} color={liked ? '#e3d5b8' : '#fff'} />
              <span>{liked ? 'Remove from Liked' : 'Save to Liked Songs'}</span>
            </button>

            <button className="wavr-sheet-item" onClick={() => setSubView('playlist')}>
              <Plus size={20} />
              <span>Add to playlist</span>
            </button>

            <div className="wavr-sheet-sep" />

            <button className="wavr-sheet-item" onClick={() => { startRadio(track); onClose(); }}>
              <Radio size={20} />
              <span>Start radio</span>
            </button>

            <button className="wavr-sheet-item" onClick={() => { playNext(track); onClose(); }}>
              <ListStart size={20} />
              <span>Play next</span>
            </button>

            <button className="wavr-sheet-item" onClick={() => { addToQueue(track); onClose(); }}>
              <ListPlus size={20} />
              <span>Add to queue</span>
            </button>

            <button className="wavr-sheet-item" onClick={handleDownload}>
              <Download size={20} color={isDownloaded(track.id) ? '#e3d5b8' : '#fff'} />
              <div>
                <div>
                  {isDownloaded(track.id)
                    ? 'Downloaded in app ✓'
                    : downloadProgress[track.id] !== undefined
                    ? `Downloading… ${downloadProgress[track.id]}%`
                    : 'Download offline'}
                </div>
                <div className="wavr-sheet-sub">
                  {isDownloaded(track.id)
                    ? `${formatBytes(track.sizeBytes || 0)} • Tap to remove`
                    : 'Saved inside wavr (offline playback)'}
                </div>
              </div>
            </button>

            {playlistId && (
              <button
                className="wavr-sheet-item danger"
                onClick={() => {
                  removeTrackFromPlaylist(playlistId, track.id);
                  onClose();
                }}
              >
                <Trash2 size={20} />
                <span>Remove from playlist</span>
              </button>
            )}

            <div className="wavr-sheet-sep" />

            {track.albumId && (
              <button
                className="wavr-sheet-item"
                onClick={() => {
                  onNavigateAlbum?.(track.albumId);
                  onClose();
                }}
              >
                <Disc3 size={20} />
                <div style={{ minWidth: 0 }}>
                  <div>Open album</div>
                  <div className="wavr-sheet-sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {track.album}
                  </div>
                </div>
              </button>
            )}

            {track.artistId && (
              <button
                className="wavr-sheet-item"
                onClick={() => {
                  onNavigateArtist?.(track.artistId);
                  onClose();
                }}
              >
                <Mic size={20} />
                <div style={{ minWidth: 0 }}>
                  <div>Open artist</div>
                  <div className="wavr-sheet-sub" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {track.artist}
                  </div>
                </div>
              </button>
            )}

            <button
              className="wavr-sheet-item"
              onClick={() => {
                onClose();
                onShowSongInfo?.(track);
              }}
            >
              <Info size={20} />
              <span>Song Info</span>
            </button>

            <div className="wavr-sheet-sep" />

            <button className="wavr-sheet-item" onClick={() => setSubView('sleep')}>
              <Moon size={20} />
              <div>
                <div>Sleep timer</div>
                {sleepRemaining > 0 && (
                  <div className="wavr-sheet-sub">{formatTime(sleepRemaining)} remaining</div>
                )}
              </div>
            </button>

            <button className="wavr-sheet-item" onClick={() => setSubView('lyrics_offset')}>
              <SlidersHorizontal size={20} />
              <div>
                <div>Lyrics offset</div>
                <div className="wavr-sheet-sub">{lyricsOffset >= 0 ? '+' : ''}{lyricsOffset.toFixed(1)}s</div>
              </div>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
