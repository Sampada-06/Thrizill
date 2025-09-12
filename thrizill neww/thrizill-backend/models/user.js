// models/User.js

const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true
  },
  password: {
    type: String,
    required: true
  },
  gender: {
    type: String,
    required: true,
    enum: ['male', 'female']
  },
  dateOfBirth: {
    type: Date,
    required: true
  },
  // --- NEW FIELD START ---
  // This will store the ID of the user they are currently matched with.
  // It is 'null' if they are not in a loyal connection.
  currentMatch: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  // --- NEW FIELD END ---
  lastKnownLocation: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] }
  },
  interests: {
    type: [String],
    default: []
  }
});

UserSchema.index({ lastKnownLocation: '2dsphere' });

module.exports = mongoose.model('User', UserSchema);