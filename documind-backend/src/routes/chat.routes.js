const express = require('express');
const { chat } = require('../controllers/chat.controller');
const { requireAuth } = require('../middleware/auth');
const { rateLimit } = require('express-rate-limit');

const router = express.Router();
const chatLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Chat request limit reached. Try again later.' } });

router.post('/', requireAuth, chatLimiter, chat);

module.exports = router;
