// models/Whisper.js

const mongoose = require('mongoose');

const WhisperSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  text: {
    type: String,
    required: true,
    maxlength: 280
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      required: true
    },
    coordinates: {
      type: [Number],
      required: true
    }
  },
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  status: {
    type: String,
    // --- UPDATED STATUS OPTIONS ---
    enum: ['pending_match', 'matched', 'recipient_accepted', 'connection_active', 'rejected'],
    default: 'pending_match'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

WhisperSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Whisper', WhisperSchema);