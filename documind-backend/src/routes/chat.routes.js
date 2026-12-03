const express = require('express');
const requireAuth = require('../middleware/requireAuth');
const { chat } = require('../controllers/chat.controller');

const router = express.Router();
router.use(requireAuth);
router.post('/', chat);

module.exports = router;
