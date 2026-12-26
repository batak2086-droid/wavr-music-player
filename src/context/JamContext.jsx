import React, { createContext, useContext, useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { usePlayer } from './PlayerContext';
import { useLibrary } from './LibraryContext';
import { useAuth } from './AuthContext';
import { triggerHaptic } from '../utils/platform';

const JamContext = createContext(null);

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeRoomCode() {
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return out;
}

function normalizeCode(raw = '') {
  return String(raw).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function topicFor(code) {
  return `wavr-jam-v1-${code.toLowerCase()}`;
}

function packTrack(t) {
  if (!t?.id) return null;
  return {
    id: t.id,
    title: t.title || 'Untitled',
    artist: t.artist || 'Unknown',
    album: t.album || '',
    duration: Number(t.duration) || 0,
    artwork: t.artwork || t.artworkSmall || '',
    artworkSmall: t.artworkSmall || t.artwork || '',
    streamUrl: t.streamUrl || '',
    source: t.source || 'saavn',
    genre: t.genre || '',
  };
}

export function JamProvider({ children }) {
  const { currentTrack, isPlaying, currentTime, syncPlaybackFromRemote } = usePlayer();
  const { showToast } = useLibrary();
  const { user } = useAuth();

  const [roomCode, setRoomCode] = useState('');
  const [status, setStatus] = useState('idle'); // idle | connecting | live | error
  const [members, setMembers] = useState({}); // peerId -> { name, lastSeen }
  const [reactions, setReactions] = useState([]); // [{ id, emoji, name, x }]
  const [jamModalOpen, setJamModalOpen] = useState(false);

  const peerIdRef = useRef(`p_${Math.random().toString(36).slice(2, 9)}`);
  const esRef = useRef(null);
  const seenEventsRef = useRef(new Set());
  const suppressBroadcastUntilRef = useRef(0);
  const lastStateKeyRef = useRef('');
  const lastTimeRef = useRef(0);
  const latestRef = useRef({});
  const myName = (user?.displayName || user?.email?.split('@')[0] || 'Listener').slice(0, 18);

  latestRef.current = {
    currentTrack,
    isPlaying,
    currentTime,
    roomCode,
    status,
    myName,
    syncPlaybackFromRemote,
  };

  const publish = useCallback(async (code, payload) => {
    if (!code) return;
    const msg = {
      ...payload,
      eventId: `${peerIdRef.current}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: peerIdRef.current,
      senderName: latestRef.current.myName,
      updatedAt: Date.now(),
    };
    seenEventsRef.current.add(msg.eventId);
    if (seenEventsRef.current.size > 160) {
      const first = seenEventsRef.current.values().next().value;
      seenEventsRef.current.delete(first);
    }
    try {
      await fetch(`https://ntfy.sh/${topicFor(code)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify(msg),
      });
    } catch {
      // Offline / transient network error
    }
  }, []);

  const spawnReaction = useCallback((emoji, name = '') => {
    const id = `r_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const x = 18 + Math.random() * 64;
    setReactions((prev) => [...prev.slice(-14), { id, emoji, name, x }]);
    window.setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2600);
  }, []);

  const handleIncoming = useCallback((rawLine) => {
    try {
      const outer = JSON.parse(rawLine);
      if (!outer || outer.event !== 'message' || !outer.message) return;
      const msg = JSON.parse(outer.message);
      if (!msg || !msg.eventId || seenEventsRef.current.has(msg.eventId)) return;
      seenEventsRef.current.add(msg.eventId);

      // Update member presence
      if (msg.senderId && msg.senderId !== peerIdRef.current) {
        if (msg.type === 'leave') {
          setMembers((prev) => {
            const copy = { ...prev };
            delete copy[msg.senderId];
            return copy;
          });
          return;
        }
        setMembers((prev) => ({
          ...prev,
          [msg.senderId]: { name: msg.senderName || 'Friend', lastSeen: Date.now() },
        }));
      }

      if (msg.senderId === peerIdRef.current) return;

      if (msg.type === 'react' && msg.emoji) {
        spawnReaction(msg.emoji, msg.senderName || '');
        return;
      }

      if (msg.type === 'join') {
        showToast(`${msg.senderName || 'A friend'} joined the Jam`, 'success');
        // Share our current playing state so newcomer snaps straight in sync!
        const st = latestRef.current;
        if (st.roomCode && st.currentTrack) {
          publish(st.roomCode, {
            type: 'state',
            track: packTrack(st.currentTrack),
            isPlaying: st.isPlaying,
            position: st.currentTime || 0,
          });
        }
        return;
      }

      if (msg.type === 'sync_req') {
        const st = latestRef.current;
        if (st.roomCode && st.currentTrack) {
          publish(st.roomCode, {
            type: 'state',
            track: packTrack(st.currentTrack),
            isPlaying: st.isPlaying,
            position: st.currentTime || 0,
          });
        }
        return;
      }

      if (msg.type === 'state' && msg.track?.id && msg.track?.streamUrl) {
        // Ignore stale replay events older than 10 minutes
        const ageSec = (Date.now() - (msg.updatedAt || Date.now())) / 1000;
        if (ageSec > 600) return;
        const livePos = (Number(msg.position) || 0) + (msg.isPlaying ? Math.max(0, ageSec) : 0);
        suppressBroadcastUntilRef.current = Date.now() + 2600;
        lastStateKeyRef.current = `${msg.track.id}:${msg.isPlaying ? 1 : 0}`;
        lastTimeRef.current = livePos;
        latestRef.current.syncPlaybackFromRemote?.({
          track: msg.track,
          isPlaying: Boolean(msg.isPlaying),
          position: livePos,
        });
      }
    } catch {
      // Ignore malformed events
    }
  }, [publish, showToast, spawnReaction]);

  const closeStream = useCallback(() => {
    if (esRef.current) {
      try {
        esRef.current.close();
      } catch {
        // Ignore
      }
      esRef.current = null;
    }
  }, []);

  const connectToRoom = useCallback((code, asHost = false) => {
    const clean = normalizeCode(code);
    if (clean.length !== 6) {
      showToast('Enter a valid 6-letter Jam code', 'error');
      return false;
    }
    closeStream();
    seenEventsRef.current.clear();
    setRoomCode(clean);
    setStatus('connecting');
    setMembers({ [peerIdRef.current]: { name: latestRef.current.myName, lastSeen: Date.now() } });

    const url = `https://ntfy.sh/${topicFor(clean)}/sse?since=10m`;
    try {
      const es = new EventSource(url);
      esRef.current = es;

      es.onopen = () => {
        setStatus('live');
        if (asHost) {
          const st = latestRef.current;
          if (st.currentTrack) {
            publish(clean, {
              type: 'state',
              track: packTrack(st.currentTrack),
              isPlaying: st.isPlaying,
              position: st.currentTime || 0,
            });
            lastStateKeyRef.current = `${st.currentTrack.id}:${st.isPlaying ? 1 : 0}`;
          }
          showToast(`Jam room ${clean} is live!`, 'success');
        } else {
          publish(clean, { type: 'join' });
          publish(clean, { type: 'sync_req' });
          showToast(`Joined Jam ${clean}`, 'success');
        }
      };

      es.onmessage = (ev) => {
        if (ev?.data) handleIncoming(ev.data);
      };

      es.onerror = () => {
        setStatus('connecting');
      };
      return true;
    } catch {
      setStatus('error');
      showToast('Could not connect to Jam room', 'error');
      return false;
    }
  }, [closeStream, handleIncoming, publish, showToast]);

  const createRoom = useCallback(() => {
    triggerHaptic();
    const code = makeRoomCode();
    connectToRoom(code, true);
    return code;
  }, [connectToRoom]);

  const joinRoom = useCallback((code) => {
    triggerHaptic();
    return connectToRoom(code, false);
  }, [connectToRoom]);

  const leaveRoom = useCallback(() => {
    if (roomCode) publish(roomCode, { type: 'leave' });
    closeStream();
    setRoomCode('');
    setStatus('idle');
    setMembers({});
    lastStateKeyRef.current = '';
    showToast('Left Jam room', 'info');
  }, [closeStream, publish, roomCode, showToast]);

  const sendReaction = useCallback((emoji) => {
    if (!roomCode) return;
    triggerHaptic();
    spawnReaction(emoji, myName);
    publish(roomCode, { type: 'react', emoji });
  }, [myName, publish, roomCode, spawnReaction]);

  const requestSync = useCallback(() => {
    if (!roomCode) return;
    triggerHaptic();
    publish(roomCode, { type: 'sync_req' });
    showToast('Syncing with Jam…', 'info');
  }, [publish, roomCode, showToast]);

  // Auto-broadcast track change / play-pause / manual seek when in a live Jam
  useEffect(() => {
    if (!roomCode || status !== 'live' || !currentTrack) return;
    if (Date.now() < suppressBroadcastUntilRef.current) return;

    const stateKey = `${currentTrack.id}:${isPlaying ? 1 : 0}`;
    const timeJump = Math.abs((currentTime || 0) - (lastTimeRef.current || 0));

    if (stateKey !== lastStateKeyRef.current || timeJump > 3.2) {
      lastStateKeyRef.current = stateKey;
      lastTimeRef.current = currentTime || 0;
      publish(roomCode, {
        type: 'state',
        track: packTrack(currentTrack),
        isPlaying,
        position: currentTime || 0,
      });
    } else {
      lastTimeRef.current = currentTime || 0;
    }
  }, [roomCode, status, currentTrack, isPlaying, currentTime, publish]);

  // Auto-join from share link ?jam=XXXXXX
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = normalizeCode(params.get('jam') || '');
      if (code.length === 6) {
        setJamModalOpen(true);
        connectToRoom(code, false);
        params.delete('jam');
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // Ignore
    }
  }, [connectToRoom]);

  useEffect(() => () => closeStream(), [closeStream]);

  const memberList = useMemo(() => {
    const cutoff = Date.now() - 15 * 60 * 1000;
    return Object.entries(members)
      .filter(([, m]) => (m?.lastSeen || 0) > cutoff)
      .map(([id, m]) => ({ id, name: m.name || 'Listener', isMe: id === peerIdRef.current }));
  }, [members]);

  const openJamModal = useCallback(() => {
    triggerHaptic();
    setJamModalOpen(true);
  }, []);

  const closeJamModal = useCallback(() => setJamModalOpen(false), []);

  const value = useMemo(() => ({
    roomCode,
    isInJam: Boolean(roomCode),
    status,
    memberList,
    memberCount: memberList.length,
    reactions,
    jamModalOpen,
    openJamModal,
    closeJamModal,
    createRoom,
    joinRoom,
    leaveRoom,
    sendReaction,
    requestSync,
    shareUrl: roomCode ? `${window.location.origin}/?jam=${roomCode}` : '',
  }), [
    roomCode, status, memberList, reactions, jamModalOpen,
    openJamModal, closeJamModal, createRoom, joinRoom, leaveRoom,
    sendReaction, requestSync,
  ]);

  return <JamContext.Provider value={value}>{children}</JamContext.Provider>;
}

export function useJam() {
  const ctx = useContext(JamContext);
  if (!ctx) throw new Error('useJam must be used inside JamProvider');
  return ctx;
}
