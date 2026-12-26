import React, { useState } from 'react';
import {
  Search, Lock, RefreshCw, User, Users, Puzzle, Wifi, Smartphone,
  ChevronRight, Trash2, Moon, SlidersHorizontal, Keyboard, Download,
  Infinity as InfinityIcon, HardDrive, Archive, Globe,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { loadStore, saveStore } from '../utils/storage';
import { formatTime } from '../utils/format';
import { isWavrApp, getAppVersion, reloadLatestApp } from '../utils/platform';
import { formatBytes } from '../utils/offlineStore';

export function SettingsPage({ onTintChange }) {
  const { likedSongs, playlists, downloads, totalDownloadBytes, clearDownloads, resetAllData, showToast } = useLibrary();
  const { user, openAuthModal, signOutUser } = useAuth();
  const {
    mediaSessionEnabled, setMediaSessionEnabled,
    lyricsOffset, setLyricsOffset,
    sleepRemaining, setSleepTimer,
    autoPlayEnabled, setAutoPlayEnabled,
  } = usePlayer();

  const [query, setQuery] = useState('');
  const [quality, setQuality] = useState(() => loadStore('audio_quality', '320kbps'));
  const [directStream, setDirectStream] = useState(() => loadStore('direct_stream', true));
  const [showShortcuts, setShowShortcuts] = useState(false);

  React.useEffect(() => {
    onTintChange?.('rgba(40, 35, 28, 0.35)');
  }, [onTintChange]);

  const cycleQuality = () => {
    const order = ['320kbps', '160kbps', '96kbps'];
    const next = order[(order.indexOf(quality) + 1) % order.length];
    setQuality(next);
    saveStore('audio_quality', next);
    showToast(`Audio quality set to ${next}`, 'success');
  };

  const cycleSleep = () => {
    const next = sleepRemaining > 0 ? 0 : 30;
    setSleepTimer(next);
  };

  const q = query.trim().toLowerCase();
  const matches = (...terms) => !q || terms.some((t) => t.toLowerCase().includes(q));

  return (
    <div className="settings-page ambient-content">
      <h1 className="settings-hero-title">Settings</h1>

      <div className="settings-search">
        <Search size={18} style={{ position: 'absolute', left: 15, top: '50%', transform: 'translateY(-50%)', color: '#8c867c' }} />
        <input
          placeholder="Search settings"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {/* Top Account Profile Card — shows signed-in name/email/avatar immediately */}
      {matches('account', 'profile', 'google', 'sign in', 'login', 'signed') && (
        <div className="settings-card">
          <div
            className="settings-row"
            style={{ cursor: 'pointer' }}
            onClick={openAuthModal}
          >
            <div className="settings-row-left">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Profile'}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    objectFit: 'cover',
                    flexShrink: 0,
                    border: '2px solid rgba(227, 213, 184, 0.5)',
                  }}
                />
              ) : user ? (
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #eadec4 0%, #9b8458 100%)',
                    color: '#12100d',
                    fontSize: 19,
                    fontWeight: 900,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {(user.displayName || user.email || 'W')[0].toUpperCase()}
                </div>
              ) : (
                <User size={22} color="#e3d5b8" />
              )}
              <div style={{ minWidth: 0 }}>
                <div className="settings-row-title" style={{ fontSize: 15.5, fontWeight: 800 }}>
                  {user ? (user.displayName || 'wavr Listener') : 'Sign in with Google'}
                </div>
                <div className="settings-row-sub">
                  {user ? `${user.email || 'Signed in'} • Google Account` : 'Not signed in — tap to continue'}
                </div>
              </div>
            </div>
            {user ? (
              <button
                type="button"
                className="outline-pill-btn"
                style={{ fontSize: 11.5, padding: '5px 12px', color: '#ff7a85', borderColor: 'rgba(255,122,133,0.4)' }}
                onClick={(e) => {
                  e.stopPropagation();
                  signOutUser();
                }}
              >
                Sign out
              </button>
            ) : (
              <span className="wavr-download-pill" style={{ padding: '6px 14px' }}>Sign in</span>
            )}
          </div>
        </div>
      )}

      {matches('lock screen', 'player', 'notification', 'media session') && (
        <div className="settings-card">
          <div className="settings-row">
            <div className="settings-row-left">
              <Lock size={20} color="#f5f2eb" />
              <div>
                <div className="settings-row-title">Lock screen player</div>
                <div className="settings-row-sub">
                  {mediaSessionEnabled
                    ? 'Media controls enabled on lock screen & Bluetooth'
                    : 'Off — tap switch to enable OS media controls'}
                </div>
              </div>
            </div>
            <button
              className={`toggle-switch ${mediaSessionEnabled ? 'on' : ''}`}
              onClick={() => setMediaSessionEnabled(!mediaSessionEnabled)}
              role="switch"
              aria-checked={mediaSessionEnabled}
              aria-label="Lock screen player"
            >
              <span className="toggle-knob" />
            </button>
          </div>
        </div>
      )}

      {(matches('updates', 'version') || matches('account', 'library') || matches('listen together', 'share')) && (
        <div className="settings-card">
          {matches('updates', 'version') && (
            <button className="settings-row" onClick={() => showToast(`wavr v${getAppVersion() || '2.6.0'} is up to date`, 'success')}>
              <div className="settings-row-left">
                <RefreshCw size={20} />
                <div>
                  <div className="settings-row-title">Check for updates</div>
                  <div className="settings-row-sub">Version {getAppVersion() || '2.6.0'} — Live Sync Enabled</div>
                </div>
              </div>
              <ChevronRight size={18} color="#706b62" />
            </button>
          )}

          {matches('account', 'integrations', 'library', 'playlists', 'liked', 'google') && (
            <button className="settings-row" onClick={openAuthModal}>
              <div className="settings-row-left">
                <User size={20} />
                <div>
                  <div className="settings-row-title">Account & integrations</div>
                  <div className="settings-row-sub">
                    {user ? `Signed in as ${user.email || user.displayName}` : 'Not signed in'}
                  </div>
                </div>
              </div>
              <ChevronRight size={18} color="#706b62" />
            </button>
          )}

          {matches('listen together', 'share', 'link') && (
            <button
              className="settings-row"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href);
                showToast('App link copied to share!', 'success');
              }}
            >
              <div className="settings-row-left">
                <Users size={20} />
                <div>
                  <div className="settings-row-title">Share wavr</div>
                  <div className="settings-row-sub">Copy the web player link to listen with friends</div>
                </div>
              </div>
              <ChevronRight size={18} color="#706b62" />
            </button>
          )}
        </div>
      )}

      <div className="settings-group-label">ANDROID APP</div>
      <div className="settings-card">
        {isWavrApp() ? (
          <button className="settings-row" onClick={reloadLatestApp}>
            <div className="settings-row-left">
              <RefreshCw size={20} color="#e3d5b8" />
              <div>
                <div className="settings-row-title">wavr Android App (Live Sync)</div>
                <div className="settings-row-sub">
                  v{getAppVersion() || '2.1.0'} • Auto-synced with live website • Tap to refresh
                </div>
              </div>
            </div>
            <span className="wavr-download-pill" style={{ padding: '5px 12px' }}>Sync</span>
          </button>
        ) : (
          <a
            href="/wavr-v2.7.apk"
            download="wavr-v2.7.apk"
            className="settings-row"
            style={{ textDecoration: 'none' }}
          >
            <div className="settings-row-left">
              <Download size={20} color="#e3d5b8" />
              <div>
                <div className="settings-row-title">Download wavr Android App (v2.7)</div>
                <div className="settings-row-sub">wavr-v2.7.apk • True Fullscreen • Mirror Glass • Native Google Sign-In</div>
              </div>
            </div>
            <span className="wavr-download-pill" style={{ padding: '5px 12px' }}>APK</span>
          </a>
        )}
      </div>

      <div className="settings-group-label">AUDIO QUALITY</div>
      <div className="settings-card">
        {matches('sources', 'jiosaavn', 'audius', 'api', 'lrclib') && (
          <div className="settings-row">
            <div className="settings-row-left">
              <Puzzle size={20} />
              <div>
                <div className="settings-row-title">Sources</div>
                <div className="settings-row-sub">JioSaavn (India 320kbps) → Audius (Global) → LRCLIB</div>
              </div>
            </div>
            <ChevronRight size={18} color="#706b62" />
          </div>
        )}

        {matches('direct stream', 'full', 'playback') && (
          <div className="settings-row">
            <div className="settings-row-left">
              <Wifi size={20} />
              <div>
                <div className="settings-row-title">Direct Source Stream</div>
                <div className="settings-row-sub">Auto-failover across 320kbps mirrors</div>
              </div>
            </div>
            <button
              className={`toggle-switch ${directStream ? 'on' : ''}`}
              onClick={() => {
                const next = !directStream;
                setDirectStream(next);
                saveStore('direct_stream', next);
              }}
              role="switch"
              aria-checked={directStream}
            >
              <span className="toggle-knob" />
            </button>
          </div>
        )}

        {matches('quality', 'wifi', 'mobile', '320kbps', '160kbps', '96kbps', 'lossless') && (
          <button className="settings-row" onClick={cycleQuality}>
            <div className="settings-row-left">
              <Smartphone size={20} />
              <div>
                <div className="settings-row-title">Streaming Quality</div>
                <div className="settings-row-sub">Tap to cycle 320kbps / 160kbps / 96kbps</div>
              </div>
            </div>
            <span style={{ color: '#e3d5b8', fontWeight: 700, fontSize: 13 }}>{quality}</span>
          </button>
        )}

        {matches('sleep', 'timer') && (
          <button className="settings-row" onClick={cycleSleep}>
            <div className="settings-row-left">
              <Moon size={20} />
              <div>
                <div className="settings-row-title">Sleep timer</div>
                <div className="settings-row-sub">Auto-pause playback after a set duration</div>
              </div>
            </div>
            <span style={{ color: '#e3d5b8', fontWeight: 700, fontSize: 13 }}>
              {sleepRemaining > 0 ? formatTime(sleepRemaining) : 'Off'}
            </span>
          </button>
        )}

        {matches('autoplay', 'playback', 'similar', 'radio', 'auto') && (
          <div className="settings-row">
            <div className="settings-row-left">
              <InfinityIcon size={20} color="#e3d5b8" />
              <div>
                <div className="settings-row-title">AutoPlay Similar Music</div>
                <div className="settings-row-sub">Automatically play matching mood & language songs next</div>
              </div>
            </div>
            <button
              className={`toggle-switch ${autoPlayEnabled ? 'on' : ''}`}
              onClick={() => setAutoPlayEnabled(!autoPlayEnabled)}
              role="switch"
              aria-checked={autoPlayEnabled}
              aria-label="Toggle AutoPlay"
            >
              <span className="toggle-knob" />
            </button>
          </div>
        )}

        {matches('lyrics', 'offset', 'sync') && (
          <div className="settings-row">
            <div className="settings-row-left">
              <SlidersHorizontal size={20} />
              <div style={{ flex: 1 }}>
                <div className="settings-row-title">Lyrics offset</div>
                <input
                  type="range"
                  min={-3}
                  max={3}
                  step={0.1}
                  value={lyricsOffset}
                  onChange={(e) => setLyricsOffset(parseFloat(e.target.value))}
                  style={{ width: '100%', marginTop: 6, accentColor: '#e3d5b8' }}
                />
              </div>
            </div>
            <span style={{ color: '#e3d5b8', fontWeight: 700, fontSize: 13, minWidth: 44, textAlign: 'right' }}>
              {lyricsOffset >= 0 ? '+' : ''}{lyricsOffset.toFixed(1)}s
            </span>
          </div>
        )}
      </div>

      <div className="settings-group-label">CONTROLS & DATA</div>
      <div className="settings-card">
        <button
          className="settings-row"
          onClick={() => {
            try {
              const data = JSON.stringify({ likedSongs, playlists, exportedAt: new Date().toISOString() }, null, 2);
              const blob = new Blob([data], { type: 'application/json' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = 'wavr-backup.json';
              a.click();
              showToast('Library backup downloaded!', 'success');
            } catch {
              showToast('Could not export backup', 'error');
            }
          }}
        >
          <div className="settings-row-left">
            <Archive size={20} />
            <div>
              <div className="settings-row-title">Backup Library</div>
              <div className="settings-row-sub">Export your liked songs & playlists as JSON</div>
            </div>
          </div>
          <ChevronRight size={18} color="#706b62" />
        </button>

        <div className="settings-row">
          <div className="settings-row-left">
            <HardDrive size={20} />
            <div>
              <div className="settings-row-title">In-App Storage</div>
              <div className="settings-row-sub">
                {downloads.length} offline {downloads.length === 1 ? 'song' : 'songs'} ({formatBytes(totalDownloadBytes)}) • {likedSongs.length} liked • {playlists.length} playlists
              </div>
            </div>
          </div>
          {downloads.length > 0 && (
            <button
              className="outline-pill-btn"
              style={{ fontSize: 11, padding: '4px 10px', color: '#ff7a85', borderColor: 'rgba(255,122,133,0.4)' }}
              onClick={clearDownloads}
            >
              Clear
            </button>
          )}
        </div>

        <div className="settings-row">
          <div className="settings-row-left">
            <Globe size={20} />
            <div>
              <div className="settings-row-title">Language</div>
              <div className="settings-row-sub">English • Hindi • Punjabi • Tamil • Telugu</div>
            </div>
          </div>
        </div>

        <button className="settings-row" onClick={() => setShowShortcuts((v) => !v)}>
          <div className="settings-row-left">
            <Keyboard size={20} />
            <div>
              <div className="settings-row-title">Keyboard Shortcuts</div>
              <div className="settings-row-sub">Space, ←/→, M, L, S, R, Q, F, /</div>
            </div>
          </div>
          <ChevronRight size={18} color="#706b62" style={{ transform: showShortcuts ? 'rotate(90deg)' : undefined, transition: 'transform 0.15s' }} />
        </button>

        {showShortcuts && (
          <div style={{ padding: '12px 18px 18px 18px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <div className="shortcut-grid">
              <span>Play / Pause</span><span className="kbd">Space</span>
              <span>Seek ±5s</span><span className="kbd">← / →</span>
              <span>Prev / Next</span><span className="kbd">Shift + ← / →</span>
              <span>Mute</span><span className="kbd">M</span>
              <span>Like song</span><span className="kbd">L</span>
              <span>Shuffle / Repeat</span><span className="kbd">S / R</span>
              <span>Queue panel</span><span className="kbd">Q</span>
              <span>Fullscreen</span><span className="kbd">F</span>
              <span>Search</span><span className="kbd">/ or Ctrl+K</span>
            </div>
          </div>
        )}

        <button
          className="settings-row"
          onClick={() => resetAllData()}
        >
          <div className="settings-row-left">
            <Trash2 size={20} color="#ff7a85" />
            <div>
              <div className="settings-row-title" style={{ color: '#ff7a85' }}>Reset Local Library</div>
              <div className="settings-row-sub">Clear liked songs, playlists & recent history</div>
            </div>
          </div>
        </button>
      </div>
    </div>
  );
}
