# Local File Share

A browser-to-browser file sharing application that works over local WiFi - no internet required!

## Features

- 🚀 **No Internet Required** - Works entirely on your local network
- 📱 **Browser-to-Browser** - Direct WebRTC connections between devices
- 🔒 **Private & Secure** - Files never leave your local network
- 💻 **Cross-Platform** - Works on any device with a modern web browser
- 📤 **Drag & Drop** - Easy file selection and sharing
- ⚡ **Fast Transfer** - Direct peer-to-peer connections for maximum speed

## How It Works

1. Start the server on one device
2. Open the web app from other devices on the same WiFi network
3. Devices automatically discover each other via WebRTC
4. Drag and drop files to share them instantly

## Installation

```bash
# Install dependencies
npm install

# Start the server
npm start
```

## Usage

1. Run `npm start` on a device connected to your WiFi network
2. The server will display URLs like `http://192.168.1.100:3000`
3. Open these URLs in web browsers on other devices on the same network
4. Devices will automatically connect and appear in the "Available Devices" list
5. Drag files to the drop zone and click "Send Selected Files"

## Technical Details

- **Signaling Server**: WebSocket server for peer discovery and WebRTC signaling
- **Data Transfer**: WebRTC Data Channels for direct browser-to-browser communication
- **No Storage**: Files are transferred directly without being stored on the server
- **Local Network Only**: Designed for LAN/WiFi networks, no internet connectivity needed

## Requirements

- Node.js 14+
- Modern web browser with WebRTC support (Chrome, Firefox, Edge, Safari)
- All devices must be on the same local network

## Troubleshooting

- **Devices not connecting?** Make sure all devices are on the same WiFi network
- **Firewall issues?** Ensure port 3000 is open on the server device
- **WebRTC not working?** Check that your browser supports WebRTC

## License

MIT
