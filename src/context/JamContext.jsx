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
  return `wavr-jam-v2-${code.toLowerCase()}`;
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

function parseNtfyEnvelope(rawLine) {
  if (!rawLine) return null;
  try {
    const outer = JSON.parse(rawLine);
    if (!outer || outer.event !== 'message' || !outer.message) return null;
    const msg = typeof outer.message === 'string' ? JSON.parse(outer.message) : outer.message;
    if (!msg || !msg.eventId) return null;
    return { outer, msg };
  } catch {
    return null;
  }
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
  const [transport, setTransport] = useState('idle'); // idle | ws | poll | error
  const [lastSyncError, setLastSyncError] = useState('');
  const [lastEventTime, setLastEventTime] = useState(0);

  const peerIdRef = useRef(`p_${Math.random().toString(36).slice(2, 9)}`);
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const pollTimerRef = useRef(null);
  const activeCodeRef = useRef('');
  const seenEventsRef = useRef(new Set());
  const suppressBroadcastUntilRef = useRef(0);
  const lastStateKeyRef = useRef('');
  const lastTimeRef = useRef(0);
  const lastPollTsRef = useRef(0);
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
    if (seenEventsRef.current.size > 200) {
      const first = seenEventsRef.current.values().next().value;
      seenEventsRef.current.delete(first);
    }
    return true;
  }, []);

  const publish = useCallback(async (code, payload) => {
    const clean = normalizeCode(code);
    if (clean.length !== 6) return false;
    const msg = {
      ...payload,
      eventId: `${peerIdRef.current}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: peerIdRef.current,
      senderName: latestRef.current.myName,
      updatedAt: Date.now(),
    };
    rememberEvent(msg.eventId);
    try {
      const res = await fetch(`https://ntfy.sh/${topicFor(clean)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(msg),
      });
      if (res.status === 429) {
        setLastSyncError('Rate limited (429) — wait a moment');
        showToast('Jam sync busy — wait a few seconds', 'error');
        return false;
      }
      if (!res.ok) {
        setLastSyncError(`Send failed (HTTP ${res.status})`);
        return false;
      }
      setLastSyncError('');
      return true;
    } catch (err) {
      setLastSyncError('Network error — check internet');
      return false;
    }
  }, [rememberEvent, showToast]);

  const spawnReaction = useCallback((emoji, name = '') => {
    const id = `r_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const x = 18 + Math.random() * 64;
    setReactions((prev) => [...prev.slice(-14), { id, emoji, name, x }]);
    window.setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2600);
  }, []);

  const applyRemoteState = useCallback((msg, serverTimeSec = 0) => {
    if (!msg?.track?.id) return;
    const nowSec = serverTimeSec > 0 ? serverTimeSec : Date.now() / 1000;
    const sentSec = serverTimeSec > 0 ? serverTimeSec : (msg.updatedAt || Date.now()) / 1000;
    const ageSec = Math.max(0, Math.min(1800, nowSec - sentSec));
    const livePos = (Number(msg.position) || 0) + (msg.isPlaying ? ageSec : 0);
    suppressBroadcastUntilRef.current = Date.now() + 2600;
    lastStateKeyRef.current = `${msg.track.id}:${msg.isPlaying ? 1 : 0}`;
    lastTimeRef.current = livePos;
    setLastEventTime(Date.now());
    latestRef.current.syncPlaybackFromRemote?.({
      track: msg.track,
      isPlaying: Boolean(msg.isPlaying),
      position: livePos,
    });
  }, []);

  const handleParsedMessage = useCallback((msg, { isReplay = false, serverTimeSec = 0 } = {}) => {
    if (!msg || !rememberEvent(msg.eventId)) return;

    // Presence tracking for other peers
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

    if (msg.type === 'react' && msg.emoji && !isReplay) {
      spawnReaction(msg.emoji, msg.senderName || '');
      return;
    }

    if ((msg.type === 'join' || msg.type === 'sync_req') && !isReplay) {
      if (msg.type === 'join') {
        showToast(`${msg.senderName || 'A friend'} joined the Jam`, 'success');
      }
      const st = latestRef.current;
      if (activeCodeRef.current && st.currentTrack) {
        publish(activeCodeRef.current, {
          type: 'state',
          track: packTrack(st.currentTrack),
          isPlaying: st.isPlaying,
          position: st.currentTime || 0,
        });
      }
      return;
    }

    if (msg.type === 'state' && !isReplay) {
      applyRemoteState(msg, serverTimeSec);
    }
  }, [applyRemoteState, publish, rememberEvent, showToast, spawnReaction]);

  // Fetch NDJSON snapshot from ntfy (picks ONLY the single latest state event — zero AbortError!)
  const fetchSnapshot = useCallback(async (code, { since = '30m', applyLatestState = true } = {}) => {
    const clean = normalizeCode(code);
    if (clean.length !== 6) return false;
    try {
      const res = await fetch(`https://ntfy.sh/${topicFor(clean)}/json?since=${encodeURIComponent(since)}&poll=1`, {
        cache: 'no-store',
      });
      if (res.status === 429) {
        setLastSyncError('Rate limited (429) — wait a moment');
        return false;
      }
      if (!res.ok) {
        setLastSyncError(`Sync error (HTTP ${res.status})`);
        return false;
      }
      const text = await res.text();
      setLastSyncError('');
      if (!text.trim()) return true;

      let latestState = null;
      const lines = text.split('\n').filter(Boolean);
      for (const line of lines) {
        const parsed = parseNtfyEnvelope(line);
        if (!parsed) continue;
        const { outer, msg } = parsed;
        if (outer.time && outer.time > lastPollTsRef.current) {
          lastPollTsRef.current = outer.time;
        }
        if (msg.type === 'state' && msg.senderId !== peerIdRef.current && msg.track?.id) {
          if (!latestState || (outer.time || 0) >= (latestState.serverTimeSec || 0)) {
            latestState = { msg, serverTimeSec: outer.time || 0 };
          }
          rememberEvent(msg.eventId);
          setMembers((prev) => ({
            ...prev,
            [msg.senderId]: { name: msg.senderName || 'Friend', lastSeen: Date.now() },
          }));
        } else {
          handleParsedMessage(msg, { isReplay: applyLatestState && since === '30m', serverTimeSec: outer.time || 0 });
        }
      }

      if (applyLatestState && latestState) {
        applyRemoteState(latestState.msg, latestState.serverTimeSec);
      }
      return true;
    } catch {
      setLastSyncError('Network error — check internet');
      return false;
    }
  }, [applyRemoteState, handleParsedMessage, rememberEvent]);

  const cleanupTransport = useCallback(() => {
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.onclose = null;
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }
  }, []);

  const openWebSocket = useCallback((code) => {
    if (activeCodeRef.current !== code) return;
    try {
      const ws = new WebSocket(`wss://ntfy.sh/${topicFor(code)}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (activeCodeRef.current !== code) {
          ws.close();
          return;
        }
        setStatus('live');
        setTransport('ws');
        setLastSyncError('');
      };

      ws.onmessage = (ev) => {
        const parsed = parseNtfyEnvelope(ev?.data);
        if (!parsed) return;
        if (parsed.outer.time && parsed.outer.time > lastPollTsRef.current) {
          lastPollTsRef.current = parsed.outer.time;
        }
        handleParsedMessage(parsed.msg, { isReplay: false, serverTimeSec: parsed.outer.time || 0 });
      };

      ws.onerror = () => {
        // Poll fallback keeps sync running seamlessly; close triggers reconnect
      };

      ws.onclose = () => {
        wsRef.current = null;
        if (activeCodeRef.current === code) {
          setTransport('poll');
          reconnectTimerRef.current = window.setTimeout(() => openWebSocket(code), 3000);
        }
      };
    } catch {
      wsRef.current = null;
    }
  }, [handleParsedMessage]);

  const connectToRoom = useCallback(async (code, asHost = false) => {
    const clean = normalizeCode(code);
    if (clean.length !== 6) {
      showToast('Enter a valid 6-letter Jam code', 'error');
      return false;
    }

    cleanupTransport();
    seenEventsRef.current.clear();
    lastPollTsRef.current = 0; // Never trust local phone clock for server since= filter!
    activeCodeRef.current = clean;
    setRoomCode(clean);
    setStatus('connecting');
    setTransport('idle');
    setLastSyncError('');
    setMembers({ [peerIdRef.current]: { name: latestRef.current.myName, lastSeen: Date.now() } });

    // 1. Open real-time WebSocket immediately (1 connection, zero polling load!)
    openWebSocket(clean);

    // 2. Gentle 12s fallback poll ONLY when WebSocket isn't open (avoids HTTP 429 on shared phone IP!)
    pollTimerRef.current = window.setInterval(() => {
      if (activeCodeRef.current !== clean) return;
      const wsOpen = wsRef.current && wsRef.current.readyState === WebSocket.OPEN;
      if (wsOpen) return;
      const sinceVal = lastPollTsRef.current > 0 ? String(lastPollTsRef.current) : '2m';
      fetchSnapshot(clean, { since: sinceVal, applyLatestState: true }).then((ok) => {
        if (ok && activeCodeRef.current === clean) {
          setStatus('live');
          setTransport('poll');
        }
      });
    }, 12000);

    // 3. Immediate handshake
    if (asHost) {
      const st = latestRef.current;
      if (st.currentTrack) {
        await publish(clean, {
          type: 'state',
          track: packTrack(st.currentTrack),
          isPlaying: st.isPlaying,
          position: st.currentTime || 0,
        });
        lastStateKeyRef.current = `${st.currentTrack.id}:${st.isPlaying ? 1 : 0}`;
      }
      setStatus('live');
      showToast(`Jam room ${clean} is live!`, 'success');
    } else {
      // Grab the latest song RIGHT NOW via poll snapshot (single clean load, zero AbortError!)
      const ok = await fetchSnapshot(clean, { since: '30m', applyLatestState: true });
      if (ok) setStatus('live');
      await publish(clean, { type: 'join' });
      await publish(clean, { type: 'sync_req' });
      showToast(`Joined Jam ${clean}`, 'success');
    }
    return true;
  }, [cleanupTransport, fetchSnapshot, openWebSocket, publish, showToast]);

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
    activeCodeRef.current = '';
    if (oldCode) publish(oldCode, { type: 'leave' });
    cleanupTransport();
    setRoomCode('');
    setStatus('idle');
    setTransport('idle');
    setLastSyncError('');
    setMembers({});
    lastStateKeyRef.current = '';
    showToast('Left Jam room', 'info');
  }, [cleanupTransport, publish, roomCode, showToast]);

  const sendReaction = useCallback((emoji) => {
    const code = activeCodeRef.current || roomCode;
    if (!code) return;
    triggerHaptic();
    spawnReaction(emoji, myName);
    publish(code, { type: 'react', emoji });
  }, [myName, publish, roomCode, spawnReaction]);

  const requestSync = useCallback(async () => {
    const code = activeCodeRef.current || roomCode;
    if (!code) return;
    triggerHaptic();
    showToast('Syncing with Jam…', 'info');
    await fetchSnapshot(code, { since: '30m', applyLatestState: true });
    await publish(code, { type: 'sync_req' });
  }, [fetchSnapshot, publish, roomCode, showToast]);

  // Auto-broadcast track change / play-pause / seek whenever inside a Jam (never gated on socket state!)
  useEffect(() => {
    const code = activeCodeRef.current || roomCode;
    if (!code || !currentTrack) return;
    if (Date.now() < suppressBroadcastUntilRef.current) return;

    const stateKey = `${currentTrack.id}:${isPlaying ? 1 : 0}`;
    const timeJump = Math.abs((currentTime || 0) - (lastTimeRef.current || 0));

    if (stateKey !== lastStateKeyRef.current || timeJump > 3.2) {
      lastStateKeyRef.current = stateKey;
      lastTimeRef.current = currentTime || 0;
      publish(code, {
        type: 'state',
        track: packTrack(currentTrack),
        isPlaying,
        position: currentTime || 0,
      });
    } else {
      lastTimeRef.current = currentTime || 0;
    }
  }, [roomCode, currentTrack, isPlaying, currentTime, publish]);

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
    cleanupTransport();
  }, [cleanupTransport]);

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
