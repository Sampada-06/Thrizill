const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Whisper = require('../models/Whisper');
const User = require('../models/User');

// @route   POST /api/whispers
// @desc    Create a new whisper AND find a match
// @access  Private
router.post('/', auth, async (req, res) => {
  try {
    const { text, coordinates } = req.body;
    if (!text || !coordinates || !Array.isArray(coordinates) || coordinates.length !== 2) {
      return res.status(400).json({ msg: 'Please provide text and valid coordinates' });
    }

    // --- NEW LOGIC: Check if sender is already in a match ---
    const sender = await User.findById(req.user.id);
    if (sender.currentMatch) {
        return res.status(400).json({ msg: 'You are already in a connection and cannot send new whispers.' });
    }
    // --- END of new logic ---

    const newWhisper = new Whisper({ text, user: req.user.id, location: { type: 'Point', coordinates } });
    const whisper = await newWhisper.save();
    
    if (!sender || !sender.gender || !sender.dateOfBirth) {
      console.log(`Match failed: sender profile incomplete.`);
      return res.json(whisper);
    }
    const ageRange = 5;
    const senderBirthDate = new Date(sender.dateOfBirth);
    const senderBirthYear = senderBirthDate.getFullYear();
    const minBirthDate = new Date(senderBirthYear - ageRange, senderBirthDate.getMonth(), senderBirthDate.getDate());
    const maxBirthDate = new Date(senderBirthYear + ageRange, senderBirthDate.getMonth(), senderBirthDate.getDate());

    const nearbyUsers = await User.find({
      _id: { $ne: req.user.id },
      gender: { $ne: sender.gender },
      dateOfBirth: { $gte: minBirthDate, $lte: maxBirthDate },
      lastKnownLocation: {
        $near: {
          $geometry: { type: 'Point', coordinates: whisper.location.coordinates },
          $maxDistance: 10000
        }
      },
      // --- NEW LOGIC: Only find users who are available ---
      currentMatch: null
    });
    
    let bestMatch = null;
    let maxSharedInterests = -1;
    for (const nearbyUser of nearbyUsers) {
      const sharedInterests = sender.interests.filter(interest => nearbyUser.interests.includes(interest));
      if (sharedInterests.length > maxSharedInterests) {
        maxSharedInterests = sharedInterests.length;
        bestMatch = nearbyUser;
      }
    }

    if (bestMatch) {
      whisper.recipient = bestMatch._id;
      whisper.status = 'matched';
      await whisper.save();
      const recipientSocketId = req.userSocketMap[bestMatch._id.toString()];
      if (recipientSocketId) {
        req.io.to(recipientSocketId).emit('new_whisper', whisper);
      }
    }
    
    res.json(whisper);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// GET received whispers (no changes)
router.get('/received', auth, async (req, res) => { /* ... no changes ... */ });

// GET sent whispers (no changes)
router.get('/sent', auth, async (req, res) => { /* ... no changes ... */ });

// POST to accept a whisper (no changes)
router.post('/:id/accept', auth, async (req, res) => { /* ... no changes ... */ });

// POST to reject a whisper (no changes)
router.post('/:id/reject', auth, async (req, res) => { /* ... no changes ... */ });

// POST to confirm a connection (no changes)
router.post('/:id/confirm', auth, async (req, res) => { /* ... no changes ... */ });


module.exports = router;