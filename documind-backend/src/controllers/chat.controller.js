const mongoose = require('mongoose');
const Document = require('../models/Document');
const { embedQuery } = require('../services/embedding.service');
const { streamAnswer } = require('../services/llm.service');

function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || a.length !== b.length || !a.length) return -1;
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) + 1e-10);
}

function findTopChunks(chunks, queryEmbedding, topK = 5) {
  return chunks.map(chunk => ({
    text: chunk.text,
    score: cosineSimilarity(chunk.embedding, queryEmbedding),
  })).filter(chunk => chunk.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK).map(chunk => chunk.text);
}

async function chat(req, res) {
  const { documentId, question } = req.body || {};
  if (!documentId || typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ error: 'documentId and question are required.' });
  }
  if (question.length > 8000) return res.status(400).json({ error: 'Question is too long.' });
  if (!mongoose.Types.ObjectId.isValid(documentId)) return res.status(400).json({ error: 'Invalid documentId.' });

  try {
    const doc = await Document.findOne({ _id: documentId, owner: req.user.id }).lean();
    if (!doc) return res.status(404).json({ error: 'Document not found.' });
    if (!doc.chunks || doc.chunks.length === 0) return res.status(422).json({ error: 'Document has no indexed chunks.' });

    const queryEmbedding = await embedQuery(question.trim());
    const topChunks = findTopChunks(doc.chunks, queryEmbedding, 5);
    if (!topChunks.length) return res.status(422).json({ error: 'No usable document context was found.' });
    await streamAnswer(question.trim(), topChunks, res);
  } catch (err) {
    console.error('Chat error:', err.message);
    if (!res.headersSent) return res.status(500).json({ error: 'Could not generate an answer.' });
    res.end();
  }
}

module.exports = { chat, cosineSimilarity, findTopChunks };
