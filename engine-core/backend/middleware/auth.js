import jwt from 'jsonwebtoken';
import { UserStore } from '../models/UserStore.js';

const JWT_SECRET =
  process.env.JWT_SECRET ||
  (process.env.NODE_ENV === 'production'
    ? null
    : 'pitchvane_dev_jwt_secret_key_change_in_prod');

if (!JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET environment variable is missing in production.');
}

function sanitizeUser(user) {
  if (!user) return null;
  const plain = typeof user.toObject === 'function' ? user.toObject() : user;
  const { password, ...safeUser } = plain;
  return safeUser;
}

export async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No authentication token provided.' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return res.status(401).json({
      error: err.name === 'TokenExpiredError' ? 'Session expired. Please sign in again.' : 'Invalid authentication token.',
    });
  }

  if (!decoded?.id) {
    return res.status(401).json({ error: 'Invalid token payload.' });
  }

  try {
    const user = await UserStore.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ error: 'Invalid or expired session. User not found.' });
    }

    req.user = sanitizeUser(user);
    next();
  } catch (dbErr) {
    console.error('[Auth Middleware] Database lookup error:', dbErr);
    return res.status(503).json({ error: 'Temporary authentication service error. Please retry.' });
  }
}

export function generateToken(user) {
  return jwt.sign(
    {
      id: (user._id || user.id)?.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      organization: user.organization,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}