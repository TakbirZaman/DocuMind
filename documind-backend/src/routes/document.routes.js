const express = require('express');
const multer = require('multer');
const requireAuth = require('../middleware/requireAuth');
const { uploadDocument, listDocuments, deleteDocument } = require('../controllers/document.controller');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 1, fields: 0, parts: 1 },
  fileFilter: (req, file, cb) => {
    const nameLooksPdf = typeof file.originalname === 'string' && file.originalname.toLowerCase().endsWith('.pdf');
    if (file.mimetype === 'application/pdf' && nameLooksPdf) return cb(null, true);
    return cb(new Error('Only PDF files are accepted.'));
  },
});

router.use(requireAuth);
router.post('/upload', upload.single('pdf'), uploadDocument);
router.get('/', listDocuments);
router.delete('/:id', deleteDocument);

module.exports = router;
