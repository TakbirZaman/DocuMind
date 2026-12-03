const mongoose = require('mongoose');

const chunkSchema = new mongoose.Schema({
  text: { type: String, required: true },
  index: { type: Number, required: true },
  embedding: { type: [Number], required: true },
}, { _id: false });

const documentSchema = new mongoose.Schema({
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  filename: { type: String, required: true, maxlength: 180 },
  originalName: { type: String, required: true, maxlength: 180 },
  uploadedAt: { type: Date, default: Date.now },
  pageCount: { type: Number, default: 0 },
  charCount: { type: Number, default: 0 },
  chunks: [chunkSchema],
}, {
  timestamps: true,
});

// Index for faster lookups by uploadedAt
documentSchema.index({ ownerId: 1, uploadedAt: -1 });

module.exports = mongoose.model('Document', documentSchema);
