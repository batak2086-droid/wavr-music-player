import React, { useEffect, useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { BROWSE_CATEGORIES, getCategoryContent, searchSaavnSongs } from '../api/musicApi';
import { usePlayer } from '../context/PlayerContext';
import { MediaCard } from '../components/MediaCard';
import { TrackRow } from '../components/TrackRow';

export function BrowsePage({ onNavigate, onOpenMenu, onTintChange }) {
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer();

  const [covers, setCovers] = useState({});
  const [selected, setSelected] = useState(null);
  const [catData, setCatData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    onTintChange?.('rgba(55, 50, 42, 0.25)');
  }, [onTintChange]);

  // Fetch lightweight preview artwork for the split-glass mood cards
  useEffect(() => {
    let alive = true;
    const sampleQueries = [
      ['chill', 'Hindi Chill Acoustic'],
      ['commute', 'Road Trip Hindi'],
      ['energize', 'Bollywood Energy'],
      ['feel-good', 'Happy Hindi Songs'],
      ['focus', 'Lofi Study Beats'],
      ['gaming', 'Gaming Phonk'],
      ['party', 'Bollywood Dance'],
      ['romance', 'Bollywood Romantic'],
      ['sad', 'Hindi Sad Song'],
      ['sleep', 'Sleep Piano'],
      ['workout', 'Workout Punjabi'],
      ['bollywood', 'Arijit Singh'],
      ['bhojpuri', 'Bhojpuri Hit'],
      ['carnatic', 'Carnatic'],
      ['classical', 'Classical Sitar'],
      ['desi-hiphop', 'DIVINE Rap'],
      ['devotional', 'Hanuman Chalisa'],
      ['folk', 'Indian Folk'],
      ['ghazal', 'Ghazal Sufi'],
      ['gujarati', 'Gujarati Hit'],
      ['punjabi', 'Diljit Dosanjh'],
      ['tamil', 'Anirudh Tamil'],
      ['telugu', 'Telugu Hit'],
    ];

    Promise.all(
      sampleQueries.map(([id, q]) =>
        searchSaavnSongs(q, 1)
          .then((res) => [id, res[0]?.artwork || ''])
          .catch(() => [id, ''])
      )
    ).then((pairs) => {
      if (alive) {
        const map = {};
        for (const [id, url] of pairs) {
          if (url) map[id] = url;
        }
        setCovers(map);
      }
    });
    return () => { alive = false; };
  }, []);

  const openCategory = (cat) => {
    setSelected(cat);
    setLoading(true);
    getCategoryContent(cat)
      .then((res) => {
        setCatData(res);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  if (selected) {
    const primary = catData?.tracks || [];
    const more = catData?.moreTracks || [];
    const playlists = catData?.playlists || [];
    const albums = catData?.albums || [];

    return (
      <div className="page-pad ambient-content">
        <div style={{ paddingTop: 10, paddingBottom: 18 }}>
          <button
            className="outline-pill-btn"
            style={{ gap: 6, marginBottom: 14 }}
            onClick={() => setSelected(null)}
          >
            <ArrowLeft size={14} /> Browse
          </button>
          <h1 style={{ fontSize: 'clamp(30px, 6vw, 48px)', fontWeight: 900, margin: 0, letterSpacing: '-0.03em' }}>
            {selected.title}
          </h1>
        </div>

        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#a69ea0', padding: '24px 0' }}>
            <Loader2 size={20} className="spin" /> Loading {selected.title}…
          </div>
        ) : (
          <>
            {primary.length > 0 && (
              <section className="section-block">
                <div className="wavr-section-head">
                  <div>
                    <h2 className="wavr-eyebrow">TOP {selected.title.toUpperCase()}</h2>
                    <div className="wavr-subtitle">Full-length songs</div>
                  </div>
                </div>
                <div className="card-grid">
                  {primary.slice(0, 12).map((t) => (
                    <MediaCard
                      key={t.id}
                      title={t.title}
                      subtitle={t.artist}
                      artwork={t.artwork}
                      isPlaying={currentTrack?.id === t.id && isPlaying}
                      onClick={() => playTrack(t, primary, selected.title)}
                      onPlay={() => (currentTrack?.id === t.id ? togglePlay() : playTrack(t, primary, selected.title))}
                    />
                  ))}
                </div>
              </section>
            )}

            {playlists.length > 0 && (
              <section className="section-block">
                <div className="wavr-section-head">
                  <h2 className="wavr-eyebrow">PLAYLISTS</h2>
                </div>
                <div className="wavr-featured-grid">
                  {playlists.slice(0, 6).map((pl) => (
                    <button
                      key={pl.id}
                      className="wavr-featured-card"
                      onClick={() => onNavigate({ view: 'api_playlist', id: pl.id, rawId: pl.rawId, meta: pl })}
                    >
                      <div className="wavr-featured-art">
                        <img src={pl.artwork} alt={pl.name} loading="lazy" />
                      </div>
                      <div className="wavr-featured-title">{pl.name}</div>
                      <div className="wavr-featured-sub">Playlist • {pl.trackCount || 30} songs</div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {albums.length > 0 && (
              <section className="section-block">
                <div className="wavr-section-head">
                  <h2 className="wavr-eyebrow">ALBUMS</h2>
                </div>
                <div className="wavr-featured-grid">
                  {albums.slice(0, 6).map((al) => (
                    <button
                      key={al.id}
                      className="wavr-featured-card"
                      onClick={() => onNavigate({ view: 'api_playlist', id: al.id, rawId: al.rawId, meta: al })}
                    >
                      <div className="wavr-featured-art">
                        <span className="wavr-album-badge">Album</span>
                        <img src={al.artwork} alt={al.name} loading="lazy" />
                      </div>
                      <div className="wavr-featured-title">{al.name}</div>
                      <div className="wavr-featured-sub">{al.owner}</div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {more.length > 0 && (
              <section className="section-block">
                <h2 className="wavr-eyebrow" style={{ marginBottom: 10 }}>MORE SONGS</h2>
                {more.map((t, i) => (
                  <TrackRow
                    key={t.id}
                    track={t}
                    index={i}
                    list={more}
                    contextName={selected.title}
                    onOpenMenu={onOpenMenu}
                    onNavigateArtist={(id) => onNavigate({ view: 'artist', id })}
                  />
                ))}
              </section>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="page-pad ambient-content">
      <div className="wavr-section-head" style={{ marginTop: 8 }}>
        <div>
          <h1 className="wavr-eyebrow" style={{ fontSize: 20 }}>MOODS & GENRES</h1>
          <div className="wavr-subtitle">Explore every vibe & Indian language</div>
        </div>
      </div>

      <div className="wavr-mood-grid">
        {BROWSE_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            className="wavr-mood-card"
            onClick={() => openCategory(cat)}
          >
            {covers[cat.id] && (
              <img className="wavr-mood-bg-img" src={covers[cat.id]} alt="" loading="lazy" />
            )}
            <div className="wavr-mood-tint" />
            <span className="wavr-mood-title">{cat.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
