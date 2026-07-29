const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Store connected peers
const peers = new Map();

app.use(express.static('public'));
app.use(express.json({ limit: '50mb' }));

// Get local IP addresses
function getLocalIPs() {
  const os = require('os');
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

// WebSocket handling for peer discovery and signaling
wss.on('connection', (ws) => {
  const peerId = uuidv4();
  peers.set(peerId, ws);
  
  console.log(`Peer connected: ${peerId}`);
  
  // Send peer ID to client
  ws.send(JSON.stringify({
    type: 'welcome',
    peerId,
    peers: Array.from(peers.keys()).filter(id => id !== peerId)
  }));
  
  // Broadcast new peer to others
  broadcast({
    type: 'peer-joined',
    peerId
  }, peerId);
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      
      // Handle signaling messages (WebRTC)
      if (data.targetPeerId && peers.has(data.targetPeerId)) {
        const targetWs = peers.get(data.targetPeerId);
        if (targetWs.readyState === WebSocket.OPEN) {
          targetWs.send(JSON.stringify({
            type: 'signal',
            fromPeerId: peerId,
            signal: data.signal
          }));
        }
      }
    } catch (err) {
      console.error('Error processing message:', err);
    }
  });
  
  ws.on('close', () => {
    peers.delete(peerId);
    console.log(`Peer disconnected: ${peerId}`);
    
    // Notify others
    broadcast({
      type: 'peer-left',
      peerId
    });
  });
});

function broadcast(message, excludePeerId = null) {
  const msg = JSON.stringify(message);
  peers.forEach((ws, peerId) => {
    if (peerId !== excludePeerId && ws.readyState === WebSocket.OPEN) {
      ws.send(msg);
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
