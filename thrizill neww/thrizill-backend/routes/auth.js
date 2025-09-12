const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
router.post('/register', async (req, res) => {
  try {
    // 1. Deconstruct dateOfBirth from the request body
    const { username, password, gender, dateOfBirth, interests, coordinates } = req.body;

    // 2. Add validation for gender and dateOfBirth
    if (!gender) {
      return res.status(400).json({ msg: 'Please select a gender' });
    }
    if (!dateOfBirth) {
        return res.status(400).json({ msg: 'Please provide a date of birth' });
    }

    // Check if user already exists
    let user = await User.findOne({ username });
    if (user) {
      return res.status(400).json({ msg: 'User already exists' });
    }
    
    // 3. Add dateOfBirth to the new user object
    const newUserFields = {
      username,
      password,
      gender,
      dateOfBirth // <-- The new addition
    };

    // Conditionally add optional fields
    if (interests && Array.isArray(interests)) {
      newUserFields.interests = interests;
    }
    if (coordinates && Array.isArray(coordinates) && coordinates.length === 2) {
      newUserFields.lastKnownLocation = {
        type: 'Point',
        coordinates: coordinates
      };
    }
    
    user = new User(newUserFields);

    // Hash password and save user
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    await user.save();
    
    res.status(201).json({ msg: 'User registered successfully' });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});


// @route   POST /api/auth/login
// @desc    Authenticate user & get token
// @access  Public
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    const user = await User.findOne({ username });
    if (!user) {
      return res.status(400).json({ msg: 'Invalid Credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ msg: 'Invalid Credentials' });
    }

    const payload = {
      user: {
        id: user.id
      }
    };

    jwt.sign(
      payload,
      process.env.JWT_SECRET,
      { expiresIn: 3600 }, // Token expires in 1 hour
      (err, token) => {
        if (err) throw err;
        res.json({ token });
      }
    );
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});


module.exports = router;