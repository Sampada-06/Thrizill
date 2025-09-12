// middleware/auth.js

const jwt = require('jsonwebtoken');

module.exports = function(req, res, next) {
  // 1. Get token from the request header
  const token = req.header('x-auth-token');

  // 2. Check if there's no token
  if (!token) {
    return res.status(401).json({ msg: 'No token, authorization denied' });
  }

  // 3. If there is a token, verify it
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 4. If token is valid, add the user payload to the request object
    req.user = decoded.user;

    // 5. Call next() to proceed to the next function (our main API logic)
    next();
  } catch (err) {
    res.status(401).json({ msg: 'Token is not valid' });
  }
};