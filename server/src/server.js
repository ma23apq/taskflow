const http = require('http');
const mongoose = require('mongoose');
const env = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');
const { initRealtime, closeRealtime } = require('./realtime');

async function start() {
  try {
    await connectDB(env.MONGO_URI);
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }

  const server = http.createServer(app);
  initRealtime(server);
  // Listen on all interfaces: hosting platforms route traffic to the container's PORT.
  server.listen(env.PORT, '0.0.0.0', () => {
    console.log(`API + WebSocket listening on port ${env.PORT} (${env.NODE_ENV})`);
    console.log(`Allowed frontend origins: ${env.CLIENT_URLS.join(', ')}`);
  });

  // Hosts send SIGTERM before replacing an instance: finish in-flight requests, then exit.
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down…`);
    closeRealtime();
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start();
