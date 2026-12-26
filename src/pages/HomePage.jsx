import React, { useEffect, useState } from 'react';
import { Play, Pause, Download, LogIn } from 'lucide-react';
import { getHomeFeed } from '../api/musicApi';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { useAuth } from '../context/AuthContext';
import { Artwork } from '../components/Artwork';
import { isWavrApp } from '../utils/platform';

function chunk(arr, size = 4) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function HeroSkeleton() {
  return (
    <div className="wavr-carousel">
      {[0, 1].map((i) => (
        <div key={i} className="wavr-hero-card" style={{ pointerEvents: 'none' }}>
          <div className="skeleton" style={{ height: 12, width: '55%' }} />
          <div className="skeleton" style={{ height: 22, width: '40%' }} />
          <div className="skeleton" style={{ height: 215, borderRadius: 22 }} />
        </div>
      ))}
    </div>
  );
}

function RingSkeleton() {
  return (
    <div className="wavr-carousel">
      {[0, 1, 2].map((i) => (
        <div key={i} className="wavr-ring-card" style={{ pointerEvents: 'none' }}>
          <div className="skeleton" style={{ width: '100%', aspectRatio: '1 / 1', borderRadius: '50%' }} />
          <div className="skeleton" style={{ height: 10, width: '65%' }} />
          <div className="skeleton" style={{ height: 14, width: '80%' }} />
        </div>
      ))}
    </div>
  );
}

