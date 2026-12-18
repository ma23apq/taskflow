const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { notFound, errorHandler } = require('./middleware/error');
const realtime = require('./middleware/realtime');

const app = express();
app.set('trust proxy', env.TRUST_PROXY);

app.use(helmet());
app.use(cors({ origin: env.CLIENT_URLS, credentials: true, allowedHeaders: ['Content-Type', 'Authorization', 'X-Socket-Id'] }));
app.use(express.json({ limit: '100kb' }));
app.use(realtime);
if (env.NODE_ENV === 'development') app.use(morgan('dev'));
if (env.NODE_ENV === 'production') app.use(morgan('combined'));

// Used by hosting health checks: reports 503 if the database connection is down.
app.get('/api/health', (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ status: dbUp ? 'ok' : 'degraded', db: dbUp ? 'up' : 'down', uptime: process.uptime() });
});
app.use('/api/auth', require('./routes/auth'));
app.use('/api/boards', require('./routes/boards'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
