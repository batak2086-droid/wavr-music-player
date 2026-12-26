import React, { createContext, useContext, useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { usePlayer } from './PlayerContext';
import { useLibrary } from './LibraryContext';
import { useAuth } from './AuthContext';
import { triggerHaptic } from '../utils/platform';
import { createMqttClient } from '../utils/mqttWs';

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

function baseTopic(code) {
  return `wavr/jam/v3/${code.toLowerCase()}`;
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
  const [transport, setTransport] = useState('idle'); // idle | ws | error
  const [lastSyncError, setLastSyncError] = useState('');
  const [lastEventTime, setLastEventTime] = useState(0);
  const [members, setMembers] = useState({}); // peerId -> { name, lastSeen }
  const [reactions, setReactions] = useState([]); // [{ id, emoji, name, x }]
  const [jamModalOpen, setJamModalOpen] = useState(false);

  const peerIdRef = useRef(`wavr_${Math.random().toString(36).slice(2, 10)}`);
  const clientRef = useRef(null);
  const activeCodeRef = useRef('');
  const asHostRef = useRef(false);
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

  const rememberEvent = useCallback((id) => {
    if (!id) return false;
    if (seenEventsRef.current.has(id)) return false;
    seenEventsRef.current.add(id);
    if (seenEventsRef.current.size > 240) {
      const first = seenEventsRef.current.values().next().value;
      seenEventsRef.current.delete(first);
    }
    return true;
  }, []);

  const sendPacket = useCallback((code, channel, payload, retain = false) => {
    const client = clientRef.current;
    if (!client || !client.isConnected() || !code) return false;
    const msg = {
      ...payload,
      eventId: `${peerIdRef.current}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: peerIdRef.current,
      senderName: latestRef.current.myName,
      updatedAt: Date.now(),
    };
    rememberEvent(msg.eventId);
    return client.publish(`${baseTopic(code)}/${channel}`, JSON.stringify(msg), retain);
  }, [rememberEvent]);

  const spawnReaction = useCallback((emoji, name = '') => {
    const id = `r_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const x = 18 + Math.random() * 64;
    setReactions((prev) => [...prev.slice(-14), { id, emoji, name, x }]);
    window.setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2600);
  }, []);

  const publishCurrentState = useCallback((code) => {
    const st = latestRef.current;
    if (!code || !st.currentTrack) return false;
    const ok = sendPacket(
      code,
      'state',
      {
        type: 'state',
        track: packTrack(st.currentTrack),
        isPlaying: st.isPlaying,
        position: st.currentTime || 0,
      },
      true // Retained so newcomers get the exact current song instantly!
    );
    if (ok) {
      lastStateKeyRef.current = `${st.currentTrack.id}:${st.isPlaying ? 1 : 0}`;
      lastTimeRef.current = st.currentTime || 0;
    }
    return ok;
  }, [sendPacket]);

  const handleMessage = useCallback((topic, rawMessage, retained) => {
    if (!rawMessage) return;
    let msg;
    try {
      msg = JSON.parse(rawMessage);
    } catch {
      return;
    }
    if (!msg || !msg.eventId || !rememberEvent(msg.eventId)) return;

    // Presence tracking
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
      setLastEventTime(Date.now());
    }

    if (msg.senderId === peerIdRef.current) return;

    const code = activeCodeRef.current;

    if (msg.type === 'react' && msg.emoji && !retained) {
      spawnReaction(msg.emoji, msg.senderName || '');
      return;
    }

    if (msg.type === 'join' || msg.type === 'sync_req') {
      if (msg.type === 'join') {
        showToast(`${msg.senderName || 'A friend'} joined the Jam`, 'success');
      }
      if (code && latestRef.current.currentTrack) {
        publishCurrentState(code);
      }
      return;
    }

    if (msg.type === 'state' && msg.track?.id) {
      // Ignore very old retained state (>30 min)
      const ageSec = Math.max(0, (Date.now() - (msg.updatedAt || Date.now())) / 1000);
      if (ageSec > 1800) return;
      const livePos = (Number(msg.position) || 0) + (msg.isPlaying ? Math.min(ageSec, 600) : 0);
      suppressBroadcastUntilRef.current = Date.now() + 2600;
      lastStateKeyRef.current = `${msg.track.id}:${msg.isPlaying ? 1 : 0}`;
      lastTimeRef.current = livePos;
      latestRef.current.syncPlaybackFromRemote?.({
        track: msg.track,
        isPlaying: Boolean(msg.isPlaying),
        position: livePos,
      });
    }
  }, [publishCurrentState, rememberEvent, showToast, spawnReaction]);

  const cleanup = useCallback(() => {
    if (clientRef.current) {
      clientRef.current.close();
      clientRef.current = null;
    }
  }, []);

  const connectToRoom = useCallback((code, asHost = false) => {
    const clean = normalizeCode(code);
    if (clean.length !== 6) {
      showToast('Enter a valid 6-letter Jam code', 'error');
      return false;
    }

    cleanup();
    seenEventsRef.current.clear();
    activeCodeRef.current = clean;
    asHostRef.current = asHost;
    setRoomCode(clean);
    setStatus('connecting');
    setTransport('idle');
    setLastSyncError('');
    setMembers({ [peerIdRef.current]: { name: latestRef.current.myName, lastSeen: Date.now() } });

    const rootTopic = baseTopic(clean);
    const client = createMqttClient({
      clientId: `${peerIdRef.current}_${Date.now().toString(36)}`,
      onStatusChange: (nextStatus) => {
        if (activeCodeRef.current !== clean) return;
        setStatus(nextStatus);
        setTransport(nextStatus === 'live' ? 'ws' : 'idle');
        if (nextStatus === 'live') setLastSyncError('');
      },
      onConnect: () => {
        if (activeCodeRef.current !== clean) return;
        if (asHostRef.current) {
          publishCurrentState(clean);
          showToast(`Jam room ${clean} is live!`, 'success');
        } else {
          sendPacket(clean, 'events', { type: 'join' }, false);
          sendPacket(clean, 'events', { type: 'sync_req' }, false);
          showToast(`Joined Jam ${clean}`, 'success');
        }
        // Only show host toast once on initial connect
        asHostRef.current = false;
      },
      onMessage: handleMessage,
    });

    client.subscribe(`${rootTopic}/state`);
    client.subscribe(`${rootTopic}/events`);
    clientRef.current = client;
    return true;
  }, [cleanup, handleMessage, publishCurrentState, sendPacket, showToast]);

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
    const oldCode = activeCodeRef.current || roomCode;
    if (oldCode) sendPacket(oldCode, 'events', { type: 'leave' }, false);
    activeCodeRef.current = '';
    cleanup();
    setRoomCode('');
    setStatus('idle');
    setTransport('idle');
    setLastSyncError('');
    setMembers({});
    lastStateKeyRef.current = '';
    showToast('Left Jam room', 'info');
  }, [cleanup, roomCode, sendPacket, showToast]);

  const sendReaction = useCallback((emoji) => {
    const code = activeCodeRef.current || roomCode;
    if (!code) return;
    triggerHaptic();
    spawnReaction(emoji, myName);
    sendPacket(code, 'events', { type: 'react', emoji }, false);
  }, [myName, roomCode, sendPacket, spawnReaction]);

  const requestSync = useCallback(() => {
    const code = activeCodeRef.current || roomCode;
    if (!code) return;
    triggerHaptic();
    const ok = sendPacket(code, 'events', { type: 'sync_req' }, false);
    if (!ok) {
      setLastSyncError('Reconnecting…');
      showToast('Reconnecting to Jam…', 'info');
    } else {
      showToast('Syncing with Jam…', 'info');
    }
  }, [roomCode, sendPacket, showToast]);

  // Auto-broadcast track change / play-pause / seek in real time (<100ms!)
  useEffect(() => {
    const code = activeCodeRef.current || roomCode;
    if (!code || status !== 'live' || !currentTrack) return;
    if (Date.now() < suppressBroadcastUntilRef.current) return;

    const stateKey = `${currentTrack.id}:${isPlaying ? 1 : 0}`;
    const timeJump = Math.abs((currentTime || 0) - (lastTimeRef.current || 0));

    if (stateKey !== lastStateKeyRef.current || timeJump > 3.2) {
      publishCurrentState(code);
    } else {
      lastTimeRef.current = currentTime || 0;
    }
  }, [roomCode, status, currentTrack, isPlaying, currentTime, publishCurrentState]);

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

  useEffect(() => () => {
    activeCodeRef.current = '';
    cleanup();
  }, [cleanup]);

  const memberList = useMemo(() => {
    const cutoff = Date.now() - 20 * 60 * 1000;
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
    transport,
    lastSyncError,
    lastEventTime,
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
    roomCode, status, transport, lastSyncError, lastEventTime, memberList, reactions, jamModalOpen,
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
