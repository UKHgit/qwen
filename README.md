# 📤 Local File Share - P2P WiFi Transfer

A fast, secure, browser-to-browser file sharing application that works entirely on your local WiFi network. No internet required, no files stored on servers - true peer-to-peer sharing like LocalSend!

## ✨ Features

- **🔥 Automatic Device Discovery** - Devices on the same WiFi network are automatically detected
- **📱 Friendly Device Names** - Each device gets a unique name (e.g., "SwiftPanda", "QuickEagle")
- **🚀 Fast P2P Transfers** - Direct WebRTC connections between browsers
- **💬 Built-in Chat** - Send messages to connected devices
- **📁 Any File Type** - Share documents, photos, videos, anything
- **🔒 Secure** - End-to-end encrypted transfers via WebRTC
- **📊 Progress Tracking** - Real-time transfer progress indicators
- **📲 QR Code Sharing** - Scan to connect from mobile devices
- **🎨 Beautiful UI** - Modern, responsive design that works on all devices
- **🌐 No Internet Required** - Works completely offline on local network

## 🚀 Quick Start

### Option 1: Run Locally
```bash
cd /workspace
npm install
npm start
```

Then open http://localhost:3000 in your browser.

### Option 2: Deploy to Cloud (Railway, Render, Heroku)

This app requires a Node.js server for WebSocket signaling. It CANNOT be deployed to Netlify/Vercel as they don't support WebSocket servers.

**For Railway:**
1. Push this code to GitHub
2. Go to railway.app and create new project from GitHub
3. Deploy automatically

**For Render:**
1. Create new Web Service
2. Connect your GitHub repo
3. Build Command: `npm install`
4. Start Command: `npm start`

**For Heroku:**
```bash
heroku create your-app-name
git push heroku main
```

## 📖 How to Use

1. **Start the server** on one device (this will be your hub)
2. **Open the URL** from any device on the same WiFi network
3. **Devices auto-discover** each other automatically
4. **Select files** by dragging or clicking
5. **Choose a device** to send to
6. **Transfer starts** directly between browsers

## 🔧 Technical Details

### Architecture
- **Signaling Server**: Node.js + Express + WebSocket
- **P2P Protocol**: WebRTC for direct browser-to-browser connections
- **Data Channels**: WebRTC DataChannels for file transfer
- **No Storage**: Files never touch the server

### Network Requirements
- All devices must be on the **same WiFi network**
- Server needs to be accessible via local IP
- WebRTC supported browsers (Chrome, Firefox, Edge, Safari)

### Ports
- Default: 3000
- Configurable via PORT environment variable

## 🌍 Deployment Notes

### Why NOT Netlify/Vercel?
These platforms only serve static files and don't support:
- WebSocket servers (required for peer discovery)
- Long-running Node.js processes
- Custom server-side code

### Recommended Platforms
- **Railway** (easiest, free tier available)
- **Render** (free tier available)
- **Heroku** (paid)
- **DigitalOcean App Platform**
- **Self-hosted** on any VPS

## 🛠️ Development

```bash
# Install dependencies
npm install

# Start development server
npm start

# Access at http://localhost:3000
```

## 📂 Project Structure

```
/workspace
├── server.js          # Node.js signaling server
├── public/
│   ├── index.html     # Main UI
│   └── app.js         # Client-side WebRTC logic
├── package.json       # Dependencies
└── README.md          # This file
```

## 🔐 Security

- All file transfers are direct P2P (server never sees files)
- WebRTC provides built-in encryption
- Only devices on the same network can connect
- No data persistence

## 🐛 Troubleshooting

**Devices not seeing each other?**
- Ensure all devices are on the same WiFi network
- Check firewall settings allow WebSocket connections
- Try accessing via IP address instead of hostname

**File transfers failing?**
- Make sure WebRTC is enabled in browser settings
- Check browser console for errors
- Try with Chrome/Firefox for best compatibility

## 📄 License

MIT License - Free to use and modify

---

Made with ❤️ for easy local file sharing
