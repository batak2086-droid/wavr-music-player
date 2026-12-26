import React, { useState, useMemo } from 'react';
import {
  Home, Search, Library, Plus, Heart, Clock, ChevronRight, ChevronLeft, X, Download, LayoutGrid,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { Artwork } from './Artwork';
import { isWavrApp } from '../utils/platform';

export function SpotifyLogo({ size = 26 }) {
  return (
    <span className="wavr-wordmark" style={{ fontSize: size }}>
      wavr
    </span>
  );
}

export function Sidebar({
  route,
  collapsed,
  onToggleCollapse,
  onNavigate,
  onCreatePlaylist,
}) {
  const { likedSongs, playlists, followedArtists, savedAlbums, recentlyPlayed, downloads } = useLibrary();
  const { contextName, isPlaying } = usePlayer();
  const [filter, setFilter] = useState('all'); // all | playlists | artists | albums
  const [showSearch, setShowSearch] = useState(false);
  const [libQuery, setLibQuery] = useState('');

  const q = libQuery.trim().toLowerCase();

  const items = useMemo(() => {
    const list = [];

    if (filter === 'all' || filter === 'playlists') {
      list.push({
        key: 'liked',
        type: 'liked',
        title: 'Liked Songs',
        sub: `Playlist • ${likedSongs.length} ${likedSongs.length === 1 ? 'song' : 'songs'}`,
        active: route.view === 'liked',
        playing: isPlaying && contextName === 'Liked Songs',
        onClick: () => onNavigate({ view: 'liked' }),
      });

      list.push({
        key: 'downloads',
        type: 'downloads',
        title: 'Downloads',
        sub: `Offline • ${downloads.length} ${downloads.length === 1 ? 'song' : 'songs'}`,
        active: route.view === 'downloads',
        playing: isPlaying && contextName === 'Downloads',
        onClick: () => onNavigate({ view: 'downloads' }),
      });

      if (recentlyPlayed.length > 0 && !q) {
        list.push({
          key: 'recent',
          type: 'recent',
          title: 'Recently Played',
          sub: `Smart list • ${recentlyPlayed.length} tracks`,
          active: route.view === 'recent',
          playing: isPlaying && contextName === 'Recently Played',
          onClick: () => onNavigate({ view: 'recent' }),
        });
      }

      for (const pl of playlists) {
        list.push({
          key: pl.id,
          type: 'playlist',
          title: pl.name,
          sub: `Playlist • ${pl.tracks.length} ${pl.tracks.length === 1 ? 'song' : 'songs'}`,
          tracks: pl.tracks,
          gradient: pl.gradient,
          active: route.view === 'custom_playlist' && route.id === pl.id,
          playing: isPlaying && contextName === pl.name,
          onClick: () => onNavigate({ view: 'custom_playlist', id: pl.id }),
        });
      }
    }

    if (filter === 'all' || filter === 'albums') {
      for (const al of savedAlbums) {
        list.push({
          key: al.id,
          type: al.type || 'album',
          title: al.name,
          sub: `${al.type === 'playlist' ? 'Playlist' : 'Album'} • ${al.owner || 'Artist'}`,
          artwork: al.artwork,
          active: route.view === 'api_playlist' && route.id === al.id,
          playing: isPlaying && contextName === al.name,
          onClick: () =>
            onNavigate({
              view: 'api_playlist',
              id: al.id,
              rawId: al.rawId,
              meta: al,
            }),
        });
      }
    }

    if (filter === 'all' || filter === 'artists') {
      for (const ar of followedArtists) {
        list.push({
          key: ar.id,
          type: 'artist',
          title: ar.name,
          sub: 'Artist',
          artwork: ar.image,
          round: true,
          active: route.view === 'artist' && route.id === ar.id,
          onClick: () => onNavigate({ view: 'artist', id: ar.id }),
        });
      }
    }

    if (!q) return list;
    return list.filter(
      (i) => i.title.toLowerCase().includes(q) || i.sub.toLowerCase().includes(q)
    );
  }, [filter, likedSongs.length, recentlyPlayed.length, playlists, savedAlbums, followedArtists, route, isPlaying, contextName, onNavigate, q]);

  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <div className="sidebar-nav-box">
        <div
          className="brand-row"
          onClick={() => onNavigate({ view: 'home' })}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate({ view: 'home' })}
        >
          <span className="wavr-wordmark brand-short">{collapsed ? 'w' : 'wavr'}</span>
        </div>

        <button
          className={`nav-item ${route.view === 'home' ? 'active' : ''}`}
          onClick={() => onNavigate({ view: 'home' })}
        >
          <Home size={22} strokeWidth={route.view === 'home' ? 2.5 : 2} />
          <span>Home</span>
        </button>

        <button
          className={`nav-item ${route.view === 'search' ? 'active' : ''}`}
          onClick={() => onNavigate({ view: 'search' })}
        >
          <Search size={22} strokeWidth={route.view === 'search' ? 2.5 : 2} />
          <span>Search</span>
        </button>

        <button
          className={`nav-item ${route.view === 'browse' ? 'active' : ''}`}
          onClick={() => onNavigate({ view: 'browse' })}
        >
          <LayoutGrid size={22} strokeWidth={route.view === 'browse' ? 2.5 : 2} />
          <span>Browse</span>
        </button>
      </div>

      <div className="library-box">
        <div className="library-header">
          <button
            className="library-toggle-btn"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand Your Library' : 'Collapse Your Library'}
          >
            <Library size={22} />
            <span className="library-header-label">Your Library</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <button
              className="icon-btn sidebar-create-btn"
              onClick={() => onCreatePlaylist?.()}
              title="Create playlist"
              aria-label="Create playlist"
            >
              <Plus size={19} />
            </button>
            <button
              className="icon-btn sidebar-create-btn"
              onClick={() => setShowSearch((v) => !v)}
              title="Search in Your Library"
              aria-label="Search in Your Library"
            >
              <Search size={16} />
            </button>
            {collapsed && (
              <button
                className="icon-btn"
                onClick={onToggleCollapse}
                aria-label="Expand sidebar"
                style={{ display: 'none' }}
              >
                <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>

        <div className="library-chips">
          {[
            { id: 'all', label: 'All' },
            { id: 'playlists', label: 'Playlists' },
            { id: 'artists', label: 'Artists' },
            { id: 'albums', label: 'Albums' },
          ].map((c) => (
            <button
              key={c.id}
              className={`chip ${filter === c.id ? 'active' : ''}`}
              onClick={() => setFilter(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        {showSearch && !collapsed && (
          <div className="library-search-row">
            <input
              className="library-search-input"
              placeholder="Search in Your Library"
              value={libQuery}
              onChange={(e) => setLibQuery(e.target.value)}
              autoFocus
            />
            {libQuery && (
              <button className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => setLibQuery('')}>
                <X size={14} />
              </button>
            )}
          </div>
        )}

        <div className="library-list">
          {items.map((item) => (
            <button
              key={item.key}
              className={`library-item ${item.active ? 'active' : ''}`}
              onClick={item.onClick}
              title={collapsed ? item.title : undefined}
            >
              {item.type === 'liked' ? (
                <div className="library-thumb liked">
                  <Heart size={20} fill="#fff" color="#fff" />
                </div>
              ) : item.type === 'downloads' ? (
                <div className="library-thumb downloads">
                  <Download size={20} color="#e3d5b8" />
                </div>
              ) : item.type === 'recent' ? (
                <div className="library-thumb recent">
                  <Clock size={20} color="#fff" />
                </div>
              ) : (
                <div className={`library-thumb ${item.round ? 'round' : ''}`}>
                  <Artwork
                    src={item.artwork}
                    alt={item.title}
                    tracks={item.tracks}
                    gradient={item.gradient}
                    round={item.round}
                    iconSize={20}
                  />
                </div>
              )}
              <div className="library-item-text">
                <div className={`library-item-title ${item.playing ? 'playing' : ''}`}>{item.title}</div>
                <div className="library-item-sub">{item.sub}</div>
              </div>
            </button>
          ))}

          {items.length === 0 && (
            <div className="library-item-text" style={{ padding: '20px 12px', color: '#888', fontSize: 13 }}>
              No matching items in your library.
            </div>
          )}
        </div>

        {!collapsed && (
          <div style={{ padding: '8px 12px 10px 12px', borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            {!isWavrApp() ? (
              <a
                href="/wavr-v2.3.apk"
                download="wavr-v2.3.apk"
                className="wavr-download-pill"
                style={{ padding: '5px 11px', fontSize: 11, textDecoration: 'none' }}
              >
                <Download size={12} />
                <span>App v2.3</span>
              </a>
            ) : (
              <span style={{ fontSize: 11, color: '#e3d5b8', fontWeight: 700 }}>Live Sync Active</span>
            )}
            <button
              className="icon-btn"
              style={{ width: 24, height: 24 }}
              onClick={onToggleCollapse}
              title="Collapse sidebar"
            >
              <ChevronLeft size={15} />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
