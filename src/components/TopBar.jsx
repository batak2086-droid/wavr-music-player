import React from 'react';
import { ChevronLeft, ChevronRight, Search, X, Bell, User, Download } from 'lucide-react';
import { isWavrApp } from '../utils/platform';
import { useAuth } from '../context/AuthContext';

export function TopBar({
  route,
  scrolled,
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  searchQuery,
  onSearchChange,
  onSearchFocus,
  searchInputRef,
  onOpenSettings,
  tintColor,
}) {
  const isSettings = route?.view === 'settings';
  const { user, openAuthModal } = useAuth();
  const initial = (user?.displayName || user?.email || user?.phoneNumber || 'W')[0].toUpperCase();

  return (
    <header
      className={`topbar ${scrolled ? 'scrolled' : ''}`}
      style={
        scrolled && tintColor
          ? { background: `linear-gradient(180deg, ${tintColor}aa 0%, rgba(8,8,7,0.86) 100%)` }
          : undefined
      }
    >
      <div className="topbar-left">
        <div className="history-btns">
          <button className="glass-circle-btn" style={{ width: 36, height: 36 }} disabled={!canGoBack} onClick={onBack} aria-label="Go back">
            <ChevronLeft size={19} />
          </button>
          <button className="glass-circle-btn" style={{ width: 36, height: 36 }} disabled={!canGoForward} onClick={onForward} aria-label="Go forward">
            <ChevronRight size={19} />
          </button>
        </div>

        {/* Mobile left glass circle: Back on subpages, User avatar / Sign-in on Home */}
        <button
          className="glass-circle-btn topbar-center-brand"
          onClick={isSettings || route?.view !== 'home' ? onBack : () => openAuthModal('options')}
          aria-label={isSettings || route?.view !== 'home' ? 'Back' : user ? 'Account' : 'Sign in'}
          style={user && route?.view === 'home' ? { overflow: 'hidden', padding: 0 } : undefined}
        >
          {route?.view !== 'home' && canGoBack ? (
            <ChevronLeft size={20} />
          ) : user?.photoURL ? (
            <img src={user.photoURL} alt="Account" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : user ? (
            <span style={{ fontSize: 15, fontWeight: 800, color: '#e3d5b8' }}>{initial}</span>
          ) : (
            <User size={19} />
          )}
        </button>

        <div className="search-bar-wrap">
          <Search size={17} className="search-bar-icon" />
          <input
            ref={searchInputRef}
            type="text"
            className="search-bar-input"
            placeholder="Search Hindi, Punjabi, global songs..."
            value={searchQuery}
            onFocus={onSearchFocus}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search songs, artists, albums, or playlists"
          />
          {searchQuery && (
            <button
              className="search-clear-btn"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Centered italic serif wavr wordmark on mobile (matches reference screenshots!) */}
      <div className="topbar-center-brand">
        <span className="wavr-wordmark">wavr</span>
      </div>

      <div className="topbar-right">
        <button
          className="wavr-auth-pill desktop-get-app"
          onClick={() => openAuthModal('options')}
          title={user ? `Signed in as ${user.displayName || user.email || user.phoneNumber}` : 'Sign in with Google or Phone OTP'}
        >
          {user?.photoURL ? (
            <img src={user.photoURL} alt="" style={{ width: 20, height: 20, borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <User size={14} />
          )}
          <span>{user ? (user.displayName?.split(' ')[0] || 'Account') : 'Sign in'}</span>
        </button>
        {!isWavrApp() && (
          <a
            href="/wavr-v2.4.apk"
            download="wavr-v2.4.apk"
            className="wavr-download-pill desktop-get-app"
            title="Download wavr-v2.4.apk for Android"
          >
            <Download size={14} />
            <span>Get App v2.4</span>
          </a>
        )}
        <button
          className="glass-circle-btn"
          onClick={onOpenSettings}
          title="Settings & Preferences"
          aria-label="Settings"
        >
          <Bell size={18} fill={isSettings ? '#e3d5b8' : 'none'} color={isSettings ? '#e3d5b8' : '#f5f2eb'} />
        </button>
      </div>
    </header>
  );
}
