import React, { useState, useRef, useEffect, useCallback } from 'react';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { loadStore, saveStore } from './utils/storage';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { PlayerBar } from './components/PlayerBar';
import { RightPanel } from './components/RightPanel';
import { ContextMenu } from './components/ContextMenu';
import { PlaylistModal } from './components/PlaylistModal';
import { FullscreenPlayer } from './components/FullscreenPlayer';
import { SongInfoModal } from './components/SongInfoModal';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { CollectionPage } from './pages/CollectionPage';
import { ArtistPage } from './pages/ArtistPage';
import { LyricsPage } from './pages/LyricsPage';
import { LibraryPage } from './pages/LibraryPage';
import { SettingsPage } from './pages/SettingsPage';
import { BrowsePage } from './pages/BrowsePage';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthModal } from './components/AuthModal';
import { NativeAuthScreen } from './components/NativeAuthScreen';
import { SplashIntro } from './components/SplashIntro';
import { JamProvider, useJam } from './context/JamContext';
import { JamModal } from './components/JamModal';
import { NewYearUpdateModal } from './components/NewYearUpdateModal';
import { useElasticBounce } from './utils/useElasticBounce';

function JamReactionsOverlay() {
  const { reactions } = useJam();
  if (!reactions || reactions.length === 0) return null;
  return (
    <div className="jam-reactions-layer" aria-hidden="true">
      {reactions.map((r) => (
        <div key={r.id} className="jam-floating-react" style={{ left: `${r.x}%` }}>
          <span className="jam-floating-emoji">{r.emoji}</span>
          {r.name && <span className="jam-floating-name">{r.name}</span>}
        </div>
      ))}
    </div>
  );
}

