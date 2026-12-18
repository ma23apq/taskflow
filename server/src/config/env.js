require('dotenv').config();

// Browsers send Origin without a trailing slash, so "https://app.vercel.app/" would never match.
const stripSlash = (url) => url.trim().replace(/\/+$/, '');

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProd = NODE_ENV === 'production';

const env = {
  NODE_ENV,
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/taskflow',
  JWT_SECRET: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  // Comma-separated list of allowed frontend origins.
  CLIENT_URLS: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map(stripSlash).filter(Boolean),
  // Number of reverse proxies in front of the app (Render, Railway, Nginx...). Needed for
  // correct client IPs, which the login rate limiter relies on.
  TRUST_PROXY: process.env.TRUST_PROXY !== undefined ? Number(process.env.TRUST_PROXY) : isProd ? 1 : 0,
};

// Fail fast on a misconfigured production deploy instead of failing on the first request.
function checkProductionConfig() {
  const problems = [];
  if (!process.env.MONGO_URI) problems.push('MONGO_URI is not set');
  if (!process.env.CLIENT_URL) problems.push('CLIENT_URL is not set (your frontend URL, e.g. https://taskflow.vercel.app)');
  if (!process.env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    problems.push('JWT_SECRET must be set to a random string of at least 32 characters');
  }
  if (problems.length) throw new Error(`Invalid production configuration:\n- ${problems.join('\n- ')}`);
}

if (isProd) checkProductionConfig();

module.exports = env;
