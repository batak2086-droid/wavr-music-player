import React, { createContext, useContext, useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { loadStore, saveStore } from '../utils/storage';
import { useLibrary } from './LibraryContext';
import { searchAllMusic, getAutoPlayTracks } from '../api/musicApi';
import { getOfflineAudioUrl } from '../utils/offlineStore';
import { extractAdaptiveRgb } from '../utils/color';

const PlayerContext = createContext(null);

function shuffleArray(arr, keepFirstId = null) {
  const copy = [...arr];
  let first = null;
  if (keepFirstId) {
    const idx = copy.findIndex((t) => t.id === keepFirstId);
    if (idx !== -1) first = copy.splice(idx, 1)[0];
  }
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return first ? [first, ...copy] : copy;
}

export function PlayerProvider({ children }) {
  const { recordRecentlyPlayed, showToast } = useLibrary();
  const audioRef = useRef(null);
  const fallbackAttemptRef = useRef(0);

  const [currentTrack, setCurrentTrack] = useState(null);
  const [originalList, setOriginalList] = useState([]);
  const [queue, setQueue] = useState([]); // user-added "Next in Queue"
  const [contextTracks, setContextTracks] = useState([]); // remaining tracks from album/playlist
  const [contextIndex, setContextIndex] = useState(-1);
  const [contextName, setContextName] = useState('');

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);

  const [volume, setVolumeState] = useState(() => loadStore('volume', 0.8));
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(() => loadStore('shuffle', false));
  const [repeat, setRepeat] = useState(() => loadStore('repeat', 'off')); // off | all | one
  const [playbackRate, setPlaybackRateState] = useState(() => loadStore('playback_rate', 1));
  const [lyricsOffset, setLyricsOffsetState] = useState(() => loadStore('lyrics_offset', 0));
  const [mediaSessionEnabled, setMediaSessionEnabledState] = useState(() => loadStore('lock_screen_player', true));
  const [sleepEndTime, setSleepEndTime] = useState(null);
  const [sleepRemaining, setSleepRemaining] = useState(0);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const targetVolumeRef = useRef(0.8);
  targetVolumeRef.current = isMuted ? 0 : volume;
  const [autoPlayEnabled, setAutoPlayEnabledState] = useState(() => loadStore('autoplay_enabled', true));
  const [autoPlayQueue, setAutoPlayQueue] = useState([]);
  const [autoPlayLoading, setAutoPlayLoading] = useState(false);
  const [adaptiveRgb, setAdaptiveRgb] = useState('227, 213, 184');
  const playedIdsRef = useRef(new Set());

  // Feature #7: Live Adaptive Color Glow derived from current song's cover art
  useEffect(() => {
    let alive = true;
    const apply = (tuple) => {
      if (!alive) return;
      setAdaptiveRgb(tuple);
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--adaptive-rgb', tuple);
      rootStyle.setProperty('--adaptive-glow', `rgba(${tuple}, 0.48)`);
      rootStyle.setProperty('--adaptive-soft', `rgba(${tuple}, 0.16)`);
    };
    if (!currentTrack) {
      apply('227, 213, 184');
      return () => { alive = false; };
    }
    const src = currentTrack.artworkSmall || currentTrack.artwork || '';
    extractAdaptiveRgb(src, currentTrack.title || currentTrack.id).then(apply);
    return () => { alive = false; };
  }, [currentTrack?.id, currentTrack?.artwork, currentTrack?.artworkSmall, currentTrack?.title]);

  useEffect(() => saveStore('volume', volume), [volume]);
  useEffect(() => saveStore('shuffle', shuffle), [shuffle]);
  useEffect(() => saveStore('repeat', repeat), [repeat]);
  useEffect(() => saveStore('playback_rate', playbackRate), [playbackRate]);
  useEffect(() => saveStore('lyrics_offset', lyricsOffset), [lyricsOffset]);
  useEffect(() => saveStore('lock_screen_player', mediaSessionEnabled), [mediaSessionEnabled]);
  useEffect(() => saveStore('autoplay_enabled', autoPlayEnabled), [autoPlayEnabled]);

  // Lazily create Audio element once
  if (!audioRef.current && typeof Audio !== 'undefined') {
    const el = new Audio();
    el.preload = 'auto';
    el.volume = volume;
    el.playbackRate = playbackRate;
    audioRef.current = el;
  }

  const loadAndPlay = useCallback(async (track, autoPlay = true) => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    fallbackAttemptRef.current = 0;
    setErrorMsg('');
    setCurrentTrack(track);
    setCurrentTime(0);
    setDuration(track.duration || 0);
    setBuffered(0);
    setIsLoading(true);

    // Play directly from internal in-app offline storage if downloaded!
    let sourceUrl = track.streamUrl;
    try {
      const offlineUrl = await getOfflineAudioUrl(track.id);
      if (offlineUrl) {
        sourceUrl = offlineUrl;
        setBuffered(100);
      }
    } catch {
      // Fallback to online stream
    }

    audio.src = sourceUrl;
    audio.playbackRate = playbackRate;
    audio.volume = isMuted ? 0 : volume;
    audio.load();

    recordRecentlyPlayed(track);
    playedIdsRef.current.add(track.id);
    if (playedIdsRef.current.size > 40) {
      const first = playedIdsRef.current.values().next().value;
      playedIdsRef.current.delete(first);
    }

    if (autoPlay) {
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          setIsPlaying(true);
          setIsLoading(false);
        }).catch((err) => {
          if (err?.name === 'AbortError') return;
          setIsPlaying(false);
          setIsLoading(false);
          if (err?.name === 'NotAllowedError') {
            showToast('Synced! Tap Play once to start audio', 'info');
          }
        });
      }
    } else {
      setIsPlaying(false);
      setIsLoading(false);
    }
  }, [isMuted, playbackRate, recordRecentlyPlayed, showToast, volume]);

  const playTrack = useCallback((track, list = null, name = '') => {
    if (!track) return;
    // Clicking the currently loaded track toggles play/pause if same context
    if (currentTrack?.id === track.id && (!list || name === contextName)) {
      const audio = audioRef.current;
      if (audio) {
        if (audio.paused) {
          audio.play().catch(() => {});
          setIsPlaying(true);
        } else {
          audio.pause();
          setIsPlaying(false);
        }
      }
      return;
    }

    // Playing from Search with AutoPlay ON -> go straight to similar emotional AutoPlay songs next!
    const isSearchContext = typeof name === 'string' && name.startsWith('Search:');
    if (isSearchContext && autoPlayEnabled) {
      setOriginalList([track]);
      setContextTracks([track]);
      setContextIndex(0);
      setContextName(name);
      // Clear old AutoPlay suggestions so fresh matching ones load for this song!
      setAutoPlayQueue([]);
    } else if (Array.isArray(list) && list.length > 0) {
      setOriginalList(list);
      setContextName(name);
      if (shuffle) {
        const shuffled = shuffleArray(list, track.id);
        setContextTracks(shuffled);
        setContextIndex(0);
      } else {
        setContextTracks(list);
        const idx = list.findIndex((t) => t.id === track.id);
        setContextIndex(idx >= 0 ? idx : 0);
      }
    } else if (contextTracks.length === 0) {
      setOriginalList([track]);
      setContextTracks([track]);
      setContextIndex(0);
      setContextName(name || track.title);
    }

    loadAndPlay(track, true);
  }, [autoPlayEnabled, contextName, contextTracks.length, currentTrack?.id, loadAndPlay, shuffle]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) {
      audio.play().then(() => setIsPlaying(true)).catch(() => {
        showToast('Unable to start playback for this track', 'error');
      });
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrack, showToast]);

  const nextTrack = useCallback((fromEnded = false) => {
    const audio = audioRef.current;
    if (fromEnded && repeat === 'one' && audio && currentTrack) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
      setIsPlaying(true);
      return;
    }

    // Check explicit user queue first
    if (queue.length > 0) {
      const [next, ...rest] = queue;
      setQueue(rest);
      loadAndPlay(next, true);
      return;
    }

    if (contextTracks.length === 0 || contextIndex + 1 >= contextTracks.length) {
      // Seamlessly continue with nature-matched AutoPlay songs!
      if (autoPlayEnabled && autoPlayQueue.length > 0) {
        const [apNext, ...apRest] = autoPlayQueue;
        setAutoPlayQueue(apRest);
        loadAndPlay(apNext, true);
        return;
      }
      // If AutoPlay queue is still loading right when song ends, fetch & play immediately!
      if (autoPlayEnabled && currentTrack) {
        setIsLoading(true);
        getAutoPlayTracks(currentTrack, new Set([...playedIdsRef.current, currentTrack.id]), 12)
          .then((fresh) => {
            if (fresh.length > 0) {
              const [first, ...rest] = fresh;
              setAutoPlayQueue(rest);
              loadAndPlay(first, true);
            } else {
              setIsLoading(false);
              setIsPlaying(false);
            }
          })
          .catch(() => {
            setIsLoading(false);
            setIsPlaying(false);
          });
        return;
      }
      if (contextTracks.length === 0) {
        setIsPlaying(false);
        return;
      }
    }

    let nextIdx = contextIndex + 1;
    if (nextIdx >= contextTracks.length) {
      if (repeat === 'all' || !fromEnded) {
        nextIdx = 0;
      } else {
        setIsPlaying(false);
        setCurrentTime(0);
        if (audio) audio.currentTime = 0;
        return;
      }
    }
    setContextIndex(nextIdx);
    loadAndPlay(contextTracks[nextIdx], true);
  }, [autoPlayEnabled, autoPlayQueue, contextIndex, contextTracks, currentTrack, loadAndPlay, queue, repeat]);

  const prevTrack = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (contextTracks.length === 0) return;
    const prevIdx = contextIndex > 0 ? contextIndex - 1 : contextTracks.length - 1;
    setContextIndex(prevIdx);
    loadAndPlay(contextTracks[prevIdx], true);
  }, [contextIndex, contextTracks, loadAndPlay]);

  const seek = useCallback((timeSec) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(timeSec)) return;
    const clamped = Math.max(0, Math.min(timeSec, duration || audio.duration || 0));
    try {
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    } catch {
      // Ignore if metadata not loaded
    }
  }, [duration]);

  // Feature #4: Remote sync helper for Live Listening Room ("Jam Together")
  const syncPlaybackFromRemote = useCallback(async ({ track, isPlaying: shouldPlay, position = 0 }) => {
    const audio = audioRef.current;
    if (!audio || !track?.id) return;

    const sameTrack = currentTrack?.id === track.id;
    const targetTime = Math.max(0, Number(position) || 0);

    if (!sameTrack) {
      setOriginalList((prev) => (prev.length ? prev : [track]));
      setContextTracks((prev) => (prev.length ? prev : [track]));
      setContextIndex(0);
      setContextName('Jam Together');
      await loadAndPlay(track, Boolean(shouldPlay));

      const applySeekWhenReady = () => {
        try {
          if (targetTime > 0.5) {
            const maxPos = audio.duration > 0 ? Math.max(0, audio.duration - 0.5) : targetTime;
            audio.currentTime = Math.min(targetTime, maxPos);
            setCurrentTime(audio.currentTime);
          }
        } catch {
          // Ignore
        }
      };

      if (audio.readyState >= 1) applySeekWhenReady();
      else {
        audio.addEventListener('loadedmetadata', applySeekWhenReady, { once: true });
        audio.addEventListener('canplay', applySeekWhenReady, { once: true });
      }
      return;
    }

    const drift = Math.abs((audio.currentTime || 0) - targetTime);
    if (drift > 1.8 && Number.isFinite(targetTime)) {
      try {
        audio.currentTime = audio.duration > 0 ? Math.min(targetTime, Math.max(0, audio.duration - 0.5)) : targetTime;
        setCurrentTime(audio.currentTime);
      } catch {
        // Ignore
      }
    }

    if (shouldPlay && audio.paused) {
      audio.play().then(() => setIsPlaying(true)).catch((err) => {
        if (err?.name === 'NotAllowedError') {
          showToast('Synced! Tap Play once to start audio', 'info');
        }
      });
    } else if (!shouldPlay && !audio.paused) {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrack?.id, loadAndPlay, showToast]);

  const setVolume = useCallback((val) => {
    const v = Math.max(0, Math.min(1, Number(val)));
    setVolumeState(v);
    if (v > 0) setIsMuted(false);
    if (audioRef.current) audioRef.current.volume = v;
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) audioRef.current.volume = next ? 0 : volume;
      return next;
    });
  }, [volume]);

  const setPlaybackRate = useCallback((rate) => {
    setPlaybackRateState(rate);
    if (audioRef.current) audioRef.current.playbackRate = rate;
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const next = !prev;
      if (originalList.length > 0 && currentTrack) {
        if (next) {
          const shuffled = shuffleArray(originalList, currentTrack.id);
          setContextTracks(shuffled);
          setContextIndex(0);
        } else {
          setContextTracks(originalList);
          const idx = originalList.findIndex((t) => t.id === currentTrack.id);
          setContextIndex(idx >= 0 ? idx : 0);
        }
      }
      return next;
    });
  }, [currentTrack, originalList]);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const addToQueue = useCallback((track) => {
    if (!track) return;
    setQueue((prev) => [...prev, track]);
    showToast('Added to queue', 'success');
  }, [showToast]);

  const playNext = useCallback((track) => {
    if (!track) return;
    setQueue((prev) => [track, ...prev]);
    showToast('Will play next', 'success');
  }, [showToast]);

  const removeFromQueue = useCallback((index) => {
    setQueue((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const moveQueueItem = useCallback((index, direction) => {
    setQueue((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
    showToast('Queue cleared');
  }, [showToast]);

  const setAutoPlayEnabled = useCallback((enabled) => {
    const next = Boolean(enabled);
    setAutoPlayEnabledState(next);
    showToast(next ? 'AutoPlay enabled — similar songs queued' : 'AutoPlay paused', next ? 'success' : 'info');
  }, [showToast]);

  const toggleAutoPlay = useCallback(() => {
    setAutoPlayEnabledState((prev) => {
      const next = !prev;
      showToast(next ? '∞ AutoPlay ON — similar vibe songs next' : 'AutoPlay OFF', next ? 'success' : 'info');
      return next;
    });
  }, [showToast]);

  const playAutoPlayTrack = useCallback((index) => {
    setAutoPlayQueue((prev) => {
      const chosen = prev[index];
      if (!chosen) return prev;
      const rest = prev.filter((_, i) => i !== index);
      setTimeout(() => loadAndPlay(chosen, true), 0);
      return rest;
    });
  }, [loadAndPlay]);

  const removeAutoPlayItem = useCallback((index) => {
    setAutoPlayQueue((prev) => prev.filter((_, i) => i !== index));
  }, []);

  // Automatically fetch fresh similar-nature AutoPlay tracks whenever track changes or runs low!
  useEffect(() => {
    if (!autoPlayEnabled || !currentTrack) return;
    if (autoPlayQueue.length >= 6 && playedIdsRef.current.has(currentTrack.id)) {
      // Still remove currentTrack if it's inside autoPlayQueue
      setAutoPlayQueue((prev) => prev.filter((t) => t.id !== currentTrack.id));
      return;
    }
    let alive = true;
    setAutoPlayLoading(true);
    const exclude = new Set([
      ...playedIdsRef.current,
      currentTrack.id,
      ...queue.map((t) => t.id),
      ...autoPlayQueue.map((t) => t.id),
    ]);
    getAutoPlayTracks(currentTrack, exclude, 12)
      .then((similar) => {
        if (!alive) return;
        setAutoPlayQueue((prev) => {
          const seen = new Set(prev.map((t) => t.id));
          const fresh = similar.filter((t) => t.id !== currentTrack.id && !seen.has(t.id));
          return [...prev.filter((t) => t.id !== currentTrack.id), ...fresh].slice(0, 14);
        });
        setAutoPlayLoading(false);
      })
      .catch(() => {
        if (alive) setAutoPlayLoading(false);
      });
    return () => { alive = false; };
  }, [autoPlayEnabled, currentTrack?.id]);

  const setLyricsOffset = useCallback((val) => {
    setLyricsOffsetState(Math.max(-5, Math.min(5, Number(val) || 0)));
  }, []);

  const setMediaSessionEnabled = useCallback((enabled) => {
    setMediaSessionEnabledState(Boolean(enabled));
  }, []);

  const setSleepTimer = useCallback((minutes) => {
    if (!minutes || minutes <= 0) {
      setSleepEndTime(null);
      setSleepRemaining(0);
      setIsFadingOut(false);
      if (audioRef.current) {
        audioRef.current.volume = targetVolumeRef.current;
      }
      showToast('Sleep timer turned off');
      return;
    }
    const end = Date.now() + minutes * 60000;
    setSleepEndTime(end);
    setSleepRemaining(minutes * 60);
    setIsFadingOut(false);
    if (audioRef.current) {
      audioRef.current.volume = targetVolumeRef.current;
    }
    showToast(`Sleep timer set for ${minutes} min (with 15s fade-out)`, 'success');
  }, [showToast]);

  // Smooth 15-second gradual volume fade-out when Sleep Timer ends!
  useEffect(() => {
    if (!sleepEndTime) return;
    const FADE_SEC = 15;
    const id = setInterval(() => {
      const remMs = Math.max(0, sleepEndTime - Date.now());
      const remSec = remMs / 1000;
      setSleepRemaining(Math.ceil(remSec));

      const audio = audioRef.current;
      if (remSec <= FADE_SEC && remSec > 0) {
        setIsFadingOut(true);
        if (audio && !audio.paused) {
          const factor = Math.max(0, Math.min(1, remSec / FADE_SEC));
          // Smooth quadratic curve sounds more natural to human ears than linear!
          audio.volume = targetVolumeRef.current * factor * factor;
        }
      } else {
        setIsFadingOut(false);
      }

      if (remMs <= 0) {
        clearInterval(id);
        setSleepEndTime(null);
        setIsFadingOut(false);
        if (audio) {
          audio.pause();
          // Restore normal volume so next playback isn't stuck muted!
          audio.volume = targetVolumeRef.current;
          setIsPlaying(false);
        }
        showToast('Sleep timer faded out — sweet dreams');
      }
    }, 250);
    return () => clearInterval(id);
  }, [sleepEndTime, showToast]);

  const startRadio = useCallback(async (track) => {
    if (!track) return;
    const seed = `${(track.artist || '').split(',')[0].trim()} ${track.genre || ''}`.trim();
    showToast(`Starting radio for ${track.title}…`);
    try {
      const res = await searchAllMusic(seed || track.title, { limit: 16 });
      const similar = (res.tracks || []).filter((t) => t.id !== track.id).slice(0, 12);
      if (similar.length === 0) {
        showToast('No similar songs found', 'error');
        return;
      }
      setQueue(similar);
      if (currentTrack?.id !== track.id) {
        loadAndPlay(track, true);
      }
      setContextName(`${track.title} Radio`);
      showToast(`Added ${similar.length} radio songs to queue`, 'success');
    } catch {
      showToast('Could not start radio right now', 'error');
    }
  }, [currentTrack?.id, loadAndPlay, showToast]);

  // Attach audio element listeners
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onDurationChange = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onProgress = () => {
      try {
        if (audio.buffered.length > 0 && audio.duration > 0) {
          const end = audio.buffered.end(audio.buffered.length - 1);
          setBuffered(Math.min(100, (end / audio.duration) * 100));
        }
      } catch {
        // Ignore
      }
    };
    const onPlay = () => {
      setIsPlaying(true);
      setIsLoading(false);
    };
    const onPause = () => setIsPlaying(false);
    const onWaiting = () => setIsLoading(true);
    const onCanPlay = () => setIsLoading(false);
    const onEnded = () => nextTrack(true);
    const onError = () => {
      // Try fallback mirror stream URL if available (Audius resilience)
      const fallbacks = currentTrack?.fallbackStreamUrls || [];
      if (fallbackAttemptRef.current < fallbacks.length) {
        const nextUrl = fallbacks[fallbackAttemptRef.current];
        fallbackAttemptRef.current += 1;
        audio.src = nextUrl;
        audio.load();
        audio.play().catch(() => {});
        return;
      }
      setIsLoading(false);
      setIsPlaying(false);
      setErrorMsg('Stream unavailable — skipping or try another track');
      showToast('Track stream unavailable', 'error');
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('progress', onProgress);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('progress', onProgress);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [currentTrack, nextTrack, showToast]);

  // OS MediaSession integration (Chrome web + Lock Screen) AND Native Android Notification Bridge!
  useEffect(() => {
    if (!mediaSessionEnabled || !currentTrack) {
      try {
        window.WavrNative?.clearMediaNotification?.();
      } catch {
        // Ignore
      }
      return;
    }

    // 1. Web MediaSession API (works in Android Chrome / desktop browsers)
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: currentTrack.title,
          artist: currentTrack.artist,
          album: currentTrack.album || 'wavr',
          artwork: currentTrack.artwork
            ? [
                { src: currentTrack.artworkSmall || currentTrack.artwork, sizes: '150x150', type: 'image/jpeg' },
                { src: currentTrack.artwork, sizes: '512x512', type: 'image/jpeg' },
              ]
            : [],
        });
        navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
        navigator.mediaSession.setActionHandler('play', () => {
          const a = audioRef.current;
          if (a && a.paused) { a.play().catch(() => {}); setIsPlaying(true); }
        });
        navigator.mediaSession.setActionHandler('pause', () => {
          const a = audioRef.current;
          if (a && !a.paused) { a.pause(); setIsPlaying(false); }
        });
        navigator.mediaSession.setActionHandler('previoustrack', () => prevTrack());
        navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack(false));
        navigator.mediaSession.setActionHandler('seekto', (e) => {
          if (typeof e.seekTime === 'number') seek(e.seekTime);
        });
        navigator.mediaSession.setActionHandler('seekbackward', () => seek(Math.max(0, (audioRef.current?.currentTime || 0) - 10)));
        navigator.mediaSession.setActionHandler('seekforward', () => seek((audioRef.current?.currentTime || 0) + 10));
      } catch {
        // Ignore unsupported handlers
      }
    }

    // 2. Native Android Foreground Notification & MediaSession Bridge (wavr-v2.3.apk)
    try {
      if (window.WavrNative?.updateMediaState) {
        window.WavrNative.updateMediaState(
          String(currentTrack.title || 'wavr'),
          String(currentTrack.artist || ''),
          String(currentTrack.album || 'wavr'),
          String(currentTrack.artwork || ''),
          Boolean(isPlaying),
          Number(duration) || 0,
          Number(audioRef.current?.currentTime || currentTime) || 0
        );
      }
    } catch {
      // Ignore
    }
  }, [currentTrack, isPlaying, duration, mediaSessionEnabled, nextTrack, prevTrack, seek]);

  // Keep MediaSession seekbar position in sync
  useEffect(() => {
    if (!mediaSessionEnabled || !currentTrack || !('mediaSession' in navigator)) return;
    if (typeof navigator.mediaSession.setPositionState !== 'function') return;
    if (!Number.isFinite(duration) || duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: playbackRate || 1,
        position: Math.min(Math.max(0, currentTime), duration),
      });
    } catch {
      // Ignore invalid position state
    }
  }, [currentTime, duration, playbackRate, mediaSessionEnabled, currentTrack]);

  // Handle commands triggered from Android Notification Bar / Lock Screen / Headset!
  useEffect(() => {
    window.onWavrNativeAction = (action) => {
      const a = audioRef.current;
      switch (action) {
        case 'play':
          if (a && a.paused) { a.play().catch(() => {}); setIsPlaying(true); }
          break;
        case 'pause':
          if (a && !a.paused) { a.pause(); setIsPlaying(false); }
          break;
        case 'toggle':
          togglePlay();
          break;
        case 'next':
          nextTrack(false);
          break;
        case 'prev':
          prevTrack();
          break;
        case 'stop':
          if (a) { a.pause(); setIsPlaying(false); }
          try { window.WavrNative?.clearMediaNotification?.(); } catch {}
          break;
        default:
          break;
      }
    };
    return () => {
      delete window.onWavrNativeAction;
    };
  }, [togglePlay, nextTrack, prevTrack]);

  const upNextFromContext = useMemo(() => {
    if (contextTracks.length === 0 || contextIndex < 0) return [];
    return contextTracks.slice(contextIndex + 1, contextIndex + 25);
  }, [contextIndex, contextTracks]);

  const value = useMemo(
    () => ({
      currentTrack,
      isPlaying,
      isLoading,
      errorMsg,
      currentTime,
      duration,
      buffered,
      volume: isMuted ? 0 : volume,
      rawVolume: volume,
      isMuted,
      shuffle,
      repeat,
      playbackRate,
      queue,
      upNextFromContext,
      contextName,
      playTrack,
      togglePlay,
      nextTrack,
      prevTrack,
      seek,
      setVolume,
      toggleMute,
      setPlaybackRate,
      toggleShuffle,
      cycleRepeat,
      addToQueue,
      playNext,
      removeFromQueue,
      moveQueueItem,
      clearQueue,
      lyricsOffset,
      setLyricsOffset,
      mediaSessionEnabled,
      setMediaSessionEnabled,
      sleepRemaining,
      isFadingOut,
      setSleepTimer,
      startRadio,
      autoPlayEnabled,
      setAutoPlayEnabled,
      toggleAutoPlay,
      autoPlayQueue,
      autoPlayLoading,
      playAutoPlayTrack,
      removeAutoPlayItem,
      adaptiveRgb,
      syncPlaybackFromRemote,
    }),
    [
      currentTrack, isPlaying, isLoading, errorMsg, currentTime, duration, buffered,
      isMuted, volume, shuffle, repeat, playbackRate, queue, upNextFromContext, contextName,
      playTrack, togglePlay, nextTrack, prevTrack, seek, setVolume, toggleMute,
      setPlaybackRate, toggleShuffle, cycleRepeat, addToQueue, playNext, removeFromQueue,
      moveQueueItem, clearQueue, lyricsOffset, setLyricsOffset, mediaSessionEnabled,
      setMediaSessionEnabled, sleepRemaining, isFadingOut, setSleepTimer, startRadio,
      autoPlayEnabled, setAutoPlayEnabled, toggleAutoPlay, autoPlayQueue, autoPlayLoading,
      playAutoPlayTrack, removeAutoPlayItem, adaptiveRgb, syncPlaybackFromRemote,
    ]
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}
