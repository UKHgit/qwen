const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const os = require('os');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Store connected peers with metadata
const peers = new Map();

app.use(express.static('public'));
app.use(express.json({ limit: '50mb' }));

// Get local IP addresses
function getLocalIPs() {
  const interfaces = os.networkInterfaces();
  const ips = [];
  
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push(iface.address);
      }
    }
  }
  
  return ips;
}

// Generate a friendly device name
function generateDeviceName() {
  const adjectives = ['Swift', 'Quick', 'Smart', 'Fast', 'Cool', 'Bright', 'Sharp', 'Neat'];
  const nouns = ['Panda', 'Eagle', 'Tiger', 'Wolf', 'Fox', 'Hawk', 'Bear', 'Lion'];
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  return `${adj}${noun}`;
}

// API to get server info
app.get('/api/info', (req, res) => {
  const ips = getLocalIPs();
  const port = server.address().port;
  res.json({
    ips,
    port,
    urls: ips.map(ip => `http://${ip}:${port}`)
  });
});

// API to get connected peers list
app.get('/api/peers', (req, res) => {
  const peersList = Array.from(peers.entries()).map(([id, data]) => ({
    id,
    name: data.name,
    connected: true,
    lastSeen: data.lastSeen
  }));
  res.json(peersList);
});

// WebSocket handling for peer discovery and signaling
wss.on('connection', (ws) => {
  const peerId = uuidv4();
  const deviceName = generateDeviceName();
  
  const peerData = {
    ws,
    name: deviceName,
    lastSeen: Date.now(),
    ipAddress: ws._socket.remoteAddress
  };
  
  peers.set(peerId, peerData);
  
  console.log(`Peer connected: ${peerId} (${deviceName})`);
  
  // Send peer ID and device name to client
  ws.send(JSON.stringify({
    type: 'welcome',
    peerId,
    deviceName,
    peers: Array.from(peers.entries())
      .filter(([id]) => id !== peerId)
      .map(([id, data]) => ({ id, name: data.name }))
  }));
  
  // Broadcast new peer to others
  broadcast({
    type: 'peer-joined',
    peerId,
    name: deviceName
  }, peerId);
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      
      // Update last seen
      if (peers.has(peerId)) {
        peers.get(peerId).lastSeen = Date.now();
      }
      
      // Handle device name update
      if (data.type === 'update-name' && data.name) {
        peers.get(peerId).name = data.name;
        broadcast({
          type: 'peer-updated',
          peerId,
          name: data.name
        });
        return;
      }
      
      // Handle signaling messages (WebRTC)
      if (data.targetPeerId && peers.has(data.targetPeerId)) {
        const targetWs = peers.get(data.targetPeerId).ws;
        if (targetWs.readyState === WebSocket.OPEN) {
          targetWs.send(JSON.stringify({
            type: 'signal',
            fromPeerId: peerId,
            fromName: peers.get(peerId).name,
            signal: data.signal
          }));
        }
      }
      
      // Handle chat messages
      if (data.type === 'chat' && data.targetPeerId && peers.has(data.targetPeerId)) {
        const targetWs = peers.get(data.targetPeerId).ws;
        if (targetWs.readyState === WebSocket.OPEN) {
          targetWs.send(JSON.stringify({
            type: 'chat-message',
            fromPeerId: peerId,
            fromName: peers.get(peerId).name,
            message: data.message,
            timestamp: Date.now()
          }));
        }
      }
    } catch (err) {
      console.error('Error processing message:', err);
    }
  });
  
  ws.on('close', () => {
    const peerData = peers.get(peerId);
    peers.delete(peerId);
    console.log(`Peer disconnected: ${peerId} (${peerData?.name || 'unknown'})`);
    
    // Notify others
    broadcast({
      type: 'peer-left',
      peerId,
      name: peerData?.name
    });
  });
  
  // Heartbeat to keep connection alive
  const heartbeat = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.ping();
    }
  }, 30000);
  
  ws.on('close', () => clearInterval(heartbeat));
});

function broadcast(message, excludePeerId = null) {
  const msg = JSON.stringify(message);
  peers.forEach((peerData, peerId) => {
    if (peerId !== excludePeerId && peerData.ws.readyState === WebSocket.OPEN) {
      peerData.ws.send(msg);
    }
  });
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalIPs();
  console.log('\n🚀 Local File Share Server started!');
  console.log('\nAccess the app from any device on your network:');
  ips.forEach(ip => {
    console.log(`  http://${ip}:${PORT}`);
  });
  console.log('\nPress Ctrl+C to stop\n');
});
