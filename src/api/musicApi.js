import { parseLrc, decodeHtml } from '../utils/format';

// Full-length public APIs (ZERO 30s previews, NO API key needed, CORS enabled)
const SAAVN_MIRRORS = [
  'https://jiosavan-api-with-playlist.vercel.app/api',
  'https://saavn.sumit.co/api',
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
      if (data && data.success !== false) return data;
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
  return { primary: urls[0] || '', fallbacks: urls.slice(1) };
}

export const BROWSE_CATEGORIES = [
  { id: 'chill', title: 'Chill', color: '#787266', query: 'Hindi Chill Acoustic', source: 'saavn' },
  { id: 'commute', title: 'Commute', color: '#6b655c', query: 'Drive Road Trip Hindi', source: 'saavn' },
  { id: 'energize', title: 'Energize', color: '#7c705d', query: 'Bollywood High Energy', source: 'saavn' },
  { id: 'feel-good', title: 'Feel good', color: '#837966', query: 'Feel Good Hindi Songs', source: 'saavn' },
  { id: 'focus', title: 'Focus', color: '#66635c', query: 'Instrumental Focus Lofi', source: 'both', audiusGenre: 'Ambient' },
  { id: 'gaming', title: 'Gaming', color: '#5c5b59', query: 'Gaming Phonk EDM', source: 'both', audiusGenre: 'Electronic' },
  { id: 'party', title: 'Party', color: '#786e60', query: 'Bollywood Dance Party', source: 'saavn' },
  { id: 'romance', title: 'Romance', color: '#7c6b66', query: 'Bollywood Romantic Hits', source: 'saavn' },
  { id: 'sad', title: 'Sad', color: '#5f5c57', query: 'Hindi Sad Heartbreak Songs', source: 'saavn' },
  { id: 'sleep', title: 'Sleep', color: '#585c63', query: 'Soft Lofi Sleep Piano', source: 'both', audiusGenre: 'Ambient' },
  { id: 'workout', title: 'Workout', color: '#6a655e', query: 'Gym Workout Punjabi Hindi', source: 'saavn' },
  { id: 'bollywood', title: 'Bollywood', color: '#7b6552', query: 'Bollywood Top Hits', source: 'saavn' },
  { id: 'bhojpuri', title: 'Bhojpuri', color: '#6e655a', query: 'Bhojpuri Superhit Songs', source: 'saavn' },
  { id: 'carnatic', title: 'Carnatic classical', color: '#706356', query: 'Carnatic Classical', source: 'saavn' },
  { id: 'classical', title: 'Classical', color: '#736c62', query: 'Classical Instrumental India', source: 'saavn' },
  { id: 'electronic', title: 'Dance & electronic', color: '#5e6268', query: 'electronic', source: 'audius', audiusGenre: 'Electronic' },
  { id: 'desi-hiphop', title: 'Desi hip-hop', color: '#5c5954', query: 'DIVINE Hindi Rap', source: 'saavn' },
  { id: 'devotional', title: 'Devotional', color: '#7b6d58', query: 'Hanuman Chalisa Bhajan', source: 'saavn' },
  { id: 'folk', title: 'Folk & acoustic', color: '#6a6357', query: 'Indian Folk Unplugged', source: 'saavn' },
  { id: 'ghazal', title: 'Ghazal / Sufi', color: '#696058', query: 'Ghazal Sufi Qawwali', source: 'saavn' },
  { id: 'gujarati', title: 'Gujarati', color: '#746b5c', query: 'Gujarati Superhits', source: 'saavn' },
  { id: 'punjabi', title: 'Punjabi', color: '#786655', query: 'Punjabi Top Hits', source: 'saavn' },
  { id: 'tamil', title: 'Tamil', color: '#636863', query: 'Tamil Top Hits Anirudh', source: 'saavn' },
  { id: 'telugu', title: 'Telugu', color: '#6d6266', query: 'Telugu Top Hits', source: 'saavn' },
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
    language: (s.language || 'hindi').toLowerCase(),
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
    language: 'english',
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

export async function getCollectionDetail(id, rawId) {
  if (id?.startsWith('saavn_pl:')) return getSaavnPlaylistDetail(rawId || id.split(':')[1]);
  if (id?.startsWith('saavn_al:')) return getSaavnAlbumDetail(rawId || id.split(':')[1]);
  return getAudiusPlaylistDetail(rawId || id.split(':')[1]);
}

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

// SMART TRENDING + EMOTIONAL-FEEL AUTOPLAY ENGINE!
// Combines curated mood/trending playlists + peer chartbusters + same artist hits,
// then RANKS every candidate by real playCount + release recency + language match
// so AutoPlay ALWAYS plays TRENDING, VIRAL songs of the exact same mood/vibe!
function detectEmotion(track) {
  const hay = `${track?.title || ''} ${track?.artist || ''} ${track?.album || ''} ${track?.mood || ''}`.toLowerCase();
  const lang = (track?.language || 'hindi').toLowerCase();

  if (/sad|barsaat|bairan|banjaare|banjara|dard|judai|bewafa|tanhai|roya|toot|broken|yaad|miss|alone|pain|nafrat|chhod|paaro|husn|tu hai kahan|b praak|darshan raval|anuv jain|heartbreak|alvida|bewafai|jhoot|aansu/.test(hay)) {
    return {
      key: 'heartbreak',
      playlistQueries: ['Latest Heartbreak Hits', 'Heartbreak Collection', lang === 'punjabi' ? 'Punjabi Sad' : 'India Superhits Top 50'],
      peerQueries: ['Aditya Rikhari', 'Anuv Jain', 'Darshan Raval', 'Vishal Mishra'],
    };
  }
  if (/lofi|lo-fi|chill|sleep|calm|acoustic|unplugged|rain|night|sukoon|coffee|slowed|breeze|dhoop|chaand|shaam|kafila/.test(hay)) {
    return {
      key: 'chill',
      playlistQueries: ['Hindi Lofi Chill', 'Trending Indie India', 'India Superhits Top 50'],
      peerQueries: ['Anuv Jain', 'Prateek Kuhad', 'Ritviz', 'Aditya Rikhari'],
    };
  }
  if (/ishq|pyar|pyaar|mohabbat|dil|love|romantic|sanam|tum|tere|sahiba|alfaaz|aarzu|apna bana|kesariya|heeriye|raanjhan|ve kamleya|arijit|shreya|jubin|atif|hawa|khwab/.test(hay)) {
    return {
      key: 'romantic',
      playlistQueries: [lang === 'punjabi' ? 'Punjabi Love' : 'Bollywood Romantic', 'Hindi: India Superhits Top 50', 'Trending Romantic'],
      peerQueries: ['Arijit Singh', 'Atif Aslam', 'Vishal Mishra', 'Jubin Nautiyal'],
    };
  }
  if (/party|dance|dj|club|banger|nach|beat|remix|bass|swag|hook|patiala|tauba|aaj ki raat|kala chashma|tamma/.test(hay)) {
    return {
      key: 'party',
      playlistQueries: [lang === 'punjabi' ? 'Punjabi Party' : 'Bollywood Dance Party', 'India Party Hits'],
      peerQueries: ['Karan Aujla', 'Diljit Dosanjh', 'Badshah', 'Yo Yo Honey Singh'],
    };
  }
  if (/rap|hip.?hop|trap|gang|drill|bars|freestyle|divine|seedhe|krsna|raftaar|mc stan|emiway|king|sharma/.test(hay)) {
    return {
      key: 'hiphop',
      playlistQueries: ['Desi Hip Hop', 'Hindi Rap Hits'],
      peerQueries: ['DIVINE', 'Karan Aujla', 'Raftaar', 'Badshah'],
    };
  }
  if (/bhajan|chalisa|aarti|ram|shiv|krishna|mahadev|mantra|sufi|qawwali|ghazal|devotional|hanuman|narayan/.test(hay)) {
    return {
      key: 'devotional',
      playlistQueries: ['Sufi Qawwali', 'Hindi Bhajan Hits'],
      peerQueries: ['Rahat Fateh Ali Khan', 'Jubin Nautiyal Bhajan', 'B Praak Bhakti'],
    };
  }
  if (lang === 'punjabi') {
    return {
      key: 'punjabi',
      playlistQueries: ['Punjabi Hit Songs', 'Punjabi Top 50'],
      peerQueries: ['Diljit Dosanjh', 'Karan Aujla', 'AP Dhillon', 'Shubh'],
    };
  }
  if (lang === 'tamil') {
    return {
      key: 'tamil',
      playlistQueries: ['Tamil Top Hits', 'Tamil Melody Hits'],
      peerQueries: ['Anirudh Ravichander', 'A.R. Rahman', 'Sai Abhyankkar'],
    };
  }
  if (lang === 'telugu') {
    return {
      key: 'telugu',
      playlistQueries: ['Telugu Top Hits', 'Telugu Melody Hits'],
      peerQueries: ['Devi Sri Prasad', 'Thaman S', 'Sid Sriram'],
    };
  }
  return {
    key: 'trending',
    playlistQueries: ['Hindi: India Superhits Top 50', 'Trending Today'],
    peerQueries: ['Arijit Singh', 'Aditya Rikhari', 'Anuv Jain', 'Karan Aujla'],
  };
}

function cleanSongKey(title = '') {
  return title
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
    .trim();
}

function scoreTrendingTrack(track, { seedLang, fromPlaylist, fromArtist }) {
  const plays = Number(track.playCount) || 0;
  // Real popularity score (1M plays ≈ 120, 10M plays ≈ 140, 100M plays ≈ 160)
  let score = Math.log10(plays + 10) * 20;

  // Recency boost (prefer recent trending hits 2023–2026)
  const year = track.releaseDate ? new Date(track.releaseDate).getFullYear() : 0;
  const curYear = new Date().getFullYear();
  if (year >= curYear - 1) score += 28;
  else if (year >= curYear - 3) score += 18;
  else if (year >= curYear - 6) score += 8;

  // Same language boost (keep vibe cohesive!)
  const tLang = (track.language || '').toLowerCase();
  if (seedLang && tLang === seedLang) score += 14;
  else if (tLang === 'hindi' || tLang === 'punjabi') score += 6;

  // Curated playlist hits tend to match mood better
  if (fromPlaylist) score += 14;
  // Keep 1-2 from same artist without letting them dominate
  if (fromArtist) score += 6;

  // Penalize obscure/unplayed tracks
  if (plays < 50000) score -= 40;

  return score;
}

export async function getAutoPlayTracks(seedTrack, excludeIds = new Set(), limit = 12) {
  if (!seedTrack) return [];
  const excludedIds = new Set(excludeIds);
  excludedIds.add(seedTrack.id);
  const excludedTitles = new Set([cleanSongKey(seedTrack.title)]);

  if (seedTrack.source === 'audius') {
    const tracks = await getAudiusTrendingTracks({
      genre: seedTrack.genre || '',
      limit: limit + 12,
      minDuration: 60,
      maxDuration: 600,
    }).catch(() => []);
    return tracks
      .filter((t) => !excludedIds.has(t.id))
      .sort((a, b) => (b.playCount || 0) - (a.playCount || 0))
      .slice(0, limit);
  }

  const emotion = detectEmotion(seedTrack);
  const seedLang = (seedTrack.language || 'hindi').toLowerCase();

  // 1. Same artist's top played songs
  const artistPromise = seedTrack.artistId?.startsWith('saavn:')
    ? fetchSaavn(`/artists/${encodeURIComponent(seedTrack.artistId.split(':')[1])}?songCount=12`)
        .then((r) => (r?.data?.topSongs || []).map(normalizeSaavnSong).filter(Boolean))
        .catch(() => [])
    : Promise.resolve([]);

  // 2. Curated emotional + trending playlists
  const playlistTracksPromise = Promise.all(
    emotion.playlistQueries.slice(0, 3).map((q) =>
      searchSaavnPlaylists(q, 2)
        .then(async (pls) => {
          const picked = pls[0];
          if (!picked?.rawId) return [];
          const detail = await getSaavnPlaylistDetail(picked.rawId).catch(() => null);
          return detail?.tracks || [];
        })
        .catch(() => [])
    )
  ).then((lists) => lists.flat());

  // 3. Trending peer artists matching this exact emotional nature
  const peerPromise = Promise.all(
    emotion.peerQueries.slice(0, 3).map((q) => searchSaavnSongs(q, 8).catch(() => []))
  ).then((lists) => lists.flat());

  const [artistTracks, playlistTracks, peerTracks] = await Promise.all([
    artistPromise,
    playlistTracksPromise,
    peerPromise,
  ]);

  const isCleanSong = (t) => {
    if (!t || !t.title) return false;
    if (/mashup|8d audio|ringtone|karaoke|instrumental version/i.test(t.title)) return false;
    if (/lofi flip|slowed\s*\+\s*reverb|reverb/i.test(t.title) && !/lofi|slowed/i.test(seedTrack.title)) return false;
    return true;
  };

  // Deduplicate by ID + cleaned title & keep highest-scoring version of every song!
  const bestByTitle = new Map();
  const consider = (t, meta) => {
    if (!isCleanSong(t) || excludedIds.has(t.id)) return;
    const tKey = cleanSongKey(t.title);
    if (!tKey || excludedTitles.has(tKey)) return;
    const score = scoreTrendingTrack(t, { seedLang, ...meta });
    const prev = bestByTitle.get(tKey);
    if (!prev || score > prev.score) {
      bestByTitle.set(tKey, { track: t, score });
    }
  };

  for (const t of playlistTracks) consider(t, { fromPlaylist: true, fromArtist: false });
  for (const t of peerTracks) consider(t, { fromPlaylist: false, fromArtist: false });
  for (const t of artistTracks) consider(t, { fromPlaylist: false, fromArtist: true });

  // Sort ALL candidates by real Trending Score (highest playCount + newest + mood match first!)
  const ranked = [...bestByTitle.values()].sort((a, b) => b.score - a.score);

  // Pick diverse trending songs (max 1 per artist in top 6, max 2 overall!)
  const result = [];
  const artistCounts = new Map();
  const deferred = [];

  for (const item of ranked) {
    const aKey = (item.track.artist || '').split(',')[0].trim().toLowerCase();
    const count = artistCounts.get(aKey) || 0;
    const cap = result.length < 6 ? 1 : 2;
    if (count >= cap) {
      if (count < 2) deferred.push(item);
      continue;
    }
    artistCounts.set(aKey, count + 1);
    result.push(item.track);
    if (result.length >= limit) break;
  }

  // Fill any remaining slots with deferred strong hits
  for (const item of deferred) {
    if (result.length >= limit) break;
    if (!result.some((x) => x.id === item.track.id)) result.push(item.track);
  }

  return result.slice(0, limit);
}

// Unified Search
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

// Ultra-rich Front Home Feed with diverse Albums, Playlists, Charts & Song Stacks!
export async function getHomeFeed() {
  const [
    hindiTrending,
    indiaPlaylists,
    partyPlaylists,
    featuredRegional,
    punjabiHits,
    romanticHindi,
    southHits,
    desiHipHop,
    featuredAlbums,
    newAlbums,
    globalTrending,
    indieHindiMixes,
  ] = await Promise.all([
    searchSaavnSongs('Arijit Singh Trending Hindi', 16).catch(() => []),
    searchSaavnPlaylists('India Superhits Top 50', 8).catch(() => []),
    searchSaavnPlaylists('90s Bollywood Dance Party', 8).catch(() => []),
    searchSaavnPlaylists('Punjabi Hit Songs', 8).catch(() => []),
    searchSaavnSongs('Diljit Dosanjh Punjabi Hits', 12).catch(() => []),
    searchSaavnSongs('Shreya Ghoshal Romantic', 12).catch(() => []),
    searchSaavnSongs('Anirudh AR Rahman Hits', 12).catch(() => []),
    searchSaavnSongs('DIVINE Hindi Rap', 12).catch(() => []),
    searchSaavnAlbums('Bollywood Superhits', 10).catch(() => []),
    searchSaavnAlbums('Romantic Hits Hindi', 10).catch(() => []),
    getAudiusTrendingTracks({ limit: 12 }).catch(() => []),
    searchSaavnSongs('Anuv Jain Aditya Rikhari Indie Hindi', 16).catch(() => []),
  ]);

  return {
    hindiTrending,
    indiaPlaylists,
    partyPlaylists,
    featuredRegional,
    punjabiHits,
    romanticHindi,
    southHits,
    desiHipHop,
    featuredAlbums,
    newAlbums,
    globalTrending,
    indieHindiMixes,
  };
}

export async function getCategoryContent(category) {
  const tasks = [];
  if (category.source === 'saavn' || category.source === 'both') {
    tasks.push(
      searchSaavnSongs(category.query, 24).catch(() => []),
      searchSaavnPlaylists(category.query, 8).catch(() => []),
      searchSaavnAlbums(category.query, 8).catch(() => [])
    );
  } else {
    tasks.push(Promise.resolve([]), Promise.resolve([]), Promise.resolve([]));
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

  const [saavnTracks, saavnPlaylists, saavnAlbums, audiusTracks] = await Promise.all(tasks);
  const allTracks = [...saavnTracks, ...audiusTracks];

  return {
    tracks: allTracks.slice(0, 12),
    moreTracks: allTracks.slice(12),
    playlists: saavnPlaylists,
    albums: saavnAlbums,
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
