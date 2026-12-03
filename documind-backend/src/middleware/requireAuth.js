const mongoose = require('mongoose');
const User = require('../models/User');
const { verifyToken } = require('../utils/token');

async function requireAuth(req, res, next) {
  const authorization = req.headers.authorization || '';
  if (!authorization.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  try {
    const claims = verifyToken(authorization.slice(7));
    if (!mongoose.Types.ObjectId.isValid(claims.sub)) {
      return res.status(401).json({ error: 'Invalid authentication token.' });
    }
    const user = await User.findById(claims.sub).select('_id email').lean();
    if (!user) return res.status(401).json({ error: 'Account no longer exists.' });
    req.user = { id: user._id.toString(), email: user.email };
    return next();
  } catch (_error) {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

module.exports = requireAuth;
