const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token || token.length > 4096) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'documind',
      audience: 'documind-api',
    });
    const user = await User.findById(claims.sub).select('_id name email').lean();
    if (!user) return res.status(401).json({ error: 'Invalid or expired session.' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session.' });
  }
}

module.exports = { requireAuth };
