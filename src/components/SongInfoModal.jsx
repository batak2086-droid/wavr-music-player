import React from 'react';
import { X } from 'lucide-react';
import { Artwork } from './Artwork';
import { formatTime, formatCount } from '../utils/format';

export function SongInfoModal({ track, onClose }) {
  if (!track) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Song Info</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <div style={{ width: 76, height: 76, borderRadius: 14, overflow: 'hidden', flexShrink: 0 }}>
            <Artwork src={track.artwork} alt={track.title} trackId={track.id} iconSize={28} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{track.title}</div>
            <div style={{ fontSize: 13, color: '#a6a095', marginTop: 2 }}>{track.artist}</div>
            <div style={{ fontSize: 12, color: '#e3d5b8', marginTop: 4 }}>{track.album}</div>
          </div>
        </div>

        <div className="shortcut-grid" style={{ background: 'rgba(255,255,255,0.04)', padding: 14, borderRadius: 14 }}>
          <span style={{ color: '#a6a095' }}>Duration</span><strong>{formatTime(track.duration)}</strong>
          <span style={{ color: '#a6a095' }}>Language / Genre</span><strong>{track.genre || 'Music'}</strong>
          <span style={{ color: '#a6a095' }}>Source</span><strong>{track.source === 'saavn' ? 'JioSaavn (Full)' : 'Audius (Full)'}</strong>
          <span style={{ color: '#a6a095' }}>Plays</span><strong>{formatCount(track.playCount || 0)}</strong>
          {track.releaseDate && (
            <>
              <span style={{ color: '#a6a095' }}>Released</span>
              <strong>{new Date(track.releaseDate).getFullYear()}</strong>
            </>
          )}
          {track.bpm && (
            <>
              <span style={{ color: '#a6a095' }}>BPM</span>
              <strong>{Math.round(track.bpm)}</strong>
            </>
          )}
        </div>

        <button className="primary-btn green" style={{ alignSelf: 'flex-end' }} onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