export function HomePage({ onNavigate, onTintChange }) {
  const { currentTrack, isPlaying, contextName, playTrack, togglePlay } = usePlayer();
  const { likedSongs, recentlyPlayed, downloads } = useLibrary();
  const { user, openAuthModal } = useAuth();
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  const [feed, setFeed] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    onTintChange?.('rgba(95, 72, 42, 0.28)');
  }, [onTintChange]);

  useEffect(() => {
    if (!isOnline) {
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    getHomeFeed()
      .then((data) => {
        if (alive) {
          setFeed(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, [isOnline]);

  const heroCollections = [];
  if (feed?.hindiTrending?.length) {
    heroCollections.push({
      id: 'hero_hindi',
      eyebrow: feed.hindiTrending.slice(0, 3).map((t) => t.artist.split(',')[0]).join(', '),
      title: 'Uncut Bollywood',
      artwork: feed.hindiTrending[0].artwork,
      tracks: feed.hindiTrending,
      contextName: 'Uncut Bollywood',
    });
  }
  if (feed?.southHits?.length) {
    heroCollections.push({
      id: 'hero_south',
      eyebrow: feed.southHits.slice(0, 3).map((t) => t.artist.split(',')[0]).join(', '),
      title: 'Kollywood & Tollywood',
      artwork: feed.southHits[0].artwork,
      tracks: feed.southHits,
      contextName: 'Kollywood & Tollywood',
    });
  }
  if (feed?.punjabiHits?.length) {
    heroCollections.push({
      id: 'hero_punjabi',
      eyebrow: feed.punjabiHits.slice(0, 3).map((t) => t.artist.split(',')[0]).join(', '),
      title: 'Punjabi Fire',
      artwork: feed.punjabiHits[0].artwork,
      tracks: feed.punjabiHits,
      contextName: 'Punjabi Fire',
    });
  }

  const renderRingRow = (eyebrow, subtitle, items) => {
    if (!loading && (!items || items.length === 0)) return null;
    return (
      <section className="section-block">
        <div className="wavr-section-head">
          <div>
            <h2 className="wavr-eyebrow">{eyebrow}</h2>
            <div className="wavr-subtitle">{subtitle}</div>
          </div>
        </div>
        {loading ? (
          <RingSkeleton />
        ) : (
          <div className="wavr-carousel">
            {items.map((card) => (
              <button key={card.key} className="wavr-ring-card" onClick={card.onClick}>
                <div className="wavr-ring-stage">
                  <div className="wavr-ring-circle">
                    <Artwork src={card.artwork} alt={card.title} round iconSize={34} />
                  </div>
                  <span className="wavr-ring-count">{card.count}</span>
                  {card.minis?.length > 0 && (
                    <div className="wavr-mini-avatars">
                      {card.minis.slice(0, 3).map((m, i) =>
                        m ? <img key={i} src={m} alt="" loading="lazy" /> : <span key={i} />
                      )}
                    </div>
                  )}
                </div>
                <div style={{ minWidth: 0, width: '100%' }}>
                  <div className="wavr-ring-eyebrow">{card.eyebrow}</div>
                  <div className="wavr-ring-title">{card.title}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    );
  };

  const renderStackedList = (title, tracks, ctxName) => {
    if (!tracks || tracks.length === 0) return null;
    const cols = chunk(tracks, 4);
    return (
      <section className="section-block">
        <div className="wavr-section-head">
          <h2 className="section-title" style={{ fontSize: 19 }}>{title}</h2>
        </div>
        <div className="wavr-stack-carousel">
          {cols.map((col, ci) => (
            <div key={ci} className="wavr-stack-col">
              {col.map((t) => {
                const isActive = currentTrack?.id === t.id;
                return (
                  <div
                    key={t.id}
                    className="wavr-stack-row"
                    onClick={() => (isActive ? togglePlay() : playTrack(t, tracks, ctxName))}
                  >
                    <div className="wavr-stack-thumb">
                      <Artwork src={t.artworkSmall || t.artwork} alt={t.title} iconSize={20} />
                    </div>
                    <div className="wavr-stack-meta">
                      <div className={`wavr-stack-title ${isActive ? 'playing' : ''}`}>{t.title}</div>
                      <div className="wavr-stack-sub">{t.artist}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </section>
    );
  };

  const renderAlbumsRow = (eyebrow, subtitle, albums, badge = 'Album') => {
    if (!albums || albums.length === 0) return null;
    return (
      <section className="section-block">
        <div className="wavr-section-head">
          <div>
            <h2 className="wavr-eyebrow">{eyebrow}</h2>
            {subtitle && <div className="wavr-subtitle">{subtitle}</div>}
          </div>
        </div>
        <div className="wavr-carousel">
          {albums.map((al) => (
            <div
              key={al.id}
              className="wavr-bleed-card"
              onClick={() => onNavigate({ view: 'api_playlist', id: al.id, rawId: al.rawId, meta: al })}
            >
              <span className="wavr-album-badge">{badge}</span>
              <Artwork src={al.artwork} alt={al.name} iconSize={34} />
              <div className="wavr-bleed-overlay">
                <span />
                <div style={{ minWidth: 0 }}>
                  <div className="wavr-bleed-bottom">{al.name}</div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.75)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {al.owner}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  };

  const renderBleedSection = (eyebrow, subtitle, items, ctxName) => {
    if (!items || items.length === 0) return null;
    return (
      <section className="section-block">
        <div className="wavr-section-head">
          <div>
            <h2 className="wavr-eyebrow">{eyebrow}</h2>
            <div className="wavr-subtitle">{subtitle}</div>
          </div>
        </div>
        <div className="wavr-carousel">
          {items.map((t) => {
            const active = currentTrack?.id === t.id && isPlaying;
            return (
              <div
                key={t.id}
                className="wavr-bleed-card"
                onClick={() => (currentTrack?.id === t.id ? togglePlay() : playTrack(t, items, ctxName))}
              >
                <Artwork src={t.artwork} alt={t.title} trackId={t.id} iconSize={34} />
                <div className="wavr-bleed-overlay">
                  <span className="wavr-bleed-top">{t.artist}</span>
                  <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 6 }}>
                    <span className="wavr-bleed-bottom">{t.title}</span>
                    {active && (
                      <span className="wavr-gold-play" style={{ position: 'static', width: 32, height: 32, flexShrink: 0 }}>
                        <Pause size={14} fill="#12100d" />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  const cosyRings = [
    ...(feed?.romanticHindi?.length
      ? [{
          key: 'ring_romantic',
          title: 'Bollywood Romantic',
          eyebrow: feed.romanticHindi.slice(0, 2).map((t) => t.artist.split(',')[0]).join(', '),
          artwork: feed.romanticHindi[0].artwork,
          minis: feed.romanticHindi.slice(1, 4).map((t) => t.artworkSmall || t.artwork),
          count: '99+',
          onClick: () => playTrack(feed.romanticHindi[0], feed.romanticHindi, 'Bollywood Romantic'),
        }]
      : []),
    ...(feed?.indiaPlaylists || []).slice(0, 6).map((pl, idx) => ({
      key: pl.id,
      title: pl.name,
      eyebrow: pl.owner || 'INDIA CHARTS',
      artwork: pl.artwork,
      minis: (feed?.hindiTrending || []).slice(idx, idx + 3).map((t) => t.artworkSmall || t.artwork),
      count: pl.trackCount ? (pl.trackCount >= 50 ? '50' : String(pl.trackCount)) : '50',
      onClick: () => onNavigate({ view: 'api_playlist', id: pl.id, rawId: pl.rawId, meta: pl }),
    })),
  ];

  const yearEndRings = (feed?.partyPlaylists || []).slice(0, 8).map((pl, idx) => ({
    key: `ye_${pl.id}`,
    title: pl.name,
    eyebrow: 'PARTY MIX',
    artwork: pl.artwork,
    minis: (feed?.punjabiHits || []).slice(idx % 4, (idx % 4) + 3).map((t) => t.artworkSmall || t.artwork),
    count: '99+',
    onClick: () => onNavigate({ view: 'api_playlist', id: pl.id, rawId: pl.rawId, meta: pl }),
  }));

  const featuredGridPlaylists = [
    ...(feed?.featuredRegional || []).slice(0, 4),
    ...(feed?.indiaPlaylists || []).slice(0, 2),
  ].slice(0, 6);

  return (
    <div className="page-pad ambient-content">
      {/* Centered REPLAY'26 + Web-Only Download Android App Pills */}
      <div className="wavr-replay-wrap" style={{ gap: 10, flexWrap: 'wrap' }}>
        <button
          className="wavr-replay-pill"
          onClick={() => {
            if (recentlyPlayed.length > 0) playTrack(recentlyPlayed[0], recentlyPlayed, "REPLAY'26");
            else if (likedSongs.length > 0) playTrack(likedSongs[0], likedSongs, 'Liked Songs');
            else if (feed?.hindiTrending?.[0]) playTrack(feed.hindiTrending[0], feed.hindiTrending, 'Trending Hindi');
          }}
        >
          <span>REPLAY&apos;26</span>
          <Play size={10} fill="currentColor" />
        </button>

        {!user ? (
          <button
            className="wavr-download-pill"
            style={{ background: 'rgba(227, 213, 184, 0.14)', color: '#e3d5b8', borderColor: 'rgba(227, 213, 184, 0.35)' }}
            onClick={() => openAuthModal('options')}
          >
            <LogIn size={13} />
            <span>Sign in</span>
          </button>
        ) : (
          <button
            className="wavr-download-pill"
            style={{ background: 'rgba(255, 255, 255, 0.08)', color: '#f5f2eb', borderColor: 'rgba(255, 255, 255, 0.16)' }}
            onClick={() => openAuthModal('options')}
          >
            {user.photoURL && (
              <img src={user.photoURL} alt="" style={{ width: 16, height: 16, borderRadius: '50%', objectFit: 'cover' }} />
            )}
            <span>{user.displayName?.split(' ')[0] || user.phoneNumber || 'Account'}</span>
          </button>
        )}

        {!isWavrApp() && (
          <a
            href="/wavr-v2.4.apk"
            download="wavr-v2.4.apk"
            className="wavr-download-pill"
            title="Download wavr Android App (v2.4.0)"
          >
            <Download size={13} />
            <span>Get Android App v2.4</span>
          </a>
        )}
      </div>

      {/* Offline Mode Banner + Instant Offline Downloads Shelf */}
      {!isOnline && (
        <div
          style={{
            marginBottom: 16,
            padding: '10px 14px',
            borderRadius: 14,
            background: 'rgba(227, 213, 184, 0.14)',
            border: '1px solid rgba(227, 213, 184, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            fontSize: 13,
            fontWeight: 700,
            color: '#e3d5b8',
          }}
        >
          <span>Offline Mode — Playing downloaded songs</span>
          <button
            className="wavr-download-pill"
            style={{ padding: '4px 10px', fontSize: 11 }}
            onClick={() => onNavigate({ view: 'downloads' })}
          >
            Open Downloads
          </button>
        </div>
      )}

      {downloads.length > 0 &&
        renderBleedSection(
          'DOWNLOADED OFFLINE',
          `${downloads.length} songs saved inside wavr — plays without internet`,
          downloads,
          'Downloads'
        )}

      {/* 1. INDIA'S BIGGEST HITS — Wide Blurred-Glass Hero Cards */}
      {(isOnline || heroCollections.length > 0) && (
      <section className="section-block">
        <div className="wavr-section-head">
          <div>
            <h2 className="wavr-eyebrow">INDIA&apos;S BIGGEST HITS</h2>
            <div className="wavr-subtitle">Music that&apos;s hot and happening!</div>
          </div>
        </div>
        {loading ? (
          <HeroSkeleton />
        ) : (
          <div className="wavr-carousel">
            {heroCollections.map((hero) => {
              const playing = isPlaying && contextName === hero.contextName;
              return (
                <div
                  key={hero.id}
                  className="wavr-hero-card"
                  onClick={() => (playing ? togglePlay() : playTrack(hero.tracks[0], hero.tracks, hero.contextName))}
                >
                  <div className="wavr-hero-meta-top">
                    <div className="wavr-hero-artists">{hero.eyebrow}</div>
                    <div className="wavr-hero-title">{hero.title}</div>
                  </div>
                  <div className="wavr-hero-frame">
                    <div className="wavr-hero-blur" style={{ backgroundImage: `url("${hero.artwork}")` }} />
                    <div className="wavr-hero-cover">
                      <Artwork src={hero.artwork} alt={hero.title} iconSize={48} />
                    </div>
                    <button
                      className="wavr-gold-play"
                      aria-label={playing ? `Pause ${hero.title}` : `Play ${hero.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        playing ? togglePlay() : playTrack(hero.tracks[0], hero.tracks, hero.contextName);
                      }}
                    >
                      {playing ? <Pause size={18} fill="#12100d" /> : <Play size={18} fill="#12100d" style={{ marginLeft: 2 }} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* 2. COSY SEASON — Circular Gold-Ringed Cards */}
      {(isOnline || cosyRings.length > 0) && renderRingRow('COSY SEASON', 'Snug music that feels like a hug', cosyRings)}

      {/* 3. Trending — 4-Row Stacked Song Carousel (Screenshot 3!) */}
      {renderStackedList('Trending', feed?.hindiTrending, 'Trending Hindi')}

      {/* 4. ALBUMS & SINGLES (Screenshots 10 & 11!) */}
      {renderAlbumsRow('ALBUMS & SINGLES', 'Curated Indian albums & soundtracks', feed?.featuredAlbums, 'Album')}

      {/* 5. YEAR END BANGERS (Screenshot 11!) */}
      {(isOnline || yearEndRings.length > 0) && renderRingRow('YEAR END BANGERS', 'Music to ring in the party!', yearEndRings)}

      {/* 6. NEW RELEASES (Screenshot 10!) */}
      {renderAlbumsRow('NEW RELEASES', 'Fresh romantic & hit albums', feed?.newAlbums, 'Album')}

      {/* 7. Song Mixes — 4-Row Stacked Indie Hindi Carousel */}
      {renderStackedList('Song mixes', feed?.indieHindiMixes, 'Indie Hindi Mixes')}

      {/* 8. FEATURED PLAYLISTS FOR YOU — 2-Col Square Grid (Screenshot 12!) */}
      {featuredGridPlaylists.length > 0 && (
        <section className="section-block">
          <div className="wavr-section-head">
            <h2 className="wavr-eyebrow">FEATURED PLAYLISTS FOR YOU</h2>
          </div>
          <div className="wavr-featured-grid">
            {featuredGridPlaylists.map((pl) => (
              <button
                key={`fg_${pl.id}`}
                className="wavr-featured-card"
                onClick={() => onNavigate({ view: 'api_playlist', id: pl.id, rawId: pl.rawId, meta: pl })}
              >
                <div className="wavr-featured-art">
                  <Artwork src={pl.artwork} alt={pl.name} iconSize={36} />
                </div>
                <div className="wavr-featured-title">{pl.name}</div>
                <div className="wavr-featured-sub">Chart • {pl.trackCount || 40} songs</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 9. Full-Bleed Regional & Global Shelves */}
      {renderBleedSection('PUNJABI FIRE', 'High-energy Punjabi bangers — 320kbps', feed?.punjabiHits, 'Punjabi Hits')}
      {renderBleedSection('DESI HIP-HOP', 'Bars, beats & underground India', feed?.desiHipHop, 'Desi Hip-Hop')}
      {renderBleedSection('TAMIL & TELUGU', 'South Indian chartbusters', feed?.southHits, 'Tamil & Telugu Hits')}
      {renderBleedSection("TODAY'S GLOBAL HITS", 'Full-length indie & electronic worldwide', feed?.globalTrending, 'Global Trending')}

      {recentlyPlayed.length > 0 &&
        renderBleedSection('JUMP BACK IN', 'Your recently played tracks', recentlyPlayed.slice(0, 10), 'Recently Played')}
    </div>
  );
}
