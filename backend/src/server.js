const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const { PORT, ALLOWED_ORIGINS, ROOM_INACTIVITY_TIMEOUT_MS } = require('./config');
const registerChatHandlers = require('./sockets/chatHandler');
const roomManager = require('./services/roomManager');

const server = http.createServer(app);

const io = new Server(server, {
  maxHttpBufferSize: 1e7, // 10 MB to support encrypted photos & voice memos
  pingTimeout: 60000,
  pingInterval: 25000,
  cors: {
    origin: ALLOWED_ORIGINS,
    methods: ['GET', 'POST']
  }
});

// Mount socket handlers
registerChatHandlers(io);

// Periodic garbage collection for stale rooms
setInterval(() => {
  const evicted = roomManager.cleanupStaleRooms(ROOM_INACTIVITY_TIMEOUT_MS);
  if (evicted > 0) {
    console.log(`[Cleaner] Evicted ${evicted} stale ephemeral rooms from memory.`);
  }
}, 300000); // Check every 5 minutes

server.listen(PORT, () => {
  console.log('====================================================');
  console.log(' Secure Real-Time Chat Blind Relay Server Running');
  console.log(` Port: ${PORT}`);
  console.log(` Healthcheck: http://localhost:${PORT}/health`);
  console.log(' Ephemeral RAM-Only Mode: ACTIVE');
  console.log(' Zero-Knowledge Plaintext Policy: ENFORCED');
  console.log('====================================================');
});

// Graceful shutdown handlers
function shutdown() {
  console.log('\n[Shutdown] Closing server and dropping memory allocations...');
  server.close(() => {
    console.log('[Shutdown] Process terminated safely.');
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
