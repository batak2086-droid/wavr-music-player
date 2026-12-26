import React from 'react';
import { Plus, Heart, Clock, Download } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { formatBytes } from '../utils/offlineStore';
import { Artwork } from '../components/Artwork';

export function LibraryPage({ onNavigate, onCreatePlaylist }) {
  const { likedSongs, recentlyPlayed, downloads, totalDownloadBytes, playlists, savedAlbums, followedArtists } = useLibrary();

  return (
    <div className="page-pad ambient-content">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, marginBottom: 18 }}>
        <h1 style={{ fontSize: 30, fontWeight: 900, letterSpacing: '-0.03em', margin: 0 }}>Your Library</h1>
        <button className="primary-btn green" style={{ gap: 6, padding: '8px 16px' }} onClick={() => onCreatePlaylist?.()}>
          <Plus size={16} /> New playlist
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <button className="library-item" onClick={() => onNavigate({ view: 'liked' })}>
          <div className="library-thumb liked"><Heart size={20} fill="#fff" color="#fff" /></div>
          <div className="library-item-text">
            <div className="library-item-title">Liked Songs</div>
            <div className="library-item-sub">Playlist • {likedSongs.length} songs</div>
          </div>
        </button>

        <button className="library-item" onClick={() => onNavigate({ view: 'downloads' })}>
          <div className="library-thumb downloads"><Download size={20} color="#e3d5b8" /></div>
          <div className="library-item-text">
            <div className="library-item-title">Downloads</div>
            <div className="library-item-sub">
              Offline in app • {downloads.length} {downloads.length === 1 ? 'song' : 'songs'}
              {totalDownloadBytes > 0 ? ` • ${formatBytes(totalDownloadBytes)}` : ''}
            </div>
          </div>
        </button>

        {recentlyPlayed.length > 0 && (
          <button className="library-item" onClick={() => onNavigate({ view: 'recent' })}>
            <div className="library-thumb recent"><Clock size={20} color="#fff" /></div>
            <div className="library-item-text">
              <div className="library-item-title">Recently Played</div>
              <div className="library-item-sub">Smart list • {recentlyPlayed.length} tracks</div>
            </div>
          </button>
        )}

        {playlists.map((pl) => (
          <button
            key={pl.id}
            className="library-item"
            onClick={() => onNavigate({ view: 'custom_playlist', id: pl.id })}
          >
            <div className="library-thumb">
              <Artwork tracks={pl.tracks} gradient={pl.gradient} alt={pl.name} iconSize={20} />
            </div>
            <div className="library-item-text">
              <div className="library-item-title">{pl.name}</div>
              <div className="library-item-sub">Playlist • {pl.tracks.length} songs</div>
            </div>
          </button>
        ))}

        {savedAlbums.map((al) => (
          <button
            key={al.id}
            className="library-item"
            onClick={() =>
              onNavigate({
                view: 'api_playlist',
                id: al.id,
                rawId: al.rawId,
                meta: al,
              })
            }
          >
            <div className="library-thumb">
              <Artwork src={al.artwork} alt={al.name} iconSize={20} />
            </div>
            <div className="library-item-text">
              <div className="library-item-title">{al.name}</div>
              <div className="library-item-sub">{al.type === 'playlist' ? 'Playlist' : 'Album'} • {al.owner}</div>
            </div>
          </button>
        ))}

        {followedArtists.map((ar) => (
          <button
            key={ar.id}
            className="library-item"
            onClick={() => onNavigate({ view: 'artist', id: ar.id })}
          >
            <div className="library-thumb round">
              <Artwork src={ar.image} alt={ar.name} round iconSize={20} />
            </div>
            <div className="library-item-text">
              <div className="library-item-title">{ar.name}</div>
              <div className="library-item-sub">Artist</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
