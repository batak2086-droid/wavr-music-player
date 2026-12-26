import React, { useEffect, useState, useMemo } from 'react';
import { Play, Pause, Shuffle, Heart, Clock, Edit3, Plus, Search, Loader2, Download, Trash2 } from 'lucide-react';
import { getCollectionDetail, searchAllMusic } from '../api/musicApi';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { formatDurationVerbose } from '../utils/format';
import { formatBytes } from '../utils/offlineStore';
import { extractDominantColor } from '../utils/color';
import { TrackRow } from '../components/TrackRow';
import { Artwork } from '../components/Artwork';

export function CollectionPage({
  route,
  onNavigate,
  onOpenMenu,
  onEditPlaylist,
  onTintChange,
}) {
  const { currentTrack, isPlaying, contextName, playTrack, togglePlay, toggleShuffle, shuffle } = usePlayer();
  const {
    likedSongs,
    recentlyPlayed,
    downloads,
    totalDownloadBytes,
    clearDownloads,
    playlists,
    addTrackToPlaylist,
    isAlbumSaved,
    toggleSaveAlbum,
  } = useLibrary();

  const [apiData, setApiData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sortBy, setSortBy] = useState('default'); // default | title | artist | duration
  const [filterText, setFilterText] = useState('');

  // Quick-add song search inside custom playlists
  const [addQuery, setAddQuery] = useState('');
  const [addResults, setAddResults] = useState([]);
  const [addLoading, setAddLoading] = useState(false);

  const isCustom = route.view === 'custom_playlist';
  const customPl = isCustom ? playlists.find((p) => p.id === route.id) : null;

  useEffect(() => {
    setFilterText('');
    setSortBy('default');
    setAddQuery('');
    setAddResults([]);

    if (route.view === 'api_playlist') {
      setLoading(true);
      getCollectionDetail(route.id, route.rawId)
        .then((res) => {
          setApiData(res);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    } else {
      setApiData(null);
      setLoading(false);
    }
  }, [route.view, route.id, route.rawId]);

  // Quick-add search debounce
  useEffect(() => {
    if (!isCustom || !addQuery.trim()) {
      setAddResults([]);
      return;
    }
    let alive = true;
    setAddLoading(true);
    const t = setTimeout(() => {
      searchAllMusic(addQuery.trim(), { limit: 10 })
        .then((res) => {
          if (alive) {
            setAddResults(res.tracks || []);
            setAddLoading(false);
          }
        })
        .catch(() => {
          if (alive) setAddLoading(false);
        });
    }, 320);
    return () => { alive = false; clearTimeout(t); };
  }, [addQuery, isCustom]);

  let title = '';
  let typeLabel = 'Playlist';
  let description = '';
  let owner = 'You';
  let artwork = '';
  let gradient = null;
  let tracks = [];
  let savedObj = null;

  if (route.view === 'liked') {
    title = 'Liked Songs';
    description = 'Your saved full-length songs.';
    tracks = likedSongs;
    gradient = 'linear-gradient(135deg, #450af5 0%, #c4efd9 100%)';
  } else if (route.view === 'downloads') {
    title = 'Downloads';
    typeLabel = 'Offline • Inside App';
    description = `${downloads.length} songs saved privately inside wavr (${formatBytes(totalDownloadBytes)}). Plays offline without internet.`;
    tracks = downloads;
    gradient = 'linear-gradient(135deg, #272219 0%, #8a754f 100%)';
  } else if (route.view === 'recent') {
    title = 'Recently Played';
    typeLabel = 'Smart Playlist';
    description = 'Your most recently played tracks in this browser.';
    tracks = recentlyPlayed;
    gradient = 'linear-gradient(135deg, #006450 0%, #1db954 100%)';
  } else if (isCustom) {
    if (!customPl) {
      return (
        <div className="empty-state">
          <h3>Playlist not found</h3>
          <button className="primary-btn green" onClick={() => onNavigate({ view: 'home' })}>
            Go Home
          </button>
        </div>
      );
    }
    title = customPl.name;
    description = customPl.description || 'Custom playlist saved locally in your browser.';
    gradient = customPl.gradient;
    tracks = customPl.tracks || [];
  } else if (route.view === 'api_playlist') {
    const src = apiData || route.meta || {};
    title = src.name || 'Playlist';
    typeLabel = src.type === 'album' ? 'Album' : 'Playlist';
    description = src.description || '';
    owner = src.owner || 'Artist';
    artwork = src.artwork || '';
    tracks = apiData?.tracks || [];
    if (src.id) {
      savedObj = {
        id: src.id,
        rawId: src.rawId || route.rawId,
        source: src.source || (String(src.id).startsWith('saavn') ? 'saavn' : 'audius'),
        type: src.type || (String(src.id).startsWith('saavn_al:') ? 'album' : 'playlist'),
        name: title,
        owner,
        artwork,
        trackCount: tracks.length || src.trackCount || 0,
      };
    }
  }

  // Extract dominant ambient color from cover artwork
  useEffect(() => {
    let alive = true;
    if (route.view === 'liked') {
      onTintChange?.('#450af5');
    } else if (route.view === 'recent') {
      onTintChange?.('#006450');
    } else if (artwork) {
      extractDominantColor(artwork, title).then((c) => {
        if (alive) onTintChange?.(c);
      });
    } else if (tracks[0]?.artwork) {
      extractDominantColor(tracks[0].artwork, title).then((c) => {
        if (alive) onTintChange?.(c);
      });
    } else {
      onTintChange?.('#282828');
    }
    return () => { alive = false; };
  }, [artwork, route.view, title, tracks[0]?.artwork, onTintChange]);

  const displayedTracks = useMemo(() => {
    let list = [...tracks];
    const q = filterText.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          (t.album || '').toLowerCase().includes(q)
      );
    }
    if (sortBy === 'title') list.sort((a, b) => a.title.localeCompare(b.title));
    else if (sortBy === 'artist') list.sort((a, b) => a.artist.localeCompare(b.artist));
    else if (sortBy === 'duration') {
      list.sort((a, b) => (b.duration || 0) - (a.duration || 0));
    }
    return list;
  }, [tracks, filterText, sortBy]);

  const totalSec = tracks.reduce((acc, t) => acc + (t.duration || 0), 0);
  const isContextPlaying = isPlaying && contextName === title;
  const saved = savedObj ? isAlbumSaved(savedObj.id) : false;

  const handlePlayAll = () => {
    if (displayedTracks.length === 0) return;
    if (contextName === title && currentTrack) togglePlay();
    else playTrack(displayedTracks[0], displayedTracks, title);
  };

  return (
    <div className="ambient-content">
      <div className="detail-hero">
        <div
          className="detail-cover"
          style={gradient && !artwork && tracks.length < 4 ? { background: gradient } : undefined}
        >
          {route.view === 'liked' ? (
            <Heart size={76} fill="#fff" color="#fff" />
          ) : route.view === 'downloads' ? (
            <Download size={76} color="#e3d5b8" />
          ) : route.view === 'recent' ? (
            <Clock size={76} color="#fff" />
          ) : (
            <Artwork
              src={artwork}
              alt={title}
              tracks={isCustom ? tracks : null}
              gradient={gradient}
              iconSize={64}
            />
          )}
        </div>

        <div className="detail-meta">
          <span className="detail-type">{typeLabel}</span>
          <h1
            className="detail-title"
            style={{ cursor: isCustom ? 'pointer' : 'default' }}
            onClick={() => isCustom && onEditPlaylist?.(customPl)}
          >
            {title}
          </h1>
          {description && <p className="detail-desc">{description}</p>}
          <div className="detail-stats">
            <span>{owner}</span>
            <span>•</span>
            <span>{tracks.length} {tracks.length === 1 ? 'song' : 'songs'}</span>
            {tracks.length > 0 && (
              <>
                <span>•</span>
                <span style={{ color: 'rgba(255,255,255,0.72)' }}>{formatDurationVerbose(totalSec)}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="detail-actions">
        <button
          className="big-play-btn"
          onClick={handlePlayAll}
          disabled={displayedTracks.length === 0}
          aria-label={isContextPlaying ? 'Pause' : 'Play'}
          style={{ opacity: displayedTracks.length === 0 ? 0.5 : 1 }}
        >
          {isContextPlaying ? (
            <Pause size={24} fill="#000" />
          ) : (
            <Play size={24} fill="#000" style={{ marginLeft: 3 }} />
          )}
        </button>

        <button
          className={`icon-btn ${shuffle ? 'active' : ''}`}
          style={{ width: 42, height: 42 }}
          onClick={toggleShuffle}
          title="Shuffle"
        >
          <Shuffle size={22} />
        </button>

        {savedObj && (
          <button
            className={`icon-btn ${saved ? 'active' : ''}`}
            style={{ width: 42, height: 42 }}
            onClick={() => toggleSaveAlbum(savedObj)}
            title={saved ? 'Remove from library' : 'Save to library'}
          >
            <Heart size={24} fill={saved ? '#e3d5b8' : 'none'} />
          </button>
        )}

        {isCustom && (
          <button
            className="outline-pill-btn"
            style={{ gap: 6 }}
            onClick={() => onEditPlaylist?.(customPl)}
          >
            <Edit3 size={14} /> Edit details
          </button>
        )}

        {route.view === 'downloads' && downloads.length > 0 && (
          <button
            className="outline-pill-btn"
            style={{ gap: 6, color: '#ff7a85', borderColor: 'rgba(255,122,133,0.4)' }}
            onClick={clearDownloads}
          >
            <Trash2 size={14} /> Clear all
          </button>
        )}

        {tracks.length > 1 && (
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              className="library-search-input"
              style={{ width: 170, background: 'rgba(255,255,255,0.08)' }}
              placeholder="Filter tracks…"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: 'none',
                borderRadius: 4,
                padding: '6px 10px',
                fontSize: 12,
                fontWeight: 600,
              }}
              aria-label="Sort tracks"
            >
              <option value="default" style={{ background: '#282828' }}>Custom order</option>
              <option value="title" style={{ background: '#282828' }}>Title</option>
              <option value="artist" style={{ background: '#282828' }}>Artist</option>
              <option value="duration" style={{ background: '#282828' }}>Duration</option>
            </select>
          </div>
        )}
      </div>

      <div className="track-table-wrap">
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#b3b3b3', padding: '24px 0' }}>
            <Loader2 size={20} className="spin" /> Loading tracks…
          </div>
        ) : displayedTracks.length > 0 ? (
          <>
            <div className="track-table-header">
              <span>#</span>
              <span>Title</span>
              <span>Album</span>
              <span className="track-col-meta">{isCustom || route.view === 'liked' || route.view === 'recent' ? 'Added' : 'Plays / Genre'}</span>
              <span style={{ textAlign: 'right' }}>Time</span>
            </div>
            {displayedTracks.map((t, i) => (
              <TrackRow
                key={`${t.id}_${i}`}
                track={t}
                index={i}
                list={displayedTracks}
                contextName={title}
                showAddedDate={isCustom || route.view === 'liked' || route.view === 'recent'}
                playlistId={isCustom ? customPl.id : null}
                onOpenMenu={onOpenMenu}
                onNavigateArtist={(id) => onNavigate({ view: 'artist', id })}
                onNavigateAlbum={(id) => onNavigate({ view: 'api_playlist', id, rawId: id.split(':')[1] })}
              />
            ))}
          </>
        ) : (
          <div className="empty-state">
            <h3>{filterText ? 'No tracks match your filter' : 'No songs yet'}</h3>
            <p>
              {route.view === 'liked'
                ? 'Tap the heart icon on any song to save it here.'
                : isCustom
                ? 'Use the search box below to add songs to this playlist.'
                : 'Try exploring Home or Search to play music.'}
            </p>
          </div>
        )}

        {/* Inline Quick-Add Search for Custom Playlists */}
        {isCustom && (
          <div style={{ marginTop: 32, paddingTop: 24, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: 19, fontWeight: 800 }}>
              Let&apos;s find something for your playlist
            </h3>
            <div className="search-bar-wrap" style={{ maxWidth: 420, marginBottom: 14 }}>
              <Search size={16} className="search-bar-icon" />
              <input
                className="search-bar-input"
                style={{ height: 40, borderRadius: 6 }}
                placeholder="Search for songs to add..."
                value={addQuery}
                onChange={(e) => setAddQuery(e.target.value)}
              />
            </div>

            {addLoading && (
              <div style={{ color: '#b3b3b3', fontSize: 13, display: 'flex', gap: 8, alignItems: 'center' }}>
                <Loader2 size={16} className="spin" /> Searching…
              </div>
            )}

            {addResults.map((t) => {
              const already = customPl.tracks.some((x) => x.id === t.id);
              return (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '8px 10px',
                    borderRadius: 6,
                  }}
                >
                  <div style={{ width: 42, height: 42, borderRadius: 4, overflow: 'hidden', flexShrink: 0 }}>
                    <Artwork src={t.artworkSmall || t.artwork} alt={t.title} trackId={t.id} iconSize={16} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.title}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: '#b3b3b3' }}>{t.artist}</div>
                  </div>
                  <button
                    className={`outline-pill-btn ${already ? 'active' : ''}`}
                    style={{ gap: 5, padding: '6px 14px' }}
                    onClick={() => addTrackToPlaylist(customPl.id, t)}
                  >
                    <Plus size={14} /> {already ? 'Added' : 'Add'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
