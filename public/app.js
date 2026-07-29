// Local File Share - Client Application

class FileShareApp {
  constructor() {
    this.peerId = null;
    this.peers = new Map();
    this.peerConnections = new Map();
    this.ws = null;
    this.selectedFiles = [];
    this.receivedFiles = [];
    
    // WebRTC configuration
    this.rtcConfig = {
      iceServers: [] // No STUN/TURN needed for local network
    };
    
    this.init();
  }
  
  init() {
    this.setupEventListeners();
    this.connectToServer();
    this.loadServerInfo();
  }
  
  async loadServerInfo() {
    try {
      const response = await fetch('/api/info');
      const data = await response.json();
      document.getElementById('serverInfo').innerHTML = 
        `Server URLs: ${data.urls.map(url => `<code>${url}</code>`).join('<br>')}`;
    } catch (err) {
      document.getElementById('serverInfo').textContent = 'Could not load server info';
      console.error('Error loading server info:', err);
    }
  }
  
  connectToServer() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;
    
    this.ws = new WebSocket(wsUrl);
    
    this.ws.onopen = () => {
      console.log('Connected to signaling server');
      document.getElementById('connectionStatus').classList.add('connected');
    };
    
    this.ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      this.handleSignalingMessage(data);
    };
    
    this.ws.onclose = () => {
      console.log('Disconnected from signaling server');
      document.getElementById('connectionStatus').classList.remove('connected');
      setTimeout(() => this.connectToServer(), 3000); // Reconnect
    };
    
    this.ws.onerror = (err) => {
      console.error('WebSocket error:', err);
    };
  }
  
  handleSignalingMessage(data) {
    switch (data.type) {
      case 'welcome':
        this.peerId = data.peerId;
        document.getElementById('myPeerId').textContent = this.peerId.substring(0, 8) + '...';
        data.peers.forEach(peerId => this.addPeer(peerId));
        break;
        
      case 'peer-joined':
        this.addPeer(data.peerId);
        break;
        
      case 'peer-left':
        this.removePeer(data.peerId);
        break;
        
      case 'signal':
        this.handleWebRTCSignal(data.fromPeerId, data.signal);
        break;
    }
  }
  
  addPeer(peerId) {
    if (this.peers.has(peerId)) return;
    
    this.peers.set(peerId, {
      id: peerId,
      connected: false
    });
    
    this.updatePeersList();
    this.createPeerConnection(peerId);
  }
  
  removePeer(peerId) {
    this.peers.delete(peerId);
    const conn = this.peerConnections.get(peerId);
    if (conn) {
      conn.close();
      this.peerConnections.delete(peerId);
    }
    this.updatePeersList();
  }
  
  updatePeersList() {
    const container = document.getElementById('peersList');
    
    if (this.peers.size === 0) {
      container.innerHTML = '<p style="color: #666; padding: 20px; text-align: center;">No devices connected yet</p>';
      return;
    }
    
    container.innerHTML = '';
    this.peers.forEach((peer, peerId) => {
      const div = document.createElement('div');
      div.className = `peer-item ${peer.connected ? 'active' : ''}`;
      div.innerHTML = `
        <span>📱 Device ${peerId.substring(0, 8)}...</span>
        <span style="font-size: 0.85rem; color: ${peer.connected ? '#4ade80' : '#999'}">
          ${peer.connected ? '● Connected' : '○ Connecting...'}
        </span>
      `;
      container.appendChild(div);
    });
  }
  
  createPeerConnection(targetPeerId) {
    const conn = new RTCPeerConnection(this.rtcConfig);
    
    conn.onicecandidate = (event) => {
      if (event.candidate) {
        this.sendSignal(targetPeerId, {
          type: 'candidate',
          candidate: event.candidate
        });
      }
    };
    
    conn.onconnectionstatechange = () => {
      console.log(`Connection state with ${targetPeerId}:`, conn.connectionState);
      const peer = this.peers.get(targetPeerId);
      if (peer) {
        peer.connected = conn.connectionState === 'connected';
        this.updatePeersList();
      }
    };
    
    conn.ondatachannel = (event) => {
      this.setupDataChannel(event.channel, targetPeerId);
    };
    
    this.peerConnections.set(targetPeerId, conn);
    return conn;
  }
  
  async setupDataChannel(channel, peerId) {
    channel.binaryType = 'arraybuffer';
    
    channel.onopen = () => {
      console.log(`Data channel open with ${peerId}`);
      const peer = this.peers.get(peerId);
      if (peer) {
        peer.connected = true;
        this.updatePeersList();
      }
    };
    
    channel.onmessage = async (event) => {
      await this.handleDataChannelMessage(event.data, peerId, channel);
    };
    
    channel.onclose = () => {
      console.log(`Data channel closed with ${peerId}`);
    };
  }
  
  async handleDataChannelMessage(data, peerId, channel) {
    try {
      // Check if it's a metadata message (JSON)
      if (typeof data === 'string') {
        const metadata = JSON.parse(data);
        if (metadata.type === 'file-metadata') {
          await this.receiveFile(metadata, channel);
        }
      }
    } catch (err) {
      console.error('Error handling message:', err);
    }
  }
  
  async receiveFile(metadata, channel) {
    const { fileName, fileSize, chunks } = metadata;
    const receivedChunks = [];
    let receivedSize = 0;
    
    // Show progress
    const progressContainer = document.createElement('div');
    progressContainer.className = 'progress-container';
    progressContainer.innerHTML = `
      <div class="progress-bar">
        <div class="progress-fill" id="recv-progress-${fileName}"></div>
      </div>
      <p id="recv-text-${fileName}">Receiving ${fileName}...</p>
    `;
    document.getElementById('receivedFiles').appendChild(progressContainer);
    
    // Create a promise to wait for all chunks
    return new Promise((resolve) => {
      const originalOnMessage = channel.onmessage;
      
      channel.onmessage = async (event) => {
        if (event.data instanceof ArrayBuffer || event.data instanceof Blob) {
          receivedChunks.push(event.data);
          receivedSize += event.data.byteLength || event.data.size;
          
          // Update progress
          const progress = (receivedSize / fileSize) * 100;
          const progressFill = document.getElementById(`recv-progress-${fileName}`);
          const progressText = document.getElementById(`recv-text-${fileName}`);
          
          if (progressFill) {
            progressFill.style.width = `${progress}%`;
          }
          if (progressText) {
            progressText.textContent = `Receiving ${fileName}... ${progress.toFixed(1)}%`;
          }
          
          // Check if we've received all data
          if (receivedSize >= fileSize) {
            // Restore original handler
            channel.onmessage = originalOnMessage;
            
            // Combine chunks and download
            const blob = new Blob(receivedChunks);
            this.downloadFile(blob, fileName);
            
            // Add to received files list
            this.addReceivedFile(fileName, fileSize);
            
            resolve();
          }
        } else {
          // Handle other messages
          await originalOnMessage.call(channel, event);
        }
      };
    });
  }
  
  downloadFile(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  
  addReceivedFile(fileName, fileSize) {
    const container = document.getElementById('receivedFiles');
    
    // Remove "no files" message if present
    const noFilesMsg = container.querySelector('p');
    if (noFilesMsg && noFilesMsg.textContent.includes('No files received')) {
      noFilesMsg.remove();
    }
    
    const div = document.createElement('div');
    div.className = 'file-item';
    div.innerHTML = `
      <span class="file-icon">📄</span>
      <div class="file-info">
        <div class="file-name">${fileName}</div>
        <div class="file-size">${this.formatFileSize(fileSize)}</div>
      </div>
      <button class="btn btn-secondary" onclick="alert('File saved!')">✓</button>
    `;
    container.appendChild(div);
  }
  
  sendSignal(targetPeerId, signal) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        targetPeerId,
        signal
      }));
    }
  }
  
  async handleWebRTCSignal(fromPeerId, signal) {
    let conn = this.peerConnections.get(fromPeerId);
    
    if (!conn) {
      conn = this.createPeerConnection(fromPeerId);
    }
    
    if (signal.type === 'offer') {
      await conn.setRemoteDescription(new RTCSessionDescription(signal));
      const answer = await conn.createAnswer();
      await conn.setLocalDescription(answer);
      this.sendSignal(fromPeerId, answer);
    } else if (signal.type === 'answer') {
      await conn.setRemoteDescription(new RTCSessionDescription(signal));
    } else if (signal.type === 'candidate') {
      try {
        await conn.addIceCandidate(new RTCIceCandidate(signal.candidate));
      } catch (err) {
        console.error('Error adding ICE candidate:', err);
      }
    }
  }
  
  async initiateFileTransfer(peerId, files) {
    const conn = this.peerConnections.get(peerId);
    if (!conn || conn.connectionState !== 'connected') {
      alert('Please wait for connection to establish');
      return;
    }
    
    // Create or get data channel
    let channel = conn.getSenders()?.find(s => s.track?.kind === 'data')?.transport?.getStats()?.then(() => null);
    
    // For simplicity, we'll use the first available data channel or create one
    // In a real implementation, you'd manage channels more carefully
    
    for (const file of files) {
      await this.sendFile(file, conn);
    }
  }
  
  async sendFile(file, conn) {
    // Check if we already have a data channel
    let channel = null;
    
    // Try to find existing data channel
    const receivers = conn.getReceivers();
    // We need to create a data channel for sending
    channel = conn.createDataChannel('fileTransfer', { ordered: false });
    
    return new Promise((resolve, reject) => {
      channel.onopen = async () => {
        try {
          // Send metadata first
          const metadata = {
            type: 'file-metadata',
            fileName: file.name,
            fileSize: file.size,
            chunks: Math.ceil(file.size / 16384)
          };
          channel.send(JSON.stringify(metadata));
          
          // Read file as ArrayBuffer and send in chunks
          const arrayBuffer = await file.arrayBuffer();
          const chunkSize = 16384; // 16KB chunks
          
          let sent = 0;
          for (let i = 0; i < arrayBuffer.byteLength; i += chunkSize) {
            const chunk = arrayBuffer.slice(i, i + chunkSize);
            channel.send(chunk);
            sent += chunk.byteLength;
            
            // Update progress
            const progress = (sent / arrayBuffer.byteLength) * 100;
            document.getElementById('sendProgressFill').style.width = `${progress}%`;
            document.getElementById('sendProgressText').textContent = 
              `Sending ${file.name}... ${progress.toFixed(1)}%`;
          }
          
          // Close channel after sending
          setTimeout(() => channel.close(), 1000);
          resolve();
        } catch (err) {
          reject(err);
        }
      };
      
      channel.onerror = reject;
    });
  }
  
  setupEventListeners() {
    // File drop zone
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    
    dropZone.addEventListener('click', () => fileInput.click());
    
    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
    
    dropZone.addEventListener('dragleave', () => {
      dropZone.classList.remove('dragover');
    });
    
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      this.handleFiles(e.dataTransfer.files);
    });
    
    fileInput.addEventListener('change', (e) => {
      this.handleFiles(e.target.files);
    });
    
    // Send button
    document.getElementById('sendBtn').addEventListener('click', () => {
      this.sendFiles();
    });
  }
  
  handleFiles(files) {
    this.selectedFiles = Array.from(files);
    this.displaySelectedFiles();
  }
  
  displaySelectedFiles() {
    const container = document.getElementById('selectedFiles');
    const sendSection = document.getElementById('sendSection');
    
    if (this.selectedFiles.length === 0) {
      container.innerHTML = '';
      sendSection.classList.add('hidden');
      return;
    }
    
    container.innerHTML = '';
    this.selectedFiles.forEach(file => {
      const div = document.createElement('div');
      div.className = 'file-item';
      div.innerHTML = `
        <span class="file-icon">📄</span>
        <div class="file-info">
          <div class="file-name">${file.name}</div>
          <div class="file-size">${this.formatFileSize(file.size)}</div>
        </div>
      `;
      container.appendChild(div);
    });
    
    sendSection.classList.remove('hidden');
  }
  
  async sendFiles() {
    if (this.selectedFiles.length === 0) return;
    
    // Find connected peers
    const connectedPeers = Array.from(this.peers.entries())
      .filter(([id, peer]) => peer.connected)
      .map(([id]) => id);
    
    if (connectedPeers.length === 0) {
      alert('No connected devices. Please wait for devices to connect.');
      return;
    }
    
    // For simplicity, send to first connected peer
    // In a real app, you'd let user choose
    const targetPeer = connectedPeers[0];
    
    document.getElementById('sendProgress').classList.remove('hidden');
    document.getElementById('sendProgressFill').style.width = '0%';
    
    try {
      const conn = this.peerConnections.get(targetPeer);
      for (const file of this.selectedFiles) {
        await this.sendFile(file, conn);
      }
      alert('Files sent successfully!');
      this.selectedFiles = [];
      this.displaySelectedFiles();
    } catch (err) {
      console.error('Error sending files:', err);
      alert('Error sending files: ' + err.message);
    } finally {
      document.getElementById('sendProgress').classList.add('hidden');
    }
  }
  
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  window.fileShareApp = new FileShareApp();
});
