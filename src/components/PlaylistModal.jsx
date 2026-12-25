import React, { useState, useEffect } from 'react';
import { X, Trash2 } from 'lucide-react';
import { PLAYLIST_GRADIENTS } from '../utils/color';

export function PlaylistModal({ isOpen, playlist = null, onClose, onSave, onDelete }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [gradient, setGradient] = useState(PLAYLIST_GRADIENTS[0]);

  useEffect(() => {
    if (isOpen) {
      setName(playlist?.name || '');
      setDescription(playlist?.description || '');
      setGradient(playlist?.gradient || PLAYLIST_GRADIENTS[0]);
    }
  }, [isOpen, playlist]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      name: name.trim() || 'My Playlist',
      description: description.trim(),
      gradient,
    });
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="modal-header">
          <h2 className="modal-title">{playlist ? 'Edit details' : 'Create playlist'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="pl-name">Name</label>
          <input
            id="pl-name"
            className="form-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="My Playlist #1"
            autoFocus
            maxLength={80}
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="pl-desc">Description</label>
          <textarea
            id="pl-desc"
            className="form-textarea"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add an optional description"
            maxLength={240}
          />
        </div>

        <div className="form-field">
          <span className="form-label">Cover Theme</span>
          <div className="gradient-swatches">
            {PLAYLIST_GRADIENTS.map((g, i) => (
              <button
                type="button"
                key={i}
                className={`gradient-swatch ${gradient === g ? 'active' : ''}`}
                style={{ background: g }}
                onClick={() => setGradient(g)}
                aria-label={`Color theme ${i + 1}`}
              />
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          {playlist && onDelete ? (
            <button
              type="button"
              className="outline-pill-btn"
              style={{ color: '#ff6b7a', borderColor: 'rgba(255,107,122,0.45)', gap: 6 }}
              onClick={() => {
                onDelete(playlist.id);
                onClose();
              }}
            >
              <Trash2 size={14} /> Delete
            </button>
          ) : (
            <span />
          )}
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="outline-pill-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary-btn green">
              Save
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
