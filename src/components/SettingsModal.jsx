import React, { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { loadStore, saveStore } from '../utils/storage';

export function SettingsModal({ isOpen, onClose }) {
  const { resetAllData, showToast } = useLibrary();
  const [quality, setQuality] = useState(() => loadStore('audio_quality', '320kbps'));

  if (!isOpen) return null;

  const handleQuality = (q) => {
    setQuality(q);
    saveStore('audio_quality', q);
    showToast(`Streaming quality set to ${q} (applies to next songs)`, 'success');
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
        <div className="modal-header">
          <h2 className="modal-title">Settings & Shortcuts</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="form-field">
          <span className="form-label">Indian Songs Streaming Quality</span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[
              { id: '320kbps', label: '320kbps (High)' },
              { id: '160kbps', label: '160kbps (Standard)' },
              { id: '96kbps', label: '96kbps (Data Saver)' },
            ].map((opt) => (
              <button
                key={opt.id}
                className={`chip ${quality === opt.id ? 'active' : ''}`}
                onClick={() => handleQuality(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="form-field">
          <span className="form-label">Keyboard Shortcuts</span>
          <div className="shortcut-grid">
            <span>Play / Pause</span><span className="kbd">Space</span>
            <span>Seek forward / back 5s</span><span className="kbd">← / →</span>
            <span>Previous / Next track</span><span className="kbd">Shift + ← / →</span>
            <span>Mute / Unmute</span><span className="kbd">M</span>
            <span>Like current track</span><span className="kbd">L</span>
            <span>Shuffle toggle</span><span className="kbd">S</span>
            <span>Repeat cycle</span><span className="kbd">R</span>
            <span>Focus search</span><span className="kbd">/ or Ctrl+K</span>
            <span>Toggle queue panel</span><span className="kbd">Q</span>
            <span>Full screen player</span><span className="kbd">F</span>
          </div>
        </div>

        <div style={{ fontSize: 12, color: '#b3b3b3', lineHeight: 1.5, background: 'rgba(255,255,255,0.05)', padding: 12, borderRadius: 6 }}>
          <strong style={{ color: '#fff' }}>Full-Length Streaming APIs:</strong><br />
          • <strong>JioSaavn Public API</strong> — Bollywood, Hindi, Punjabi, Tamil, Telugu & Desi Hip-Hop (320kbps full tracks with failover mirror).<br />
          • <strong>Audius API</strong> — Global indie, electronic & underground full tracks.<br />
          • <strong>LRCLIB</strong> — Time-synced lyrics.
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            className="outline-pill-btn"
            style={{ color: '#ff6b7a', borderColor: 'rgba(255,107,122,0.45)', gap: 6 }}
            onClick={() => {
              resetAllData();
              onClose();
            }}
          >
            <Trash2 size={14} /> Reset Local Data
          </button>
          <button className="primary-btn green" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
