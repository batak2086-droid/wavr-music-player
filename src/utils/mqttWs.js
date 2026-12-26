// Lightweight, zero-dependency MQTT 3.1.1 client over WebSocket (browser & Android WebView safe).
// Supports CONNECT, SUBSCRIBE, PUBLISH (with retain), PINGREQ keepalive, multi-byte UTF-8, and auto-reconnect.

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function encodeUtf8String(str) {
  const bytes = textEncoder.encode(str);
  const out = new Uint8Array(2 + bytes.length);
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function encodeRemainingLength(num) {
  const bytes = [];
  let n = num;
  do {
    let encoded = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) encoded |= 0x80;
    bytes.push(encoded);
  } while (n > 0);
  return new Uint8Array(bytes);
}

function concatBytes(...arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

function buildConnectPacket(clientId, keepAliveSec = 45) {
  const protocolName = encodeUtf8String('MQTT');
  const flags = new Uint8Array([
    0x04, // Protocol Level 4 (3.1.1)
    0x02, // Clean Session
    (keepAliveSec >> 8) & 0xff,
    keepAliveSec & 0xff,
  ]);
  const variableHeader = concatBytes(protocolName, flags);
  const payload = encodeUtf8String(clientId);
  const remLen = encodeRemainingLength(variableHeader.length + payload.length);
  return concatBytes(new Uint8Array([0x10]), remLen, variableHeader, payload);
}

function buildSubscribePacket(packetId, topic) {
  const pid = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const topicBytes = encodeUtf8String(topic);
  const qos = new Uint8Array([0x00]); // QoS 0 (fastest, lowest overhead)
  const body = concatBytes(pid, topicBytes, qos);
  const remLen = encodeRemainingLength(body.length);
  return concatBytes(new Uint8Array([0x82]), remLen, body);
}

function buildPublishPacket(topic, messageStr, retain = false) {
  const topicBytes = encodeUtf8String(topic);
  const payload = textEncoder.encode(messageStr);
  const body = concatBytes(topicBytes, payload);
  const remLen = encodeRemainingLength(body.length);
  const header = retain ? 0x31 : 0x30;
  return concatBytes(new Uint8Array([header]), remLen, body);
}

function buildPingPacket() {
  return new Uint8Array([0xc0, 0x00]);
}

function buildDisconnectPacket() {
  return new Uint8Array([0xe0, 0x00]);
}

export function createMqttClient({
  brokers = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'],
  clientId,
  onConnect,
  onMessage,
  onStatusChange,
}) {
  let ws = null;
  let closedByUser = false;
  let brokerIdx = 0;
  let packetId = 1;
  let pingTimer = null;
  let reconnectTimer = null;
  let connected = false;
  let rxBuf = new Uint8Array(0);
  const subscriptions = new Set();

  const clearTimers = () => {
    if (pingTimer) {
      window.clearInterval(pingTimer);
      pingTimer = null;
    }
    if (reconnectTimer) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const sendRaw = (bytes) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(bytes);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  };

  const processRxBuffer = () => {
    while (rxBuf.length >= 2) {
      const header = rxBuf[0];
      const pktType = (header >> 4) & 0x0f;

      // Decode variable-length remaining length
      let multiplier = 1;
      let remLen = 0;
      let pos = 1;
      let complete = false;
      while (pos < rxBuf.length) {
        const encoded = rxBuf[pos];
        remLen += (encoded & 0x7f) * multiplier;
        pos += 1;
        if ((encoded & 0x80) === 0) {
          complete = true;
          break;
        }
        multiplier *= 128;
        if (multiplier > 128 * 128 * 128) break;
      }

      if (!complete || rxBuf.length < pos + remLen) {
        return; // Wait for next WebSocket chunk
      }

      const body = rxBuf.slice(pos, pos + remLen);
      rxBuf = rxBuf.slice(pos + remLen);

      if (pktType === 2) {
        // CONNACK
        const returnCode = body.length >= 2 ? body[1] : 1;
        if (returnCode === 0) {
          connected = true;
          onStatusChange?.('live');
          // Re-subscribe all active topics
          for (const topic of subscriptions) {
            sendRaw(buildSubscribePacket(packetId++, topic));
          }
          onConnect?.();
          if (pingTimer) window.clearInterval(pingTimer);
          pingTimer = window.setInterval(() => sendRaw(buildPingPacket()), 25000);
        } else {
          ws?.close();
        }
      } else if (pktType === 3) {
        // PUBLISH
        if (body.length < 2) continue;
        const topicLen = (body[0] << 8) | body[1];
        if (body.length < 2 + topicLen) continue;
        const topic = textDecoder.decode(body.slice(2, 2 + topicLen));
        const qos = (header >> 1) & 0x03;
        const payloadStart = 2 + topicLen + (qos > 0 ? 2 : 0);
        if (payloadStart > body.length) continue;
        const message = textDecoder.decode(body.slice(payloadStart));
        onMessage?.(topic, message, (header & 0x01) === 1);
      }
      // Ignore SUBACK (9), PINGRESP (13)
    }
  };

  const connect = () => {
    if (closedByUser) return;
    clearTimers();
    connected = false;
    rxBuf = new Uint8Array(0);
    onStatusChange?.('connecting');

    const url = brokers[brokerIdx % brokers.length];
    try {
      const sock = new WebSocket(url, 'mqtt');
      sock.binaryType = 'arraybuffer';
      ws = sock;

      const connectTimeout = window.setTimeout(() => {
        if (!connected && ws === sock) {
          try {
            sock.close();
          } catch {
            // Ignore
          }
        }
      }, 7000);

      sock.onopen = () => {
        if (closedByUser || ws !== sock) {
          window.clearTimeout(connectTimeout);
          sock.close();
          return;
        }
        sendRaw(buildConnectPacket(clientId, 45));
      };

      sock.onmessage = (ev) => {
        window.clearTimeout(connectTimeout);
        if (!(ev.data instanceof ArrayBuffer)) return;
        const chunk = new Uint8Array(ev.data);
        rxBuf = concatBytes(rxBuf, chunk);
        processRxBuffer();
      };

      sock.onerror = () => {
        window.clearTimeout(connectTimeout);
      };

      sock.onclose = () => {
        window.clearTimeout(connectTimeout);
        clearTimers();
        connected = false;
        ws = null;
        if (!closedByUser) {
          brokerIdx = (brokerIdx + 1) % brokers.length;
          onStatusChange?.('connecting');
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    } catch {
      brokerIdx = (brokerIdx + 1) % brokers.length;
      reconnectTimer = window.setTimeout(connect, 2500);
    }
  };

  connect();

  return {
    isConnected: () => connected,
    subscribe: (topic) => {
      subscriptions.add(topic);
      if (connected) return sendRaw(buildSubscribePacket(packetId++, topic));
      return false;
    },
    publish: (topic, messageStr, retain = false) => {
      if (!connected) return false;
      return sendRaw(buildPublishPacket(topic, messageStr, retain));
    },
    close: () => {
      closedByUser = true;
      clearTimers();
      if (connected) sendRaw(buildDisconnectPacket());
      connected = false;
      if (ws) {
        try {
          ws.onclose = null;
          ws.close();
        } catch {
          // Ignore
        }
        ws = null;
      }
    },
  };
}