function SpotifyApp() {
  const {
    toasts, createPlaylist, updatePlaylist, deletePlaylist,
    addTrackToPlaylist, toggleLike,
  } = useLibrary();
  const { authModalOpen, openAuthModal, closeAuthModal } = useAuth();
  const { jamModalOpen, closeJamModal } = useJam();
  const {
    currentTrack, currentTime, duration, togglePlay, seek,
    nextTrack, prevTrack, toggleMute, toggleShuffle, cycleRepeat,
    adaptiveRgb,
  } = usePlayer();

  const [history, setHistory] = useState([{ view: 'home' }]);
  const [histIdx, setHistIdx] = useState(0);
  const route = history[histIdx] || { view: 'home' };

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [rightPanelMode, setRightPanelMode] = useState(() => loadStore('right_panel', null)); // null | now_playing | queue
  const [searchQuery, setSearchQuery] = useState('');
  const [tintColor, setTintColor] = useState('rgba(30, 50, 100, 0.72)');
  const [scrolled, setScrolled] = useState(false);
  const [dockCompact, setDockCompact] = useState(false);
  const [topbarHidden, setTopbarHidden] = useState(false);
  const lastScrollTopRef = useRef(0);

  const [menuState, setMenuState] = useState(null);
  const [playlistModal, setPlaylistModal] = useState({ open: false, playlist: null, pendingTrack: null });
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [fullscreenClosing, setFullscreenClosing] = useState(false);
  const [miniCatch, setMiniCatch] = useState(false);
  const [fullscreenMode, setFullscreenMode] = useState('player'); // player | lyrics | queue
  const closeFsTimerRef = useRef(null);
  const miniCatchTimerRef = useRef(null);
  const [songInfoTrack, setSongInfoTrack] = useState(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);

  const mainScrollRef = useRef(null);
  const searchInputRef = useRef(null);
  useElasticBounce(mainScrollRef);
  const historyRef = useRef(history);
  const histIdxRef = useRef(histIdx);
  const backStateRef = useRef({});
  historyRef.current = history;
  histIdxRef.current = histIdx;
  backStateRef.current = {
    menuState,
    songInfoTrack,
    playlistModalOpen: playlistModal.open,
    updateModalOpen,
    authModalOpen,
    jamModalOpen,
    fullscreenOpen,
    fullscreenMode,
  };

  useEffect(() => saveStore('right_panel', rightPanelMode), [rightPanelMode]);

  // Seed a clean history state on initial load so Back stays inside wavr!
  useEffect(() => {
    try {
      window.history.replaceState({ wavrRoot: true, depth: 0 }, '');
    } catch {
      // Ignore
    }
  }, []);

  const pushGuard = useCallback((tag) => {
    try {
      window.history.pushState({ wavrTag: tag, ts: Date.now() }, '');
    } catch {
      // Ignore
    }
  }, []);

  const openFullscreen = useCallback((initialMode = 'player') => {
    clearTimeout(closeFsTimerRef.current);
    setFullscreenClosing(false);
    setFullscreenMode(initialMode);
    setFullscreenOpen(true);
    pushGuard('fullscreen');
  }, [pushGuard]);

  const closeFullscreen = useCallback(() => {
    if (closeFsTimerRef.current) clearTimeout(closeFsTimerRef.current);
    if (miniCatchTimerRef.current) clearTimeout(miniCatchTimerRef.current);
    setFullscreenClosing(true);
    setMiniCatch(true);
    closeFsTimerRef.current = setTimeout(() => {
      setFullscreenOpen(false);
      setFullscreenClosing(false);
      setFullscreenMode('player');
      closeFsTimerRef.current = null;
    }, 280);
    miniCatchTimerRef.current = setTimeout(() => {
      setMiniCatch(false);
      miniCatchTimerRef.current = null;
    }, 460);
  }, []);

  const handleFullscreenModeChange = useCallback((nextMode) => {
    if (nextMode !== 'player' && fullscreenMode === 'player') {
      pushGuard('fs-sub');
    }
    setFullscreenMode(nextMode);
  }, [fullscreenMode, pushGuard]);

  const openMenu = useCallback((e, track, playlistId = null) => {
    const x = e.clientX || (e.currentTarget?.getBoundingClientRect()?.right ?? 120);
    const y = e.clientY || (e.currentTarget?.getBoundingClientRect()?.bottom ?? 120);
    setMenuState({ track, x, y, playlistId });
    pushGuard('menu');
  }, [pushGuard]);

  // Central smart step-by-step Back handler (used by browser Back, Android Back & native bridge!)
  const handleSmartBack = useCallback(() => {
    const st = backStateRef.current;
    if (st.updateModalOpen) {
      window.closeWavrUpdatePopup?.();
      return true;
    }
    if (st.menuState) {
      setMenuState(null);
      return true;
    }
    if (st.songInfoTrack) {
      setSongInfoTrack(null);
      return true;
    }
    if (st.playlistModalOpen) {
      setPlaylistModal({ open: false, playlist: null, pendingTrack: null });
      return true;
    }
    if (st.authModalOpen) {
      closeAuthModal();
      return true;
    }
    if (st.jamModalOpen) {
      closeJamModal();
      return true;
    }
    if (st.fullscreenOpen) {
      if (st.fullscreenMode !== 'player') {
        setFullscreenMode('player');
        return true;
      }
      closeFullscreen();
      return true;
    }
    if (histIdxRef.current > 0) {
      setHistIdx((i) => Math.max(0, i - 1));
      if (mainScrollRef.current) mainScrollRef.current.scrollTop = 0;
      return true;
    }
    return false;
  }, [closeAuthModal, closeFullscreen]);

  // If Android app opened browser with ?openAuth=google, open Sign-in modal automatically!
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('openAuth') === 'google') {
        openAuthModal();
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {
      // Ignore
    }
  }, [openAuthModal]);

  useEffect(() => {
    const onPopState = () => {
      const handled = handleSmartBack();
      if (handled) {
        // Keep history guard alive when we still have UI/screens to pop
        try {
          window.history.pushState({ wavrGuard: true }, '');
        } catch {
          // Ignore
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    window.handleWavrBack = handleSmartBack;
    return () => {
      window.removeEventListener('popstate', onPopState);
      delete window.handleWavrBack;
    };
  }, [handleSmartBack]);

  // Automatic Live-Sync check: whenever app returns to foreground (e.g. Android APK),
  // check if a newer JS bundle was deployed on Vercel and auto-reload immediately!
  useEffect(() => {
    const getCurrentBundle = () => {
      const s = document.querySelector('script[type="module"][src*="/assets/index-"]');
      return s?.getAttribute('src') || '';
    };
    const checkUpdate = async () => {
      const cur = getCurrentBundle();
      if (!cur || !window.location.protocol.startsWith('http')) return;
      try {
        const res = await fetch(`/index.html?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const html = await res.text();
        const match = html.match(/\/assets\/index-[^"]+\.js/);
        if (match && match[0] !== cur) {
          window.location.reload();
        }
      } catch {
        // Offline — ignore
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') checkUpdate();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const navigate = useCallback((nextRoute) => {
    setHistory((prev) => {
      const current = prev[histIdx];
      if (current && current.view === nextRoute.view && current.id === nextRoute.id && current.rawId === nextRoute.rawId) {
        return prev;
      }
      const trimmed = prev.slice(0, histIdx + 1);
      trimmed.push(nextRoute);
      setHistIdx(trimmed.length - 1);
      pushGuard(`route:${nextRoute.view}`);
      return trimmed;
    });
    setMenuState(null);
    setDockCompact(false);
    setTopbarHidden(false);
    lastScrollTopRef.current = 0;
    if (mainScrollRef.current) mainScrollRef.current.scrollTop = 0;
  }, [histIdx, pushGuard]);

  const goBack = useCallback(() => {
    if (histIdx > 0) {
      setHistIdx((i) => i - 1);
      if (mainScrollRef.current) mainScrollRef.current.scrollTop = 0;
    }
  }, [histIdx]);

  const goForward = useCallback(() => {
    if (histIdx < history.length - 1) {
      setHistIdx((i) => i + 1);
      if (mainScrollRef.current) mainScrollRef.current.scrollTop = 0;
    }
  }, [histIdx, history.length]);

  const handleSearchChange = useCallback((val) => {
    setSearchQuery(val);
    if (route.view !== 'search') {
      navigate({ view: 'search' });
    }
  }, [navigate, route.view]);

  const handleToggleRightPanel = useCallback((mode) => {
    setRightPanelMode((prev) => (prev === mode ? null : mode));
  }, []);

  const handleToggleLyrics = useCallback(() => {
    if (route.view === 'lyrics') goBack();
    else navigate({ view: 'lyrics' });
  }, [goBack, navigate, route.view]);

  const handleOpenMenu = openMenu;

  const handleCreatePlaylistOpen = useCallback((pendingTrack = null) => {
    setPlaylistModal({ open: true, playlist: null, pendingTrack });
    pushGuard('modal');
  }, [pushGuard]);

  const handleEditPlaylistOpen = useCallback((playlist) => {
    setPlaylistModal({ open: true, playlist, pendingTrack: null });
    pushGuard('modal');
  }, [pushGuard]);

  const handleSavePlaylist = useCallback((data) => {
    if (playlistModal.playlist) {
      updatePlaylist(playlistModal.playlist.id, data);
    } else {
      const created = createPlaylist(data.name, data.description);
      if (data.gradient) updatePlaylist(created.id, { gradient: data.gradient });
      if (playlistModal.pendingTrack) {
        addTrackToPlaylist(created.id, playlistModal.pendingTrack);
      }
      navigate({ view: 'custom_playlist', id: created.id });
    }
  }, [addTrackToPlaylist, createPlaylist, navigate, playlistModal.pendingTrack, playlistModal.playlist, updatePlaylist]);

  const handleDeletePlaylist = useCallback((playlistId) => {
    deletePlaylist(playlistId);
    if (route.view === 'custom_playlist' && route.id === playlistId) {
      navigate({ view: 'home' });
    }
  }, [deletePlaylist, navigate, route.id, route.view]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      const isInput = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        navigate({ view: 'search' });
        return;
      }

      if (isInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight' && e.shiftKey) {
        e.preventDefault();
        nextTrack(false);
      } else if (e.key === 'ArrowLeft' && e.shiftKey) {
        e.preventDefault();
        prevTrack();
      } else if (e.key === 'ArrowRight' && currentTrack) {
        seek(Math.min(duration, currentTime + 5));
      } else if (e.key === 'ArrowLeft' && currentTrack) {
        seek(Math.max(0, currentTime - 5));
      } else if (e.key.toLowerCase() === 'm') {
        toggleMute();
      } else if (e.key.toLowerCase() === 'l' && currentTrack) {
        toggleLike(currentTrack);
      } else if (e.key.toLowerCase() === 's') {
        toggleShuffle();
      } else if (e.key.toLowerCase() === 'r') {
        cycleRepeat();
      } else if (e.key.toLowerCase() === 'q') {
        handleToggleRightPanel('queue');
      } else if (e.key.toLowerCase() === 'f' && currentTrack) {
        setFullscreenOpen((v) => !v);
      } else if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
        navigate({ view: 'search' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentTrack, currentTime, duration, togglePlay, nextTrack, prevTrack,
    seek, toggleMute, toggleLike, toggleShuffle, cycleRepeat,
    handleToggleRightPanel, navigate,
  ]);

  const handleMainScroll = (e) => {
    const top = e.currentTarget.scrollTop;
    setScrolled(top > 40);
    const delta = top - lastScrollTopRef.current;
    if (top < 40) {
      setDockCompact(false);
      setTopbarHidden(false);
    } else if (delta > 3 && top > 56) {
      setTopbarHidden(true);
      if (currentTrack) setDockCompact(true);
    } else if (delta < -6) {
      setTopbarHidden(false);
      setDockCompact(false);
    }
    lastScrollTopRef.current = top;
  };

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <Sidebar
        route={route}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        onNavigate={navigate}
        onCreatePlaylist={() => handleCreatePlaylistOpen(null)}
      />

      <main className="main-view">
        <TopBar
          route={route}
          scrolled={scrolled}
          hidden={topbarHidden}
          canGoBack={histIdx > 0}
          canGoForward={histIdx < history.length - 1}
          onBack={goBack}
          onForward={goForward}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          onSearchFocus={() => {
            if (route.view !== 'search') navigate({ view: 'search' });
          }}
          searchInputRef={searchInputRef}
          onOpenSettings={() => navigate({ view: 'settings' })}
          tintColor={route.view === 'lyrics' ? tintColor : null}
        />

        <div className="main-scroll" ref={mainScrollRef} onScroll={handleMainScroll}>
          <div className="bounce-stage">
          <div
            className="ambient-backdrop"
            style={{
              background: currentTrack
                ? `linear-gradient(180deg, rgba(${adaptiveRgb}, 0.56) 0%, rgba(18, 18, 18, 0) 100%)`
                : `linear-gradient(180deg, ${tintColor} 0%, rgba(18, 18, 18, 0) 100%)`,
              height: route.view === 'lyrics' ? '100%' : '360px',
            }}
          />

          <div key={`${route.view}-${route.id || ''}-${route.rawId || ''}`} className="route-transition">
          {route.view === 'home' && (
            <HomePage
              onNavigate={navigate}
              onTintChange={setTintColor}
            />
          )}

          {route.view === 'search' && (
            <SearchPage
              query={searchQuery}
              onQueryChange={setSearchQuery}
              onNavigate={navigate}
              onOpenMenu={handleOpenMenu}
              onTintChange={setTintColor}
            />
          )}

          {(route.view === 'liked' ||
            route.view === 'recent' ||
            route.view === 'downloads' ||
            route.view === 'custom_playlist' ||
            route.view === 'api_playlist') && (
            <CollectionPage
              route={route}
              onNavigate={navigate}
              onOpenMenu={handleOpenMenu}
              onEditPlaylist={handleEditPlaylistOpen}
              onTintChange={setTintColor}
            />
          )}

          {route.view === 'artist' && (
            <ArtistPage
              artistId={route.id}
              onNavigate={navigate}
              onOpenMenu={handleOpenMenu}
              onTintChange={setTintColor}
            />
          )}

          {route.view === 'lyrics' && (
            <LyricsPage onTintChange={setTintColor} />
          )}

          {route.view === 'library' && (
            <LibraryPage
              onNavigate={navigate}
              onCreatePlaylist={() => handleCreatePlaylistOpen(null)}
            />
          )}

          {route.view === 'settings' && (
            <SettingsPage onTintChange={setTintColor} />
          )}

          {route.view === 'browse' && (
            <BrowsePage
              onNavigate={navigate}
              onOpenMenu={handleOpenMenu}
              onTintChange={setTintColor}
            />
          )}
          </div>

          {route.view !== 'lyrics' && (
            <footer className="wavr-credit-footer">
              <div className="wavr-credit-pill">
                Made with <span aria-label="love">❤️</span> <strong>Harsh Tiwari</strong>
              </div>
            </footer>
          )}
          </div>
        </div>
      </main>

      <RightPanel
        mode={rightPanelMode}
        onChangeMode={setRightPanelMode}
        onClose={() => setRightPanelMode(null)}
        onNavigateArtist={(id) => navigate({ view: 'artist', id })}
        onOpenLyrics={() => navigate({ view: 'lyrics' })}
      />

      <PlayerBar
        route={route}
        dockCompact={dockCompact && Boolean(currentTrack)}
        miniCatch={miniCatch}
        onExpandDock={() => setDockCompact(false)}
        rightPanelMode={rightPanelMode}
        onToggleRightPanel={handleToggleRightPanel}
        onToggleLyrics={handleToggleLyrics}
        onOpenFullscreen={() => currentTrack && openFullscreen('player')}
        onNavigateArtist={(id) => navigate({ view: 'artist', id })}
        onNavigateAlbum={(id) => navigate({ view: 'api_playlist', id, rawId: id.split(':')[1] })}
        onNavigate={navigate}
        onCreatePlaylist={() => handleCreatePlaylistOpen(null)}
      />

      <ContextMenu
        state={menuState}
        onClose={() => setMenuState(null)}
        onNavigateArtist={(id) => navigate({ view: 'artist', id })}
        onNavigateAlbum={(id) => navigate({ view: 'api_playlist', id, rawId: id.split(':')[1] })}
        onCreatePlaylist={(track) => handleCreatePlaylistOpen(track)}
        onShowSongInfo={(track) => {
          setSongInfoTrack(track);
          pushGuard('songinfo');
        }}
      />

      <PlaylistModal
        isOpen={playlistModal.open}
        playlist={playlistModal.playlist}
        onClose={() => setPlaylistModal({ open: false, playlist: null, pendingTrack: null })}
        onSave={handleSavePlaylist}
        onDelete={handleDeletePlaylist}
      />

      <FullscreenPlayer
        isOpen={fullscreenOpen}
        isClosing={fullscreenClosing}
        mode={fullscreenMode}
        onModeChange={handleFullscreenModeChange}
        onClose={closeFullscreen}
        onOpenMenu={handleOpenMenu}
      />

      <SongInfoModal
        track={songInfoTrack}
        onClose={() => setSongInfoTrack(null)}
      />

      <AuthModal />

      <JamModal />

      <NewYearUpdateModal onOpenChange={setUpdateModalOpen} />

      <JamReactionsOverlay />

      {toasts.length > 0 && (
        <div className="toast-stack" role="status" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.type}`}>
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const isNativeAuth =
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('nativeAuth') === '1' ||
      sessionStorage.getItem('wavr_native_auth') === '1');

  if (isNativeAuth) {
    return <NativeAuthScreen />;
  }

  return (
    <LibraryProvider>
      <AuthProvider>
        <PlayerProvider>
          <JamProvider>
            <SpotifyApp />
            <SplashIntro />
          </JamProvider>
        </PlayerProvider>
      </AuthProvider>
    </LibraryProvider>
  );
}
