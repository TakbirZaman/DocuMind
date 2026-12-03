require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const connectDB = require('./src/config/db');
const authRoutes = require('./src/routes/auth.routes');
const documentRoutes = require('./src/routes/document.routes');
const chatRoutes = require('./src/routes/chat.routes');

const app = express();
const PORT = Number(process.env.PORT || 5000);
const requiredEnv = ['MONGODB_URI', 'OPENAI_API_KEY', 'JWT_SECRET'];
const missing = requiredEnv.filter((key) => !process.env[key]);
if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
if (process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters.');

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000')
  .split(',').map((origin) => origin.trim()).filter(Boolean);
if (process.env.NODE_ENV === 'production' && allowedOrigins.some((origin) => origin === '*')) {
  throw new Error('Wildcard CORS origins are not allowed in production.');
}

app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS.'));
  },
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
}));
app.use(express.json({ limit: '32kb' }));

if (process.env.NODE_ENV !== 'production') {
  app.use((req, _res, next) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
    next();
  });
}

app.use('/api/auth', authRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/chat', chatRoutes);

app.get('/health', (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({
    status: ready ? 'ok' : 'degraded',
    database: ready ? 'connected' : 'unavailable',
    uptime: process.uptime(),
    version: '1.1.0',
  });
});

app.get('/', (_req, res) => res.json({
  name: 'DocuMind API',
  version: '1.1.0',
  endpoints: {
    'POST /api/auth/register': 'Create account',
    'POST /api/auth/login': 'Sign in',
    'GET /api/auth/me': 'Current user',
    'GET /health': 'Health check',
    'GET /api/documents': 'List owned documents (Bearer token required)',
    'POST /api/documents/upload': 'Upload PDF (field: pdf; Bearer token required)',
    'DELETE /api/documents/:id': 'Delete owned document (Bearer token required)',
    'POST /api/chat': 'Chat with owned document (Bearer token required)',
  },
}));

app.use((_req, res) => res.status(404).json({ error: 'Route not found.' }));
app.use((err, _req, res, _next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File too large — max 50 MB.' });
  if (err.message === 'Only PDF files are accepted.') return res.status(415).json({ error: err.message });
  if (err.message === 'Origin is not allowed by CORS.') return res.status(403).json({ error: err.message });
  console.error('Unhandled request error:', err.message);
  return res.status(err.status || 500).json({ error: 'An unexpected server error occurred.' });
});

async function start() {
  await connectDB();
  app.listen(PORT, () => console.log(`DocuMind API listening on port ${PORT}`));
}

start().catch((error) => {
  console.error('DocuMind startup failed:', error.message);
  process.exit(1);
});
