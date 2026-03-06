const express = require('express');
const http = require('http');
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"],
        credentials: true
    },
    transports: ['websocket', 'polling'],
    allowEIO3: true,
    maxHttpBufferSize: 10 * 1024 * 1024, // 10 MB for photo notifications
    pingTimeout: 60000
});

const PORT = process.env.PORT || 3000;

// Serve static files
app.use(express.static(__dirname));

// Track connected clients
let connectedClients = 0;

io.on('connection', (socket) => {
    connectedClients++;
    console.log(`Client connected - Socket ID: ${socket.id} | Total clients: ${connectedClients}`);

    socket.on('disconnect', (reason) => {
        connectedClients--;
        console.log(`Client disconnected - Socket ID: ${socket.id} | Reason: ${reason} | Total clients: ${connectedClients}`);
    });

    socket.on('error', (error) => {
        console.error('Socket error:', error);
    });

    // ============================================
    // RELAY EVENTS - Supabase is the source of truth
    // Server just broadcasts events to all connected clients
    // ============================================

    // Photo events - relay to all clients for real-time display updates
    socket.on('new-photo', (photo) => {
        console.log('New photo notification from:', photo.photographer?.name || photo.photographer_name || 'Unknown');
        // Broadcast to all clients (display screens will fetch from Supabase)
        io.emit('photo-added', photo);
    });

    socket.on('delete-photo', (photoId) => {
        console.log('Photo deleted:', photoId);
        io.emit('photo-deleted', photoId);
    });

    // Settings update notification
    socket.on('update-settings', (settings) => {
        console.log('Settings updated');
        io.emit('settings-updated', settings);
    });

    // Event reset notification
    socket.on('reset-event', () => {
        console.log('Event reset');
        io.emit('event-reset');
    });

    // Factory reset notification
    socket.on('factory-reset', () => {
        console.log('Factory reset');
        io.emit('event-reset');
    });
});

server.listen(PORT, () => {
    console.log('='.repeat(50));
    console.log('Photo Booth Server Started');
    console.log('='.repeat(50));
    console.log(`Local:   http://localhost:${PORT}`);
    console.log(`Network: http://<your-ip>:${PORT}`);
    console.log('');
    console.log('Pages:');
    console.log(`  Guest Booth: http://localhost:${PORT}/index.html`);
    console.log(`  Display:     http://localhost:${PORT}/display.html`);
    console.log(`  Admin:       http://localhost:${PORT}/admin.html`);
    console.log(`  Lottery:     http://localhost:${PORT}/lottery.html`);
    console.log('');
    console.log('Backend: Supabase (photos persisted in cloud)');
    console.log('='.repeat(50));
});
