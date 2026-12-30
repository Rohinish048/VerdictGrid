import { CaseStore } from '../models/CaseStore.js';
import express from 'express';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { UserStore } from '../models/UserStore.js';
import { generateToken, authenticateToken } from '../middleware/auth.js';

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID || undefined);

function sanitizeUser(user) {
  if (!user) return null;
  const plain = typeof user.toObject === 'function' ? user.toObject() : user;
  const { password, ...safeUser } = plain;
  return safeUser;
}

function normalizeEmail(email = '') {
  return String(email).toLowerCase().trim();
}

export function createAuthRouter() {
  const router = express.Router();

  // POST /api/auth/register - Institutional User Registration
  router.post('/register', async (req, res) => {
    try {
      const { name, email, password, organization, role } = req.body;
      const cleanEmail = normalizeEmail(email);

      if (!name?.trim() || !cleanEmail || !password) {
        return res.status(400).json({ error: 'Name, email, and password are required.' });
      }

      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      }

      const existing = await UserStore.findByEmail(cleanEmail);
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const user = await UserStore.createUser({
        name: name.trim(),
        email: cleanEmail,
        password: hashedPassword,
        organization: (organization || '').trim() || 'Institutional Syndicate',
        role: role || 'General Partner',
      });

      const safeUser = sanitizeUser(user);
      const token = generateToken(safeUser);

      return res.status(201).json({
        message: 'Account successfully registered.',
        token,
        user: safeUser,
      });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      }
      console.error('[Auth] Registration error:', err);
      return res.status(500).json({ error: 'Internal server error during registration.' });
    }
  });

  // POST /api/auth/login - Email & Password Sign In
  router.post('/login', async (req, res) => {
    try {
      const { email, password } = req.body;
      const cleanEmail = normalizeEmail(email);

      if (!cleanEmail || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const user = await UserStore.findByEmail(cleanEmail);
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      if (!user.password) {
        return res.status(400).json({
          error: 'This account was created with Google Sign-In. Please sign in using Google.',
        });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const safeUser = sanitizeUser(user);
      const token = generateToken(safeUser);

      return res.json({
        message: 'Successfully authenticated.',
        token,
        user: safeUser,
      });
    } catch (err) {
      console.error('[Auth] Login error:', err);
      return res.status(500).json({ error: 'Internal server error during authentication.' });
    }
  });

  // POST /api/auth/google - Google OAuth Verification & Sign In / Sign Up
  router.post('/google', async (req, res) => {
    try {
      const { credential } = req.body;

      if (!credential) {
        return res.status(400).json({ error: 'Google credential token is missing.' });
      }

      let payload = null;
      try {
        const ticket = await googleClient.verifyIdToken({
          idToken: credential,
          audience: process.env.GOOGLE_CLIENT_ID || undefined,
        });
        payload = ticket.getPayload();
      } catch (verifyErr) {
        console.warn('[Auth] Failed to verify Google token locally:', verifyErr.message);
      }

      if (!payload || !payload.email) {
        return res.status(400).json({ error: 'Invalid Google credential token.' });
      }

      const isEmailVerified = payload.email_verified === true || payload.email_verified === 'true';
      if (!isEmailVerified) {
        return res.status(400).json({ error: 'Google account email is not verified.' });
      }

      if (process.env.GOOGLE_CLIENT_ID && payload.aud !== process.env.GOOGLE_CLIENT_ID) {
        return res.status(401).json({ error: 'Google token audience mismatch.' });
      }

      const email = normalizeEmail(payload.email);
      let user = await UserStore.findByEmail(email);

      if (!user) {
        user = await UserStore.createUser({
          name: payload.name || payload.given_name || 'Verified Partner',
          email,
          googleId: payload.sub,
          avatar: payload.picture || null,
          organization: 'Apex Syndicate',
          role: 'Investment Director',
        });
      } else if (!user.googleId || !user.avatar) {
        user = await UserStore.updateUser((user._id || user.id).toString(), {
          googleId: user.googleId || payload.sub,
          avatar: user.avatar || payload.picture || null,
        });
      }

      const safeUser = sanitizeUser(user);
      const token = generateToken(safeUser);

      return res.json({
        message: 'Google authentication successful.',
        token,
        user: safeUser,
      });
    } catch (err) {
      console.error('[Auth] Google auth error:', err);
      return res.status(500).json({ error: 'Internal server error during Google authentication.' });
    }
  });

  // GET /api/auth/me - Fetch currently authenticated user session
  router.get('/me', authenticateToken, (req, res) => {
    return res.json({
      authenticated: true,
      user: sanitizeUser(req.user),
    });
  });

  // PATCH /api/auth/profile - Update currently authenticated user profile
  router.patch('/profile', authenticateToken, async (req, res) => {
    try {
      const { name, organization, role } = req.body;

      if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Full name cannot be empty.' });
      }

      const userId = (req.user._id || req.user.id || '').toString();
      if (!userId) {
        return res.status(401).json({ error: 'Invalid user session.' });
      }

      const updatedUser = await UserStore.updateUser(userId, {
        name: name.trim(),
        organization:
          typeof organization === 'string'
            ? organization.trim()
            : (req.user.organization || ''),
        role: role || req.user.role || 'General Partner',
      });

      if (!updatedUser) {
        return res.status(404).json({ error: 'User not found.' });
      }

      const safeUser = sanitizeUser(updatedUser);
      const token = generateToken(safeUser);

      return res.json({
        message: 'Profile updated successfully.',
        token,
        user: safeUser,
      });
    } catch (err) {
      console.error('[Auth] Profile update error:', err);
      return res.status(500).json({ error: 'Internal server error while updating profile.' });
    }
  });

  // DELETE /api/auth/profile - Permanently delete user account and all associated cases
  router.delete('/profile', authenticateToken, async (req, res) => {
    try {
      const userId = (req.user._id || req.user.id || '').toString();
      if (!userId) {
        return res.status(401).json({ error: 'Invalid user session.' });
      }

      const { deletedCount } = await CaseStore.deleteCasesByUserId(userId);
      const { deleted } = await UserStore.deleteUser(userId);

      if (!deleted) {
        return res.status(404).json({ error: 'User account not found.' });
      }

      console.log(`[Auth] Permanently deleted user ${userId} and ${deletedCount} associated case(s).`);

      return res.json({
        success: true,
        message: 'Account and all associated cases permanently deleted.',
        deletedCasesCount: deletedCount,
      });
    } catch (err) {
      console.error('[Auth] Account deletion error:', err);
      return res.status(500).json({ error: 'Internal server error while deleting account.' });
    }
  });

  return router;
}