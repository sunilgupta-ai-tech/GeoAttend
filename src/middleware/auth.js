const jwt = require('jsonwebtoken');
const config = require('../config');
const store = require('../data/store');

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Login required' });
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = store.db.users.find((u) => u.id === payload.sub);
    if (!user || user.status !== 'approved') return res.status(401).json({ error: 'User not approved' });
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Not allowed for your role' });
    return next();
  };
}

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

function publicUser(u) {
  const { ...rest } = u;
  return rest;
}

module.exports = { requireAuth, requireRole, signToken, publicUser };
