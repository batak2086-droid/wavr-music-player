import React, { useState } from 'react';
import { X, Radio, Copy, Share2, RefreshCw, LogOut, Users } from 'lucide-react';
import { useJam } from '../context/JamContext';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';

const EMOJIS = ['🔥', '❤️', '✨', '😭', '🎉', '👑'];

export function JamModal() {
  const {
    roomCode, isInJam, status, transport, lastSyncError, memberList, memberCount,
    jamModalOpen, closeJamModal, createRoom, joinRoom,
    leaveRoom, sendReaction, requestSync, shareUrl,
  } = useJam();
  const { showToast } = useLibrary();
  const { currentTrack } = usePlayer();
  const [codeInput, setCodeInput] = useState('');

  if (!jamModalOpen) return null;

  const formattedCode = roomCode ? `${roomCode.slice(0, 3)}-${roomCode.slice(3)}` : '';

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      showToast('Jam code copied!', 'success');
    } catch {
      showToast(`Code: ${roomCode}`, 'info');
    }
  };

  const shareJam = async () => {
    const text = `Listen together on wavr Jam!\nCode: ${roomCode}\n${shareUrl}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'wavr Jam', text, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(text);
        showToast('Jam invite link copied!', 'success');
      }
    } catch {
      // Dismissed
    }
  };

  const handleJoin = (e) => {
    e.preventDefault();
    // Allow pasting full invite link OR dashed code like W4V-8R2
    const urlMatch = codeInput.match(/[?&]jam=([A-Za-z0-9]{6})/i);
    const target = urlMatch ? urlMatch[1] : codeInput;
    const ok = joinRoom(target);
    if (ok) setCodeInput('');
  };

  return (
    <div className="modal-overlay" onClick={closeJamModal}>
      <div className="modal-card jam-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Jam Together">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className={`jam-icon-badge ${isInJam ? 'live' : ''}`}>
              <Radio size={18} />
            </div>
            <div>
              <h3 className="modal-title" style={{ fontSize: 19 }}>Jam Together</h3>
              <div style={{ fontSize: 12, color: 'var(--text-subdued)' }}>
                {isInJam
                  ? status === 'live'
                    ? `Live • ${memberCount || 1} listening`
                    : 'Connecting…'
                  : 'Listen in sync with friends'}
              </div>
            </div>
          </div>
          <button className="icon-btn" onClick={closeJamModal} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {!isInJam ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <button type="button" className="jam-primary-btn" onClick={createRoom}>
              <Radio size={17} />
              <span>Start a Live Jam</span>
            </button>

            <div className="jam-divider"><span>OR JOIN WITH CODE</span></div>

            <form onSubmit={handleJoin} className="jam-join-row">
              <input
                type="text"
                className="form-input jam-code-input"
                placeholder="Paste code or invite link"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.trim().toUpperCase())}
              />
              <button type="submit" className="primary-btn green" style={{ padding: '10px 18px', whiteSpace: 'nowrap' }}>
                Join
              </button>
            </form>

            <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.5 }}>
              Same song, exact same second — works live on web &amp; APK with zero setup.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="jam-code-box">
              <div className="jam-live-chip">
                <span className="jam-live-dot" />
                <span>
                  {status === 'live'
                    ? transport === 'ws'
                      ? 'LIVE • REALTIME WS'
                      : 'LIVE • SYNC ACTIVE'
                    : 'CONNECTING…'}
                </span>
              </div>
              {lastSyncError && (
                <div style={{ fontSize: 11.5, color: '#ff8a95', fontWeight: 700 }}>
                  {lastSyncError}
                </div>
              )}
              <div className="jam-code-text">{formattedCode}</div>
              {currentTrack && (
                <div className="jam-now-playing">
                  Now playing: <strong>{currentTrack.title}</strong>
                </div>
              )}
              <div className="jam-code-actions">
                <button type="button" className="jam-chip-btn" onClick={copyCode}>
                  <Copy size={14} /> Copy
                </button>
                <button type="button" className="jam-chip-btn primary" onClick={shareJam}>
                  <Share2 size={14} /> Invite Friends
                </button>
              </div>
            </div>

            {memberList.length > 0 && (
              <div className="jam-members">
                <Users size={14} color="var(--accent)" />
                <span>{memberList.map((m) => (m.isMe ? 'You' : m.name)).join(', ')}</span>
              </div>
            )}

            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-subdued)', marginBottom: 8, letterSpacing: '0.04em' }}>
                SEND LIVE REACTION
              </div>
              <div className="jam-emoji-row">
                {EMOJIS.map((em) => (
                  <button key={em} type="button" className="jam-emoji-btn" onClick={() => sendReaction(em)}>
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button type="button" className="jam-chip-btn" onClick={requestSync} style={{ justifyContent: 'center', height: 40 }}>
                <RefreshCw size={15} /> Sync Now
              </button>
              <button type="button" className="jam-chip-btn danger" onClick={leaveRoom} style={{ justifyContent: 'center', height: 40 }}>
                <LogOut size={15} /> Leave Jam
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
