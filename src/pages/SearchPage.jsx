import React, { useEffect, useState } from 'react';
import { Play, Pause, X, Music2, Loader2, ArrowLeft, Search } from 'lucide-react';
import { BROWSE_CATEGORIES, searchAllMusic, getCategoryContent } from '../api/musicApi';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { MediaCard } from '../components/MediaCard';
import { TrackRow } from '../components/TrackRow';
import { Artwork } from '../components/Artwork';

export function SearchPage({
  query,
  onQueryChange,
  onNavigate,
  onOpenMenu,
  onTintChange,
}) {
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer();
  const { recentSearches, addRecentSearch, removeRecentSearch } = useLibrary();

  const [results, setResults] = useState({ tracks: [], artists: [], albums: [], playlists: [] });
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('all'); // all | songs | artists | albums | playlists
  const [activeCategory, setActiveCategory] = useState(null);
  const [catData, setCatData] = useState(null);
  const [catLoading, setCatLoading] = useState(false);

  const trimmed = query.trim();

  useEffect(() => {
    if (activeCategory) onTintChange?.(activeCategory.color);
    else onTintChange?.('rgba(18, 18, 18, 0.2)');
  }, [activeCategory, onTintChange]);

  useEffect(() => {
    if (!trimmed) {
      setResults({ tracks: [], artists: [], albums: [], playlists: [] });
      setLoading(false);
      return;
    }
    setActiveCategory(null);
    let alive = true;
    setLoading(true);
    const timer = setTimeout(() => {
      searchAllMusic(trimmed, { limit: 24 })
        .then((res) => {
          if (alive) {
            setResults(res);
            setLoading(false);
            if (trimmed.length >= 2) addRecentSearch(trimmed);
          }
        })
        .catch(() => {
          if (alive) setLoading(false);
        });
    }, 320);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [trimmed, addRecentSearch]);

  const openCategory = (cat) => {
    setActiveCategory(cat);
    setCatLoading(true);
    getCategoryContent(cat)
      .then((data) => {
        setCatData(data);
        setCatLoading(false);
      })
      .catch(() => setCatLoading(false));
  };

  // Browse Category Detail View
  if (!trimmed && activeCategory) {
    const primaryTracks = catData?.tracks || [];
    const moreTracks = catData?.moreTracks || [];
    const playlists = catData?.playlists || [];
    return (
      <div className="page-pad ambient-content">
        <div style={{ paddingTop: 12, paddingBottom: 20 }}>
          <button
            className="outline-pill-btn"
            style={{ gap: 6, marginBottom: 16 }}
            onClick={() => setActiveCategory(null)}
          >
            <ArrowLeft size={14} /> Browse all
          </button>
          <h1 style={{ fontSize: 'clamp(34px, 5vw, 58px)', fontWeight: 900, margin: 0, letterSpacing: '-0.04em' }}>
            {activeCategory.title}
          </h1>
        </div>

        {catLoading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#b3b3b3', padding: '24px 0' }}>
            <Loader2 size={20} className="spin" /> Loading {activeCategory.title} tracks…
          </div>
        ) : (
          <>
            {primaryTracks.length > 0 && (
              <section className="section-block">
                <div className="section-header">
                  <h2 className="section-title">Trending in {activeCategory.title}</h2>
                  <span className="section-sub">Full-length tracks</span>
                </div>
                <div className="card-grid">
                  {primaryTracks.slice(0, 12).map((t) => (
                    <MediaCard
                      key={t.id}
                      title={t.title}
                      subtitle={t.artist}
                      artwork={t.artwork}
                      isPlaying={currentTrack?.id === t.id && isPlaying}
                      onClick={() => playTrack(t, primaryTracks, `${activeCategory.title} Trending`)}
                      onPlay={() =>
                        currentTrack?.id === t.id
                          ? togglePlay()
                          : playTrack(t, primaryTracks, `${activeCategory.title} Trending`)
                      }
                    />
                  ))}
                </div>
              </section>
            )}

            {playlists.length > 0 && (
              <section className="section-block">
                <h2 className="section-title" style={{ marginBottom: 14 }}>
                  {activeCategory.title} playlists
                </h2>
                <div className="card-grid">
                  {playlists.slice(0, 6).map((pl) => (
                    <MediaCard
                      key={pl.id}
                      title={pl.name}
                      subtitle={`By ${pl.owner} • ${pl.trackCount} tracks`}
                      artwork={pl.artwork}
                      onClick={() => onNavigate({ view: 'api_playlist', id: pl.id, rawId: pl.rawId, meta: pl })}
                    />
                  ))}
                </div>
              </section>
            )}

            {moreTracks.length > 0 && (
              <section className="section-block">
                <h2 className="section-title" style={{ marginBottom: 12 }}>
                  More {activeCategory.title} songs
                </h2>
                <div>
                  {moreTracks.map((t, i) => (
                    <TrackRow
                      key={t.id}
                      track={t}
                      index={i}
                      list={moreTracks}
                      contextName={`${activeCategory.title} Songs`}
                      onOpenMenu={onOpenMenu}
                      onNavigateArtist={(id) => onNavigate({ view: 'artist', id })}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    );
  }

  // Empty Search: Recent Searches + Browse All Grid
  if (!trimmed) {
    return (
      <div className="page-pad ambient-content">
        <div className="search-bar-wrap" style={{ maxWidth: '100%', marginBottom: 18, marginTop: 4 }}>
          <Search size={17} className="search-bar-icon" />
          <input
            type="text"
            className="search-bar-input"
            placeholder="Search Hindi, Punjabi, global songs..."
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            aria-label="Search songs, artists, albums, or playlists"
          />
        </div>
        {recentSearches.length > 0 && (
          <section className="section-block" style={{ marginTop: 10 }}>
            <h2 className="section-title" style={{ marginBottom: 12 }}>Recent searches</h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {recentSearches.map((term) => (
                <div
                  key={term}
                  className="chip"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', paddingRight: 8 }}
                  onClick={() => onQueryChange(term)}
                >
                  <span>{term}</span>
                  <button
                    aria-label={`Remove ${term}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeRecentSearch(term);
                    }}
                    style={{ color: '#b3b3b3' }}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="section-block" style={{ marginTop: 10 }}>
          <h2 className="section-title" style={{ marginBottom: 16 }}>Browse all</h2>
          <div className="category-grid">
            {BROWSE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                className="category-card"
                style={{ background: cat.color }}
                onClick={() => openCategory(cat)}
              >
                <span style={{ position: 'relative', zIndex: 1 }}>{cat.title}</span>
                <div className="category-card-deco">
                  <Music2 size={28} color="rgba(255,255,255,0.85)" />
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  const topTrack = results.tracks[0];
  const hasAny =
    results.tracks.length > 0 ||
    results.artists.length > 0 ||
    results.albums.length > 0 ||
    results.playlists.length > 0;

  return (
    <div className="page-pad ambient-content">
      <div className="search-bar-wrap" style={{ maxWidth: '100%', marginBottom: 12, marginTop: 4 }}>
        <Search size={17} className="search-bar-icon" />
        <input
          type="text"
          className="search-bar-input"
          placeholder="Search Hindi, Punjabi, global songs..."
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
        />
        {query && (
          <button className="search-clear-btn" onClick={() => onQueryChange('')} aria-label="Clear search">
            <X size={16} />
          </button>
        )}
      </div>
      <div className="home-chips" style={{ marginTop: 4 }}>
        {[
          { id: 'all', label: 'All' },
          { id: 'songs', label: `Songs (${results.tracks.length})` },
          { id: 'artists', label: `Artists (${results.artists.length})` },
          { id: 'albums', label: `Albums (${results.albums.length})` },
          { id: 'playlists', label: `Playlists (${results.playlists.length})` },
        ].map((c) => (
          <button
            key={c.id}
            className={`chip ${tab === c.id ? 'active' : ''}`}
            onClick={() => setTab(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#b3b3b3', padding: '32px 0' }}>
          <Loader2 size={20} className="spin" /> Searching "{trimmed}"…
        </div>
      ) : !hasAny ? (
        <div className="empty-state">
          <h3>No results found for "{trimmed}"</h3>
          <p>Check the spelling or try searching for another artist, song, or genre.</p>
        </div>
      ) : (
        <>
          {tab === 'all' && topTrack && (
            <div className="search-top-grid">
              <div>
                <h2 className="section-title" style={{ marginBottom: 12 }}>Top result</h2>
                <div
                  className="top-result-card"
                  onClick={() => playTrack(topTrack, results.tracks, `Search: ${trimmed}`)}
                >
                  <div style={{ width: 92, height: 92, borderRadius: 6, overflow: 'hidden', boxShadow: '0 8px 24px rgba(0,0,0,0.45)' }}>
                    <Artwork src={topTrack.artwork} alt={topTrack.title} iconSize={34} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <h3 className="top-result-title">{topTrack.title}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, fontSize: 14, color: '#b3b3b3' }}>
                      <span className="chip" style={{ fontSize: 11, padding: '2px 8px' }}>Song</span>
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {topTrack.artist}
                      </span>
                    </div>
                  </div>
                  <button
                    className={`card-play-fab ${currentTrack?.id === topTrack.id && isPlaying ? 'visible' : ''}`}
                    style={{ right: 18, bottom: 18, opacity: 1, transform: 'translateY(0)' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      currentTrack?.id === topTrack.id
                        ? togglePlay()
                        : playTrack(topTrack, results.tracks, `Search: ${trimmed}`);
                    }}
                    aria-label="Play top result"
                  >
                    {currentTrack?.id === topTrack.id && isPlaying ? (
                      <Pause size={22} fill="#000" />
                    ) : (
                      <Play size={22} fill="#000" style={{ marginLeft: 2 }} />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <h2 className="section-title" style={{ marginBottom: 12 }}>Songs</h2>
                <div>
                  {results.tracks.slice(0, 4).map((t, i) => (
                    <TrackRow
                      key={t.id}
                      track={t}
                      index={i}
                      list={results.tracks}
                      contextName={`Search: ${trimmed}`}
                      compact
                      onOpenMenu={onOpenMenu}
                      onNavigateArtist={(id) => onNavigate({ view: 'artist', id })}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'songs' && (
            <section className="section-block">
              <div className="track-table-header">
                <span>#</span>
                <span>Title</span>
                <span>Genre / Mood</span>
                <span className="track-col-meta">Plays</span>
                <span style={{ textAlign: 'right' }}>Time</span>
              </div>
              {results.tracks.map((t, i) => (
                <TrackRow
                  key={t.id}
                  track={t}
                  index={i}
                  list={results.tracks}
                  contextName={`Search: ${trimmed}`}
                  onOpenMenu={onOpenMenu}
                  onNavigateArtist={(id) => onNavigate({ view: 'artist', id })}
                />
              ))}
            </section>
          )}

          {(tab === 'all' || tab === 'artists') && results.artists.length > 0 && (
            <section className="section-block">
              <h2 className="section-title" style={{ marginBottom: 14 }}>Artists</h2>
              <div className="card-grid">
                {results.artists.slice(0, tab === 'artists' ? 16 : 6).map((a) => (
                  <MediaCard
                    key={a.id}
                    title={a.name}
                    subtitle="Artist"
                    artwork={a.image}
                    round
                    onClick={() => onNavigate({ view: 'artist', id: a.id })}
                  />
                ))}
              </div>
            </section>
          )}

          {(tab === 'all' || tab === 'albums') && results.albums.length > 0 && (
            <section className="section-block">
              <h2 className="section-title" style={{ marginBottom: 14 }}>Albums</h2>
              <div className="card-grid">
                {results.albums.slice(0, tab === 'albums' ? 16 : 6).map((al) => (
                  <MediaCard
                    key={al.id}
                    title={al.name}
                    subtitle={`${al.owner} • ${al.trackCount} tracks`}
                    artwork={al.artwork}
                    onClick={() =>
                      onNavigate({ view: 'api_playlist', id: al.id, rawId: al.rawId, meta: al })
                    }
                  />
                ))}
              </div>
            </section>
          )}

          {(tab === 'all' || tab === 'playlists') && results.playlists.length > 0 && (
            <section className="section-block">
              <h2 className="section-title" style={{ marginBottom: 14 }}>Playlists</h2>
              <div className="card-grid">
                {results.playlists.slice(0, tab === 'playlists' ? 16 : 6).map((pl) => (
                  <MediaCard
                    key={pl.id}
                    title={pl.name}
                    subtitle={`By ${pl.owner} • ${pl.trackCount} tracks`}
                    artwork={pl.artwork}
                    onClick={() =>
                      onNavigate({ view: 'api_playlist', id: pl.id, rawId: pl.rawId, meta: pl })
                    }
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
