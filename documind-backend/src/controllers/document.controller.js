const path = require('path');
const mongoose = require('mongoose');
const Document = require('../models/Document');
const { extractText, chunkText } = require('../services/pdfParser.service');
const { embedChunks } = require('../services/embedding.service');

function safeFilename(name) {
  const basename = String(name || '').split(String.fromCharCode(92)).pop().split('/').pop();
  const cleaned = basename.split('').filter((character) => {
    const code = character.charCodeAt(0);
    return code >= 32 && code !== 127;
  }).join('').trim().slice(0, 180);
  return cleaned || 'document.pdf';
}

async function uploadDocument(req, res) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No PDF file provided.' });
    if (req.file.mimetype !== 'application/pdf' || req.file.buffer.subarray(0, 5).toString() !== '%PDF-') {
      return res.status(415).json({ error: 'The uploaded file is not a valid PDF.' });
    }

    const filename = safeFilename(req.file.originalname);
    const { text, pageCount } = await extractText(req.file.buffer);
    if (!text || !text.trim()) return res.status(422).json({ error: 'No readable text found in PDF.' });

    const rawChunks = chunkText(text);
    if (rawChunks.length === 0) return res.status(422).json({ error: 'No readable text found in PDF.' });
    const embeddedChunks = await embedChunks(rawChunks);
    const doc = await Document.create({
      ownerId: req.user._id,
      filename,
      originalName: filename,
      pageCount,
      charCount: text.length,
      chunks: embeddedChunks,
    });

    return res.status(201).json({
      message: 'Document processed and vectorized successfully',
      documentId: doc._id.toString(),
      filename,
      pageCount,
      chunksCreated: embeddedChunks.length,
    });
  } catch (err) {
    console.error('Upload processing failed:', err.message);
    return res.status(500).json({ error: 'Unable to process this PDF.' });
  }
}

async function listDocuments(req, res) {
  try {
    const docs = await Document.aggregate([
      { $match: { ownerId: new mongoose.Types.ObjectId(req.user._id) } },
      { $sort: { uploadedAt: -1 } },
      { $project: {
        filename: 1, originalName: 1, pageCount: 1, charCount: 1, uploadedAt: 1,
        chunksCreated: { $size: { $ifNull: ['$chunks', []] } },
      } },
    ]);
    return res.json(docs);
  } catch (err) {
    console.error('List error:', err.message);
    return res.status(500).json({ error: 'Unable to load documents.' });
  }
}

async function deleteDocument(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid document ID.' });
    }
    const doc = await Document.findOneAndDelete({
      _id: req.params.id,
      ownerId: req.user._id,
    });
    if (!doc) return res.status(404).json({ error: 'Document not found.' });
    return res.json({ message: 'Document deleted.', documentId: req.params.id });
  } catch (err) {
    console.error('Delete error:', err.message);
    return res.status(500).json({ error: 'Unable to delete document.' });
  }
}

module.exports = { uploadDocument, listDocuments, deleteDocument };
