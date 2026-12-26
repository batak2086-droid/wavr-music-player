import React, { useEffect, useState } from 'react';
import { Play, Pause, Download } from 'lucide-react';
import { getHomeFeed } from '../api/musicApi';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { Artwork } from '../components/Artwork';
import { isWavrApp } from '../utils/platform';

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
  const { likedSongs, recentlyPlayed } = useLibrary();

  const [feed, setFeed] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    onTintChange?.('rgba(95, 72, 42, 0.28)');
  }, [onTintChange]);

  useEffect(() => {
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
  }, []);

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

  const ringCards = [
    ...(feed?.romanticHindi?.length
      ? [{
          key: 'ring_romantic',
          title: 'Bollywood Romantic',
          eyebrow: feed.romanticHindi.slice(0, 2).map((t) => t.artist.split(',')[0]).join(', '),
          artwork: feed.romanticHindi[0].artwork,
          minis: feed.romanticHindi.slice(1, 4).map((t) => t.artworkSmall || t.artwork),
          count: feed.romanticHindi.length > 9 ? '99+' : String(feed.romanticHindi.length),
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

  const renderBleedSection = (eyebrow, subtitle, items, ctxName) => {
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
            {items.map((t) => {
              const active = currentTrack?.id === t.id && isPlaying;
              return (
                <div
                  key={t.id}
                  className="wavr-bleed-card"
                  onClick={() => (currentTrack?.id === t.id ? togglePlay() : playTrack(t, items, ctxName))}
                >
                  <Artwork src={t.artwork} alt={t.title} iconSize={34} />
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
        )}
      </section>
    );
  };

  return (
    <div className="page-pad ambient-content">
      {/* Centered REPLAY'26 + Download Android App Pills */}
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

        {!isWavrApp() && (
          <a
            href="/wavr.apk"
            download="wavr.apk"
            className="wavr-download-pill"
            title="Download wavr Android App (v2.1.0 Live Sync)"
          >
            <Download size={13} />
            <span>Get Android App</span>
          </a>
        )}
      </div>

      {/* INDIA'S BIGGEST HITS — Wide Blurred-Glass Hero Cards */}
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
                  onClick={() =>
                    playing
                      ? togglePlay()
                      : playTrack(hero.tracks[0], hero.tracks, hero.contextName)
                  }
                >
                  <div className="wavr-hero-meta-top">
                    <div className="wavr-hero-artists">{hero.eyebrow}</div>
                    <div className="wavr-hero-title">{hero.title}</div>
                  </div>
                  <div className="wavr-hero-frame">
                    <div
                      className="wavr-hero-blur"
                      style={{ backgroundImage: `url("${hero.artwork}")` }}
                    />
                    <div className="wavr-hero-cover">
                      <Artwork src={hero.artwork} alt={hero.title} iconSize={48} />
                    </div>
                    <button
                      className="wavr-gold-play"
                      aria-label={playing ? `Pause ${hero.title}` : `Play ${hero.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        playing
                          ? togglePlay()
                          : playTrack(hero.tracks[0], hero.tracks, hero.contextName);
                      }}
                    >
                      {playing ? (
                        <Pause size={18} fill="#12100d" />
                      ) : (
                        <Play size={18} fill="#12100d" style={{ marginLeft: 2 }} />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* COSY SEASON / INDIA CHARTS — Circular Gold-Ringed Cards with 99+ Badge & Mini Avatars */}
      <section className="section-block">
        <div className="wavr-section-head">
          <div>
            <h2 className="wavr-eyebrow">COSY SEASON</h2>
            <div className="wavr-subtitle">Snug music that feels like a hug</div>
          </div>
        </div>
        {loading ? (
          <RingSkeleton />
        ) : (
          <div className="wavr-carousel">
            {ringCards.map((card) => (
              <button key={card.key} className="wavr-ring-card" onClick={card.onClick}>
                <div className="wavr-ring-stage">
                  <div className="wavr-ring-circle">
                    <Artwork src={card.artwork} alt={card.title} round iconSize={34} />
                  </div>
                  <span className="wavr-ring-count">{card.count}</span>
                  {card.minis.length > 0 && (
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

      {/* Full-Bleed Nostalgic & Trending Carousels */}
      {renderBleedSection(
        'BRB, BEING NOSTALGIC!',
        'Throwback vibes & timeless Hindi melodies',
        feed?.romanticHindi,
        'Bollywood Romantic'
      )}

      {renderBleedSection(
        'PUNJABI FIRE',
        'High-energy Punjabi bangers — full 320kbps',
        feed?.punjabiHits,
        'Punjabi Hits'
      )}

      {renderBleedSection(
        'DESI HIP-HOP',
        'Bars, beats & underground India',
        feed?.desiHipHop,
        'Desi Hip-Hop'
      )}

      {renderBleedSection(
        'TAMIL & TELUGU',
        'South Indian chartbusters',
        feed?.southHits,
        'Tamil & Telugu Hits'
      )}

      {renderBleedSection(
        "TODAY'S GLOBAL HITS",
        'Full-length indie & electronic worldwide',
        feed?.globalTrending,
        'Global Trending'
      )}

      {recentlyPlayed.length > 0 &&
        renderBleedSection(
          'JUMP BACK IN',
          'Your recently played tracks',
          recentlyPlayed.slice(0, 10),
          'Recently Played'
        )}
    </div>
  );
}
