const http = require('http');
const env = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');
const { initRealtime } = require('./realtime');

async function start() {
  try {
    await connectDB(env.MONGO_URI);
    const server = http.createServer(app);
    initRealtime(server);
    server.listen(env.PORT, () => console.log(`API + WebSocket listening on http://localhost:${env.PORT}`));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
