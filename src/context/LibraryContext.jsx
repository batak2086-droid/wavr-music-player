import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { loadStore, saveStore, clearAllStore } from '../utils/storage';
import { uid } from '../utils/format';
import { PLAYLIST_GRADIENTS } from '../utils/color';

const LibraryContext = createContext(null);

const DEFAULT_PLAYLISTS = [
  {
    id: 'pl_favorites_mix',
    name: 'My Chill Mix',
    description: 'Late-night grooves, ambient textures, and smooth vocals.',
    gradient: PLAYLIST_GRADIENTS[0],
    createdAt: new Date().toISOString(),
    tracks: [],
  },
];

const isValidSource = (x) => x && (x.source === 'saavn' || x.source === 'audius');
const isFullTrackItem = (t) => isValidSource(t) && t.isFullTrack !== false;

export function LibraryProvider({ children }) {
  const [likedSongs, setLikedSongs] = useState(() =>
    loadStore('liked_songs', []).filter(isFullTrackItem)
  );
  const [playlists, setPlaylists] = useState(() =>
    loadStore('playlists', DEFAULT_PLAYLISTS).map((pl) => ({
      ...pl,
      tracks: (pl.tracks || []).filter(isFullTrackItem),
    }))
  );
  const [followedArtists, setFollowedArtists] = useState(() =>
    loadStore('followed_artists', []).filter(isValidSource)
  );
  const [savedAlbums, setSavedAlbums] = useState(() =>
    loadStore('saved_albums', []).filter(isValidSource)
  );
  const [recentlyPlayed, setRecentlyPlayed] = useState(() =>
    loadStore('recently_played', []).filter(isFullTrackItem)
  );
  const [recentSearches, setRecentSearches] = useState(() => loadStore('recent_searches', []));
  const [toasts, setToasts] = useState([]);

  useEffect(() => saveStore('liked_songs', likedSongs), [likedSongs]);
  useEffect(() => saveStore('playlists', playlists), [playlists]);
  useEffect(() => saveStore('followed_artists', followedArtists), [followedArtists]);
  useEffect(() => saveStore('saved_albums', savedAlbums), [savedAlbums]);
  useEffect(() => saveStore('recently_played', recentlyPlayed), [recentlyPlayed]);
  useEffect(() => saveStore('recent_searches', recentSearches), [recentSearches]);

  const showToast = useCallback((message, type = 'info') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  const likedIds = useMemo(() => new Set(likedSongs.map((t) => t.id)), [likedSongs]);
  const isLiked = useCallback((trackId) => likedIds.has(trackId), [likedIds]);

  const toggleLike = useCallback((track) => {
    if (!track) return;
    setLikedSongs((prev) => {
      const exists = prev.some((t) => t.id === track.id);
      if (exists) {
        showToast('Removed from Liked Songs');
        return prev.filter((t) => t.id !== track.id);
      }
      showToast('Added to Liked Songs', 'success');
      return [{ ...track, addedAt: new Date().toISOString() }, ...prev];
    });
  }, [showToast]);

  const createPlaylist = useCallback((name, description = '') => {
    const index = playlists.length;
    const pl = {
      id: uid('pl'),
      name: (name || `My Playlist #${index + 1}`).trim(),
      description: description.trim(),
      gradient: PLAYLIST_GRADIENTS[index % PLAYLIST_GRADIENTS.length],
      createdAt: new Date().toISOString(),
      tracks: [],
    };
    setPlaylists((prev) => [pl, ...prev]);
    showToast(`Created "${pl.name}"`, 'success');
    return pl;
  }, [playlists.length, showToast]);

  const updatePlaylist = useCallback((playlistId, updates) => {
    setPlaylists((prev) =>
      prev.map((pl) => (pl.id === playlistId ? { ...pl, ...updates } : pl))
    );
    showToast('Playlist updated', 'success');
  }, [showToast]);

  const deletePlaylist = useCallback((playlistId) => {
    setPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));
    showToast('Deleted from Your Library');
  }, [showToast]);

  const addTrackToPlaylist = useCallback((playlistId, track) => {
    if (!track) return;
    let added = false;
    let plName = '';
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        plName = pl.name;
        if (pl.tracks.some((t) => t.id === track.id)) return pl;
        added = true;
        return {
          ...pl,
          tracks: [...pl.tracks, { ...track, addedAt: new Date().toISOString() }],
        };
      })
    );
    setTimeout(() => {
      if (added) showToast(`Added to ${plName || 'playlist'}`, 'success');
      else showToast(`Already in ${plName || 'playlist'}`);
    }, 0);
  }, [showToast]);

  const removeTrackFromPlaylist = useCallback((playlistId, trackId) => {
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? { ...pl, tracks: pl.tracks.filter((t) => t.id !== trackId) }
          : pl
      )
    );
    showToast('Removed from playlist');
  }, [showToast]);

  const isFollowingArtist = useCallback(
    (artistId) => followedArtists.some((a) => a.id === artistId),
    [followedArtists]
  );

  const toggleFollowArtist = useCallback((artist) => {
    if (!artist?.id) return;
    setFollowedArtists((prev) => {
      const exists = prev.some((a) => a.id === artist.id);
      if (exists) {
        showToast(`Unfollowed ${artist.name}`);
        return prev.filter((a) => a.id !== artist.id);
      }
      showToast(`Following ${artist.name}`, 'success');
      return [artist, ...prev];
    });
  }, [showToast]);

  const isAlbumSaved = useCallback(
    (albumId) => savedAlbums.some((a) => a.id === albumId),
    [savedAlbums]
  );

  const toggleSaveAlbum = useCallback((album) => {
    if (!album?.id) return;
    setSavedAlbums((prev) => {
      const exists = prev.some((a) => a.id === album.id);
      if (exists) {
        showToast('Removed from Your Library');
        return prev.filter((a) => a.id !== album.id);
      }
      showToast('Added to Your Library', 'success');
      return [{ ...album, savedAt: new Date().toISOString() }, ...prev];
    });
  }, [showToast]);

  const recordRecentlyPlayed = useCallback((track) => {
    if (!track?.id) return;
    setRecentlyPlayed((prev) => {
      const filtered = prev.filter((t) => t.id !== track.id);
      return [{ ...track, playedAt: new Date().toISOString() }, ...filtered].slice(0, 30);
    });
  }, []);

  const addRecentSearch = useCallback((term) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter((s) => s.toLowerCase() !== clean.toLowerCase());
      return [clean, ...filtered].slice(0, 8);
    });
  }, []);

  const removeRecentSearch = useCallback((term) => {
    setRecentSearches((prev) => prev.filter((s) => s !== term));
  }, []);

  const resetAllData = useCallback(() => {
    clearAllStore();
    setLikedSongs([]);
    setPlaylists(DEFAULT_PLAYLISTS);
    setFollowedArtists([]);
    setSavedAlbums([]);
    setRecentlyPlayed([]);
    setRecentSearches([]);
    showToast('Cleared local library data');
  }, [showToast]);

  const value = useMemo(
    () => ({
      likedSongs,
      playlists,
      followedArtists,
      savedAlbums,
      recentlyPlayed,
      recentSearches,
      toasts,
      showToast,
      isLiked,
      toggleLike,
      createPlaylist,
      updatePlaylist,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      isFollowingArtist,
      toggleFollowArtist,
      isAlbumSaved,
      toggleSaveAlbum,
      recordRecentlyPlayed,
      addRecentSearch,
      removeRecentSearch,
      resetAllData,
    }),
    [
      likedSongs, playlists, followedArtists, savedAlbums, recentlyPlayed, recentSearches,
      toasts, showToast, isLiked, toggleLike, createPlaylist, updatePlaylist, deletePlaylist,
      addTrackToPlaylist, removeTrackFromPlaylist, isFollowingArtist, toggleFollowArtist,
      isAlbumSaved, toggleSaveAlbum, recordRecentlyPlayed, addRecentSearch, removeRecentSearch, resetAllData,
    ]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used inside LibraryProvider');
  return ctx;
}
