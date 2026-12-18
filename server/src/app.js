const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { notFound, errorHandler } = require('./middleware/error');
const realtime = require('./middleware/realtime');

const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL.split(','), credentials: true, allowedHeaders: ['Content-Type', 'Authorization', 'X-Socket-Id'] }));
app.use(express.json({ limit: '100kb' }));
app.use(realtime);
if (env.NODE_ENV === 'development') app.use(morgan('dev'));

app.get('/api/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/boards', require('./routes/boards'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
