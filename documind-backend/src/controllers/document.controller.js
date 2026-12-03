const mongoose = require('mongoose');
const Document = require('../models/Document');
const { extractText, chunkText } = require('../services/pdfParser.service');
const { embedChunks } = require('../services/embedding.service');

async function uploadDocument(req, res) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No PDF file provided.' });
    const { buffer, originalname } = req.file;
    if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      return res.status(400).json({ error: 'The uploaded file is not a valid PDF.' });
    }
    const { text, pageCount } = await extractText(buffer);
    const rawChunks = chunkText(text);
    if (rawChunks.length === 0) return res.status(422).json({ error: 'No readable text found in PDF.' });
    const embeddedChunks = await embedChunks(rawChunks);
    const doc = await Document.create({
      owner: req.user.id,
      filename: originalname,
      originalName: originalname.replace(/[\\/\\x00-\\x1f]/g, '_').slice(0, 255),
      pageCount,
      charCount: text.length,
      chunks: embeddedChunks,
    });
    return res.status(201).json({
      message: 'Document processed and vectorized successfully',
      documentId: doc._id.toString(),
      filename: doc.originalName,
      pageCount,
      chunksCreated: embeddedChunks.length,
    });
  } catch (err) {
    console.error('Upload error:', err.message);
    return res.status(500).json({ error: 'Document processing failed. Please try again.' });
  }
}

async function listDocuments(req, res) {
  try {
    const docs = await Document.aggregate([
      { $match: { owner: new mongoose.Types.ObjectId(req.user.id) } },
      { $project: {
        filename: 1,
        originalName: 1,
        pageCount: 1,
        charCount: 1,
        uploadedAt: 1,
        chunksCreated: { $size: { $ifNull: ['$chunks', []] } },
      } },
      { $sort: { uploadedAt: -1 } },
    ]);
    return res.json(docs);
  } catch (err) {
    console.error('List error:', err.message);
    return res.status(500).json({ error: 'Could not load documents.' });
  }
}

async function deleteDocument(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Invalid document ID.' });
  try {
    const result = await Document.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
    if (!result) return res.status(404).json({ error: 'Document not found.' });
    return res.json({ message: 'Document deleted.', documentId: req.params.id });
  } catch (err) {
    console.error('Delete error:', err.message);
    return res.status(500).json({ error: 'Could not delete document.' });
  }
}

module.exports = { uploadDocument, listDocuments, deleteDocument };
