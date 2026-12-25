import React, { useEffect, useState } from 'react';
import { Play, Pause, BadgeCheck, Loader2 } from 'lucide-react';
import { getArtistDetail } from '../api/musicApi';
import { usePlayer } from '../context/PlayerContext';
import { useLibrary } from '../context/LibraryContext';
import { formatCount } from '../utils/format';
import { extractDominantColor } from '../utils/color';
import { TrackRow } from '../components/TrackRow';
import { MediaCard } from '../components/MediaCard';
import { Artwork } from '../components/Artwork';

export function ArtistPage({ artistId, onNavigate, onOpenMenu, onTintChange }) {
  const { currentTrack, isPlaying, contextName, playTrack, togglePlay } = usePlayer();
  const { isFollowingArtist, toggleFollowArtist } = useLibrary();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getArtistDetail(artistId)
      .then((res) => {
        if (alive) {
          setData(res);
          setLoading(false);
          if (res?.artist?.image) {
            extractDominantColor(res.artist.image, res.artist.name).then((c) => {
              if (alive) onTintChange?.(c);
            });
          }
        }
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, [artistId, onTintChange]);

  if (loading) {
    return (
      <div className="page-pad" style={{ display: 'flex', alignItems: 'center', gap: 10, paddingTop: 40, color: '#b3b3b3' }}>
        <Loader2 size={22} className="spin" /> Loading artist…
      </div>
    );
  }

  if (!data?.artist) {
    return (
      <div className="empty-state">
        <h3>Artist unavailable</h3>
        <button className="primary-btn green" onClick={() => onNavigate({ view: 'home' })}>Go Home</button>
      </div>
    );
  }

  const { artist, tracks, albums } = data;
  const following = isFollowingArtist(artist.id);
  const isArtistPlaying = isPlaying && contextName === artist.name;

  return (
    <div className="ambient-content">
      <div className="detail-hero">
        <div className="detail-cover round">
          <Artwork src={artist.image} alt={artist.name} round iconSize={64} />
        </div>
        <div className="detail-meta">
          <span className="detail-type">
            {artist.verified && <BadgeCheck size={18} color="#4cb3ff" fill="#4cb3ff" stroke="#000" />}
            {artist.verified ? 'Verified Artist' : 'Artist'}
          </span>
          <h1 className="detail-title">{artist.name}</h1>
          {artist.followers !== null && (
            <div className="detail-stats">
              <span>{formatCount(artist.followers)} followers</span>
              <span>•</span>
              <span>{artist.trackCount} tracks</span>
            </div>
          )}
          {artist.bio && <p className="detail-desc">{artist.bio}</p>}
        </div>
      </div>

      <div className="detail-actions">
        <button
          className="big-play-btn"
          disabled={tracks.length === 0}
          onClick={() => {
            if (tracks.length === 0) return;
            if (contextName === artist.name && currentTrack) togglePlay();
            else playTrack(tracks[0], tracks, artist.name);
          }}
        >
          {isArtistPlaying ? <Pause size={24} fill="#000" /> : <Play size={24} fill="#000" style={{ marginLeft: 3 }} />}
        </button>

        <button
          className={`outline-pill-btn ${following ? 'active' : ''}`}
          onClick={() => toggleFollowArtist(artist)}
        >
          {following ? 'Following' : 'Follow'}
        </button>
      </div>

      {tracks.length > 0 && (
        <section className="track-table-wrap">
          <h2 className="section-title" style={{ marginBottom: 12 }}>Popular</h2>
          {tracks.slice(0, 15).map((t, i) => (
            <TrackRow
              key={t.id}
              track={t}
              index={i}
              list={tracks}
              contextName={artist.name}
              onOpenMenu={onOpenMenu}
              onNavigateArtist={(id) => onNavigate({ view: 'artist', id })}
              onNavigateAlbum={(id) => onNavigate({ view: 'api_playlist', id, rawId: id.split(':')[1] })}
            />
          ))}
        </section>
      )}

      {albums.length > 0 && (
        <section className="page-pad section-block">
          <h2 className="section-title" style={{ marginBottom: 14 }}>Albums & Playlists</h2>
          <div className="card-grid">
            {albums.map((al) => (
              <MediaCard
                key={al.id}
                title={al.name}
                subtitle={`${al.type === 'album' ? 'Album' : 'Playlist'} • ${al.trackCount} tracks`}
                artwork={al.artwork}
                onClick={() => onNavigate({ view: 'api_playlist', id: al.id, rawId: al.rawId, meta: al })}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
