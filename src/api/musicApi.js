import { parseLrc, decodeHtml } from '../utils/format';

// Full-length public APIs (ZERO 30s previews, NO API key needed, CORS enabled)
const SAAVN_MIRRORS = [
  'https://saavn.sumit.co/api',
  'https://jiosavan-api-with-playlist.vercel.app/api',
];
const AUDIUS_BASE = 'https://api.audius.co/v1';
const AUDIUS_APP = 'soundify_spotify_clone';
const LRCLIB_BASE = 'https://lrclib.net/api';

const cache = new Map();

async function fetchJson(url, { ttl = 120000, timeout = 9000 } = {}) {
  const now = Date.now();
  const cached = cache.get(url);
  if (cached && now - cached.time < ttl) return cached.data;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    cache.set(url, { time: now, data });
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchSaavn(path, opts) {
  let lastErr;
  for (const base of SAAVN_MIRRORS) {
    try {
      const data = await fetchJson(`${base}${path}`, opts);
      if (data && (data.success !== false)) return data;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('JioSaavn mirrors unavailable');
}

function getPreferredQuality() {
  try {
    return JSON.parse(localStorage.getItem('soundify_v1_audio_quality') || '"320kbps"');
  } catch {
    return '320kbps';
  }
}

function pickSaavnImage(images, prefer = '500x500') {
  if (!Array.isArray(images) || images.length === 0) return '';
  return (
    images.find((i) => i.quality === prefer)?.url ||
    images[images.length - 1]?.url ||
    images[0]?.url ||
    ''
  );
}

function pickSaavnStreams(downloadUrl = []) {
  if (!Array.isArray(downloadUrl) || downloadUrl.length === 0) return { primary: '', fallbacks: [] };
  const pref = getPreferredQuality();
  const order = pref === '96kbps'
    ? ['96kbps', '160kbps', '320kbps', '48kbps']
    : pref === '160kbps'
    ? ['160kbps', '320kbps', '96kbps', '48kbps']
    : ['320kbps', '160kbps', '96kbps', '48kbps'];

  const urls = [];
  for (const q of order) {
    const found = downloadUrl.find((d) => d.quality === q)?.url;
    if (found && !urls.includes(found)) urls.push(found);
  }
  for (const d of downloadUrl) {
    if (d?.url && !urls.includes(d.url)) urls.push(d.url);
  }
  return {
    primary: urls[0] || '',
    fallbacks: urls.slice(1),
  };
}

export const BROWSE_CATEGORIES = [
  { id: 'bollywood', title: 'Bollywood', color: '#e13300', query: 'Bollywood Hits', source: 'saavn' },
  { id: 'hindi', title: 'Hindi Hits', color: '#dc148c', query: 'Hindi Top 50', source: 'saavn' },
  { id: 'punjabi', title: 'Punjabi', color: '#bc5900', query: 'Punjabi Hits', source: 'saavn' },
  { id: 'desi-hiphop', title: 'Desi Hip-Hop', color: '#777777', query: 'Desi Hip Hop Hindi Rap', source: 'saavn' },
  { id: 'romantic-hindi', title: 'Hindi Romantic', color: '#e8115b', query: 'Bollywood Romantic Songs', source: 'saavn' },
  { id: 'tamil', title: 'Tamil Hits', color: '#006450', query: 'Tamil Top Hits', source: 'saavn' },
  { id: 'telugu', title: 'Telugu Hits', color: '#8400e7', query: 'Telugu Top Hits', source: 'saavn' },
  { id: 'old-classics', title: '90s & 2000s Hindi', color: '#a56752', query: '90s Bollywood Evergreen', source: 'saavn' },
  { id: 'sufi-bhakti', title: 'Sufi & Devotional', color: '#477d95', query: 'Sufi Qawwali Hindi', source: 'saavn' },
  { id: 'marathi', title: 'Marathi', color: '#148a08', query: 'Marathi Superhits', source: 'saavn' },
  { id: 'pop', title: 'Global Pop', color: '#b02897', query: 'English Pop Hits', source: 'both', audiusGenre: 'Pop' },
  { id: 'electronic', title: 'Electronic', color: '#0d73ec', query: 'electronic', source: 'audius', audiusGenre: 'Electronic' },
  { id: 'lofi', title: 'Lo-Fi & Chill', color: '#1e3264', query: 'Hindi Lofi Chill', source: 'both', audiusGenre: 'Lo-Fi' },
  { id: 'rock', title: 'Rock', color: '#e91429', query: 'Rock Hits', source: 'both', audiusGenre: 'Rock' },
  { id: 'rnb', title: 'R&B & Soul', color: '#503750', query: 'r&b soul', source: 'audius', audiusGenre: 'R&B/Soul' },
  { id: 'party', title: 'Indian Party', color: '#283ea3', query: 'Bollywood Dance Party', source: 'saavn' },
];

export function normalizeSaavnSong(s) {
  if (!s || !s.id) return null;
  const { primary, fallbacks } = pickSaavnStreams(s.downloadUrl);
  if (!primary) return null;

  const primaryArtists = s.artists?.primary || [];
  const artistNames = primaryArtists.length
    ? primaryArtists.map((a) => decodeHtml(a.name)).filter(Boolean).slice(0, 3).join(', ')
    : decodeHtml(s.primaryArtists || s.artists?.all?.[0]?.name || 'Unknown Artist');
  const firstArtistId = primaryArtists[0]?.id ? `saavn:${primaryArtists[0].id}` : '';
  const lang = s.language ? s.language.charAt(0).toUpperCase() + s.language.slice(1) : 'Hindi';

  return {
    id: `saavn:${s.id}`,
    rawId: s.id,
    source: 'saavn',
    isFullTrack: true,
    title: decodeHtml(s.name || 'Untitled'),
    artist: artistNames,
    artistId: firstArtistId,
    artistImage: pickSaavnImage(primaryArtists[0]?.image, '500x500'),
    album: decodeHtml(s.album?.name || 'Single'),
    albumId: s.album?.id ? `saavn_al:${s.album.id}` : null,
    duration: Number(s.duration) || 0,
    artwork: pickSaavnImage(s.image, '500x500'),
    artworkSmall: pickSaavnImage(s.image, '150x150'),
    streamUrl: primary,
    fallbackStreamUrls: fallbacks,
    genre: lang,
    language: s.language || 'hindi',
    playCount: Number(s.playCount) || 0,
    releaseDate: s.releaseDate || (s.year ? `${s.year}-01-01` : null),
    explicit: Boolean(s.explicitContent),
    bpm: null,
    mood: s.year ? String(s.year) : null,
    description: s.label ? `Label: ${decodeHtml(s.label)} • ${lang}` : `${lang} • 320kbps Full Track`,
  };
}

export function normalizeSaavnAlbum(a) {
  if (!a || !a.id) return null;
  const owner =
    a.artists?.primary?.map((x) => decodeHtml(x.name)).slice(0, 2).join(', ') ||
    decodeHtml(a.primaryArtists || 'Artist');
  return {
    id: `saavn_al:${a.id}`,
    rawId: a.id,
    source: 'saavn',
    type: 'album',
    name: decodeHtml(a.name || 'Untitled Album'),
    description: decodeHtml(a.description || `${a.language || 'Indian'} Album${a.year ? ` • ${a.year}` : ''}`),
    owner,
    ownerId: a.artists?.primary?.[0]?.id ? `saavn:${a.artists.primary[0].id}` : '',
    artwork: pickSaavnImage(a.image, '500x500'),
    trackCount: Number(a.songCount) || (Array.isArray(a.songs) ? a.songs.length : 0),
    releaseDate: a.year ? `${a.year}-01-01` : null,
    tracks: Array.isArray(a.songs) ? a.songs.map(normalizeSaavnSong).filter(Boolean) : null,
  };
}

export function normalizeSaavnPlaylist(p) {
  if (!p || !p.id) return null;
  return {
    id: `saavn_pl:${p.id}`,
    rawId: p.id,
    source: 'saavn',
    type: 'playlist',
    name: decodeHtml(p.name || 'Untitled Playlist'),
    description: decodeHtml(p.description || 'Curated Indian playlist'),
    owner: 'India Charts',
    ownerId: '',
    artwork: pickSaavnImage(p.image, '500x500'),
    trackCount: Number(p.songCount) || (Array.isArray(p.songs) ? p.songs.length : 0),
    tracks: Array.isArray(p.songs) ? p.songs.map(normalizeSaavnSong).filter(Boolean) : null,
  };
}

export function normalizeSaavnArtist(a) {
  if (!a || !a.id) return null;
  return {
    id: `saavn:${a.id}`,
    rawId: a.id,
    source: 'saavn',
    name: decodeHtml(a.name || 'Artist'),
    handle: a.dominantLanguage || 'Indian Music',
    image: pickSaavnImage(a.image, '500x500'),
    banner: pickSaavnImage(a.image, '500x500'),
    followers: Number(a.followerCount) || null,
    trackCount: Array.isArray(a.topSongs) ? a.topSongs.length : 0,
    verified: Boolean(a.isVerified ?? true),
    bio: a.bio?.map?.((b) => decodeHtml(b.text)).join(' ') || `${a.dominantType || 'Music'} artist`,
    location: '',
  };
}

export function normalizeAudiusTrack(t) {
  if (!t || !t.id || t.is_streamable === false || t.is_stream_gated) return null;
  const duration = Number(t.duration) || 0;
  if (duration < 30) return null;

  const art =
    t.artwork?.['480x480'] ||
    t.artwork?.['1000x1000'] ||
    t.artwork?.['150x150'] ||
    t.user?.profile_picture?.['480x480'] ||
    '';
  const artSmall = t.artwork?.['150x150'] || art;

  const apiStream = `${AUDIUS_BASE}/tracks/${encodeURIComponent(t.id)}/stream?app_name=${AUDIUS_APP}`;
  const directStream = t.stream?.url || '';
  const fallbacks = [];
  if (directStream && directStream !== apiStream) fallbacks.push(apiStream);
  if (directStream && Array.isArray(t.stream?.mirrors)) {
    try {
      const parsed = new URL(directStream);
      for (const mirror of t.stream.mirrors.slice(0, 2)) {
        const mUrl = `${mirror.replace(/\/$/, '')}${parsed.pathname}${parsed.search}`;
        if (mUrl !== directStream && mUrl !== apiStream) fallbacks.push(mUrl);
      }
    } catch {
      // Ignore
    }
  }

  return {
    id: `audius:${t.id}`,
    rawId: t.id,
    source: 'audius',
    isFullTrack: true,
    title: t.title || 'Untitled Track',
    artist: t.user?.name || t.user?.handle || 'Unknown Artist',
    artistId: t.user?.id ? `audius:${t.user.id}` : '',
    artistImage: t.user?.profile_picture?.['480x480'] || t.user?.profile_picture?.['150x150'] || '',
    album: t.mood ? `${t.genre || 'Single'} • ${t.mood}` : t.genre || 'Single',
    albumId: null,
    duration,
    artwork: art,
    artworkSmall: artSmall,
    streamUrl: directStream || apiStream,
    fallbackStreamUrls: fallbacks,
    genre: t.genre || 'Music',
    playCount: Number(t.play_count) || 0,
    releaseDate: t.release_date || t.created_at || null,
    explicit: Boolean(t.parental_warning_type),
    bpm: t.bpm || null,
    mood: t.mood || null,
    description: t.description || '',
  };
}

export function normalizeAudiusPlaylist(p) {
  if (!p || !p.id) return null;
  const art =
    p.artwork?.['480x480'] ||
    p.artwork?.['1000x1000'] ||
    p.artwork?.['150x150'] ||
    p.user?.profile_picture?.['480x480'] ||
    '';
  return {
    id: `audius_pl:${p.id}`,
    rawId: p.id,
    source: 'audius',
    type: p.is_album ? 'album' : 'playlist',
    name: p.playlist_name || 'Untitled Playlist',
    description: p.description || `Curated by ${p.user?.name || 'Audius'}`,
    owner: p.user?.name || p.user?.handle || 'Audius',
    ownerId: p.user?.id ? `audius:${p.user.id}` : '',
    artwork: art,
    trackCount: p.track_count || (Array.isArray(p.tracks) ? p.tracks.length : 0),
    tracks: Array.isArray(p.tracks) ? p.tracks.map(normalizeAudiusTrack).filter(Boolean) : null,
  };
}

export function normalizeAudiusArtist(u) {
  if (!u || !u.id) return null;
  return {
    id: `audius:${u.id}`,
    rawId: u.id,
    source: 'audius',
    name: u.name || u.handle || 'Artist',
    handle: u.handle || '',
    image: u.profile_picture?.['480x480'] || u.profile_picture?.['1000x1000'] || u.profile_picture?.['150x150'] || '',
    banner: u.cover_photo?.['2000x'] || u.cover_photo?.['640x'] || '',
    followers: u.follower_count || 0,
    trackCount: u.track_count || 0,
    verified: Boolean(u.is_verified),
    bio: u.bio || '',
    location: u.location || '',
  };
}

// JioSaavn Helpers
export async function searchSaavnSongs(query, limit = 18) {
  const res = await fetchSaavn(`/search/songs?query=${encodeURIComponent(query)}&limit=${limit}`);
  return (res?.data?.results || []).map(normalizeSaavnSong).filter(Boolean);
}

export async function searchSaavnPlaylists(query, limit = 10) {
  const res = await fetchSaavn(`/search/playlists?query=${encodeURIComponent(query)}&limit=${limit}`);
  return (res?.data?.results || []).map(normalizeSaavnPlaylist).filter(Boolean);
}

export async function searchSaavnAlbums(query, limit = 10) {
  const res = await fetchSaavn(`/search/albums?query=${encodeURIComponent(query)}&limit=${limit}`);
  return (res?.data?.results || []).map(normalizeSaavnAlbum).filter(Boolean);
}

export async function searchSaavnArtists(query, limit = 8) {
  const res = await fetchSaavn(`/search/artists?query=${encodeURIComponent(query)}&limit=${limit}`);
  return (res?.data?.results || []).map(normalizeSaavnArtist).filter(Boolean);
}

export async function getSaavnPlaylistDetail(playlistId) {
  const res = await fetchSaavn(`/playlists?id=${encodeURIComponent(playlistId)}&limit=50`);
  const pl = normalizeSaavnPlaylist(res?.data);
  if (!pl) return { tracks: [] };
  return { ...pl, tracks: pl.tracks || [], trackCount: (pl.tracks || []).length };
}

export async function getSaavnAlbumDetail(albumId) {
  const res = await fetchSaavn(`/albums?id=${encodeURIComponent(albumId)}`);
  const al = normalizeSaavnAlbum(res?.data);
  if (!al) return { tracks: [] };
  return { ...al, tracks: al.tracks || [], trackCount: (al.tracks || []).length };
}

// Audius Helpers
export async function getAudiusTrendingTracks({ genre = '', limit = 12, minDuration = 60, maxDuration = 600 } = {}) {
  const params = new URLSearchParams({ limit: String(limit + 10), time: 'week', app_name: AUDIUS_APP });
  if (genre) params.set('genre', genre);
  const res = await fetchJson(`${AUDIUS_BASE}/tracks/trending?${params.toString()}`);
  return (res?.data || [])
    .map(normalizeAudiusTrack)
    .filter(Boolean)
    .filter((t) => t.duration >= minDuration && (!maxDuration || t.duration <= maxDuration))
    .slice(0, limit);
}

export async function getAudiusPlaylistDetail(playlistId) {
  const [metaRes, tracksRes] = await Promise.all([
    fetchJson(`${AUDIUS_BASE}/playlists/${encodeURIComponent(playlistId)}?app_name=${AUDIUS_APP}`),
    fetchJson(`${AUDIUS_BASE}/playlists/${encodeURIComponent(playlistId)}/tracks?app_name=${AUDIUS_APP}`),
  ]);
  const raw = Array.isArray(metaRes?.data) ? metaRes.data[0] : metaRes?.data;
  const tracks = (tracksRes?.data || []).map(normalizeAudiusTrack).filter(Boolean);
  const pl = normalizeAudiusPlaylist(raw);
  if (!pl) return { tracks };
  return { ...pl, tracks, trackCount: tracks.length };
}

// Unified Collection Detail (handles JioSaavn Playlists, JioSaavn Albums, and Audius Playlists!)
export async function getCollectionDetail(id, rawId) {
  if (id?.startsWith('saavn_pl:')) return getSaavnPlaylistDetail(rawId || id.split(':')[1]);
  if (id?.startsWith('saavn_al:')) return getSaavnAlbumDetail(rawId || id.split(':')[1]);
  return getAudiusPlaylistDetail(rawId || id.split(':')[1]);
}

// Unified Artist Detail (handles both JioSaavn & Audius artists!)
export async function getArtistDetail(artistId) {
  if (!artistId) return null;
  const [source, rawId] = artistId.includes(':') ? artistId.split(':') : ['saavn', artistId];

  if (source === 'saavn') {
    const res = await fetchSaavn(`/artists/${encodeURIComponent(rawId)}?songCount=25&albumCount=14`);
    const d = res?.data;
    if (!d) return null;
    const artist = normalizeSaavnArtist(d);
    const tracks = (d.topSongs || []).map(normalizeSaavnSong).filter(Boolean);
    const albums = (d.topAlbums || []).map(normalizeSaavnAlbum).filter(Boolean);
    return { artist, tracks, albums };
  }

  const [userRes, tracksRes, playlistsRes] = await Promise.all([
    fetchJson(`${AUDIUS_BASE}/users/${encodeURIComponent(rawId)}?app_name=${AUDIUS_APP}`),
    fetchJson(`${AUDIUS_BASE}/users/${encodeURIComponent(rawId)}/tracks?limit=40&app_name=${AUDIUS_APP}`),
    fetchJson(`${AUDIUS_BASE}/users/${encodeURIComponent(rawId)}/playlists?limit=16&app_name=${AUDIUS_APP}`).catch(
      () => ({ data: [] })
    ),
  ]);
  const artist = normalizeAudiusArtist(userRes?.data);
  const tracks = (tracksRes?.data || []).map(normalizeAudiusTrack).filter(Boolean);
  const albums = (playlistsRes?.data || []).map(normalizeAudiusPlaylist).filter(Boolean);
  return { artist, tracks, albums };
}

// Unified Search (Indian JioSaavn songs first + Global Audius full tracks!)
export async function searchAllMusic(query, { limit = 20 } = {}) {
  const q = query.trim();
  if (!q) return { tracks: [], artists: [], albums: [], playlists: [] };

  const [
    saavnSongs,
    saavnArtists,
    saavnAlbums,
    saavnPlaylists,
    audiusTracks,
    audiusArtists,
    audiusPlaylists,
  ] = await Promise.all([
    searchSaavnSongs(q, limit).catch(() => []),
    searchSaavnArtists(q, 8).catch(() => []),
    searchSaavnAlbums(q, 10).catch(() => []),
    searchSaavnPlaylists(q, 8).catch(() => []),
    fetchJson(`${AUDIUS_BASE}/tracks/search?query=${encodeURIComponent(q)}&limit=10&app_name=${AUDIUS_APP}`)
      .then((r) => (r?.data || []).map(normalizeAudiusTrack).filter(Boolean))
      .catch(() => []),
    fetchJson(`${AUDIUS_BASE}/users/search?query=${encodeURIComponent(q)}&limit=4&app_name=${AUDIUS_APP}`)
      .then((r) => (r?.data || []).map(normalizeAudiusArtist).filter(Boolean))
      .catch(() => []),
    fetchJson(`${AUDIUS_BASE}/playlists/search?query=${encodeURIComponent(q)}&limit=6&app_name=${AUDIUS_APP}`)
      .then((r) => (r?.data || []).map(normalizeAudiusPlaylist).filter(Boolean))
      .catch(() => []),
  ]);

  return {
    tracks: [...saavnSongs, ...audiusTracks],
    artists: [...saavnArtists, ...audiusArtists],
    albums: [...saavnAlbums, ...audiusPlaylists.filter((p) => p.type === 'album')],
    playlists: [...saavnPlaylists, ...audiusPlaylists.filter((p) => p.type !== 'album')],
  };
}

// Home Feed rich with Indian Charts, Bollywood, Punjabi, South Indian, Desi Hip-Hop & Global Full Tracks
export async function getHomeFeed() {
  const [
    hindiTrending,
    indiaPlaylists,
    punjabiHits,
    romanticHindi,
    southHits,
    desiHipHop,
    globalTrending,
  ] = await Promise.all([
    searchSaavnSongs('Arijit Singh Trending Hindi', 12).catch(() => []),
    searchSaavnPlaylists('India Superhits Top 50', 10).catch(() => []),
    searchSaavnSongs('Diljit Dosanjh Punjabi Hits', 12).catch(() => []),
    searchSaavnSongs('Shreya Ghoshal Romantic', 12).catch(() => []),
    searchSaavnSongs('Anirudh AR Rahman Hits', 12).catch(() => []),
    searchSaavnSongs('DIVINE Hindi Rap', 12).catch(() => []),
    getAudiusTrendingTracks({ limit: 12 }).catch(() => []),
  ]);

  return {
    hindiTrending,
    indiaPlaylists,
    punjabiHits,
    romanticHindi,
    southHits,
    desiHipHop,
    globalTrending,
  };
}

export async function getCategoryContent(category) {
  const tasks = [];

  if (category.source === 'saavn' || category.source === 'both') {
    tasks.push(
      searchSaavnSongs(category.query, 24).catch(() => []),
      searchSaavnPlaylists(category.query, 8).catch(() => [])
    );
  } else {
    tasks.push(Promise.resolve([]), Promise.resolve([]));
  }

  if (category.source === 'audius' || category.source === 'both') {
    tasks.push(
      getAudiusTrendingTracks({ genre: category.audiusGenre, limit: 14, minDuration: 45, maxDuration: 900 }).catch(
        () => []
      )
    );
  } else {
    tasks.push(Promise.resolve([]));
  }

  const [saavnTracks, saavnPlaylists, audiusTracks] = await Promise.all(tasks);
  const allTracks = [...saavnTracks, ...audiusTracks];

  return {
    tracks: allTracks.slice(0, 12),
    moreTracks: allTracks.slice(12),
    playlists: saavnPlaylists,
  };
}

export async function fetchSyncedLyrics(track) {
  if (!track || !track.title) return { synced: [], plain: '', found: false };
  const cleanTitle = track.title
    .replace(/\(.*?(from|official|video|audio|lyric|remix|feat\.?|ft\.?|version|edit|master|exclusive).*?\)/gi, '')
    .replace(/\[.*?\]/g, '')
    .trim();
  const primaryArtist = (track.artist || '').split(',')[0].trim();
  const q = `${cleanTitle} ${primaryArtist}`.trim();
  try {
    const res = await fetchJson(`${LRCLIB_BASE}/search?q=${encodeURIComponent(q)}`, {
      ttl: 600000,
      timeout: 7000,
    });
    if (!Array.isArray(res) || res.length === 0) {
      return { synced: [], plain: '', found: false };
    }
    const targetDur = track.duration || 0;
    const ranked = res
      .map((item) => {
        let score = 0;
        if (item.syncedLyrics) score += 100;
        else if (item.plainLyrics) score += 30;
        const tn = (item.trackName || '').toLowerCase();
        const an = (item.artistName || '').toLowerCase();
        if (tn.includes(cleanTitle.toLowerCase()) || cleanTitle.toLowerCase().includes(tn)) score += 40;
        if (primaryArtist && (an.includes(primaryArtist.toLowerCase()) || primaryArtist.toLowerCase().includes(an))) score += 40;
        if (targetDur > 35 && item.duration) {
          const diff = Math.abs(item.duration - targetDur);
          if (diff <= 5) score += 30;
          else if (diff <= 15) score += 15;
        }
        return { item, score };
      })
      .sort((a, b) => b.score - a.score);

    const best = ranked[0]?.item;
    if (!best) return { synced: [], plain: '', found: false };
    const synced = best.syncedLyrics ? parseLrc(best.syncedLyrics) : [];
    return {
      synced,
      plain: best.plainLyrics || '',
      found: synced.length > 0 || Boolean(best.plainLyrics),
      matchedTrack: best.trackName,
      matchedArtist: best.artistName,
    };
  } catch {
    return { synced: [], plain: '', found: false };
  }
}
