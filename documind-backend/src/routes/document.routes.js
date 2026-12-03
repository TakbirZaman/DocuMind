const express = require('express');
const multer = require('multer');
const { rateLimit } = require('express-rate-limit');
const { uploadDocument, listDocuments, deleteDocument } = require('../controllers/document.controller');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const uploadLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Upload limit reached. Try again later.' } });

// Multer: memory storage, PDF only, max 50 MB
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are accepted.'));
    }
  },
});

router.use(requireAuth);
router.post('/upload', uploadLimiter, upload.single('pdf'), uploadDocument);
router.get('/', listDocuments);
router.delete('/:id', deleteDocument);

module.exports = router;
