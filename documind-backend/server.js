require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./src/config/db');
const authRoutes = require('./src/routes/auth.routes');
const documentRoutes = require('./src/routes/document.routes');
const chatRoutes = require('./src/routes/chat.routes');

const app = express();
const PORT = process.env.PORT || 5000;
const requiredEnv = ['MONGODB_URI', 'OPENAI_API_KEY', 'AUTH_SECRET'];
const missing = requiredEnv.filter(key => !process.env[key]);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}
if (Buffer.byteLength(process.env.AUTH_SECRET) < 32) {
  console.error('AUTH_SECRET must contain at least 32 characters.');
  process.exit(1);
}

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000')
  .split(',').map(origin => origin.trim()).filter(Boolean);

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cross-Origin-Resource-Policy': 'same-site',
  });
  next();
});
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin not allowed by CORS.'));
  },
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '32kb' }));

// Per-process abuse guard. Use a shared store (e.g. Redis) before running multiple instances.
const buckets = new Map();
function rateLimit({ windowMs, limit }) {
  return (req, res, next) => {
    const key = `${req.ip}:${req.baseUrl}`;
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) bucket = { count: 0, resetAt: now + windowMs };
    bucket.count += 1;
    buckets.set(key, bucket);
    if (buckets.size > 10000) {
      for (const [bucketKey, value] of buckets) if (value.resetAt <= now) buckets.delete(bucketKey);
    }
    res.set('RateLimit-Limit', String(limit));
    res.set('RateLimit-Remaining', String(Math.max(0, limit - bucket.count)));
    res.set('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));
    if (bucket.count > limit) return res.status(429).json({ error: 'Too many requests. Please try again later.' });
    return next();
  };
}

app.use((req, _res, next) => {
  if (process.env.NODE_ENV !== 'production') console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 }));
app.use('/api/auth', authRoutes);
app.use('/api/documents', rateLimit({ windowMs: 60 * 1000, limit: 60 }));
app.use('/api/documents', documentRoutes);
app.use('/api/chat', rateLimit({ windowMs: 60 * 1000, limit: 20 }));
app.use('/api/chat', chatRoutes);

app.get('/health', (req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStatus = ['disconnected', 'connected', 'connecting', 'disconnecting'][dbState] || 'unknown';
  res.status(dbState === 1 ? 200 : 503).json({
    status: dbState === 1 ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: dbStatus,
  });
});

app.get('/', (_req, res) => res.json({ name: 'DocuMind API', version: '1.1.0' }));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File too large. Maximum size is 15 MB.' });
  if (err.message === 'Only PDF files are accepted.') return res.status(400).json({ error: err.message });
  if (err.message === 'Origin not allowed by CORS.') return res.status(403).json({ error: err.message });
  console.error('Request error:', err.message);
  return res.status(err.status || 500).json({ error: 'Request could not be completed.' });
});

async function start() {
  await connectDB();
  app.listen(PORT, () => console.log(`DocuMind API listening on port ${PORT}`));
}
if (require.main === module) start().catch(error => {
  console.error('Startup failed:', error.message);
  process.exit(1);
});

module.exports = app;
