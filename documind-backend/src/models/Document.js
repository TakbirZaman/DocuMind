const mongoose = require('mongoose');

const chunkSchema = new mongoose.Schema({
  text: { type: String, required: true },
  index: { type: Number, required: true },
  embedding: { type: [Number], required: true },
}, { _id: false });

const documentSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  filename: { type: String, required: true },
  originalName: { type: String, required: true, maxlength: 255 },
  uploadedAt: { type: Date, default: Date.now },
  pageCount: { type: Number, default: 0 },
  charCount: { type: Number, default: 0 },
  chunks: [chunkSchema],
}, { timestamps: true });

documentSchema.index({ owner: 1, uploadedAt: -1 });

module.exports = mongoose.model('Document', documentSchema);
