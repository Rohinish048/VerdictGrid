import mongoose from 'mongoose';
import User from './User.js';

// In-Memory Storage Cache fallback for offline / disconnected DB modes
const userMemoryStore = new Map();

function isValidUserId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id) && !id.startsWith('usr_');
}

export const UserStore = {
  async findByEmail(email) {
    const normalizedEmail = (email || '').toLowerCase().trim();
    if (mongoose.connection.readyState === 1) {
      try {
        const doc = await User.findOne({ email: normalizedEmail });
        if (doc) {
          const obj = doc.toObject();
          obj._id = doc._id.toString();
          return obj;
        }
      } catch (err) {
        console.warn('[UserStore] MongoDB findByEmail failed, checking memory:', err.message);
      }
    }
    for (const u of userMemoryStore.values()) {
      if (u.email && u.email.toLowerCase() === normalizedEmail) {
        return u;
      }
    }
    return null;
  },

  async findById(id) {
    const strId = id ? String(id) : '';
    if (mongoose.connection.readyState === 1 && isValidUserId(strId)) {
      try {
        const doc = await User.findById(strId).select('-password');
        if (doc) {
          const obj = doc.toObject();
          obj._id = doc._id.toString();
          return obj;
        }
      } catch (err) {
        console.warn('[UserStore] MongoDB findById failed:', err.message);
      }
    }
    const memUser = userMemoryStore.get(strId);
    if (memUser) {
      const { password, ...safeUser } = memUser;
      return safeUser;
    }
    return null;
  },

  async createUser(userData) {
    const normalizedEmail = (userData.email || '').toLowerCase().trim();
    if (mongoose.connection.readyState === 1) {
      try {
        const doc = await User.create({
          ...userData,
          email: normalizedEmail,
        });
        const obj = doc.toObject();
        obj._id = doc._id.toString();
        userMemoryStore.set(obj._id, obj);
        return obj;
      } catch (err) {
        // Never fall back to memory on duplicate email — let auth route handle 409/conflict
        if (err.code === 11000) {
          throw err;
        }
        console.warn('[UserStore] MongoDB createUser failed, fallback to memory:', err.message);
      }
    }

    // Prevent duplicate email in memory-only mode as well
    for (const u of userMemoryStore.values()) {
      if (u.email && u.email.toLowerCase() === normalizedEmail) {
        const dupErr = new Error('Duplicate email');
        dupErr.code = 11000;
        throw dupErr;
      }
    }

    const id = 'usr_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const newRecord = {
      _id: id,
      name: userData.name,
      email: normalizedEmail,
      password: userData.password || null,
      organization: userData.organization || 'Institutional Syndicate',
      role: userData.role || 'General Partner',
      googleId: userData.googleId || null,
      avatar: userData.avatar || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    userMemoryStore.set(id, newRecord);
    return newRecord;
  },

  async updateUser(id, updateData) {
    const strId = id ? String(id) : '';
    let updatedObj = null;

    if (mongoose.connection.readyState === 1 && isValidUserId(strId)) {
      try {
        const doc = await User.findByIdAndUpdate(
          strId,
          { $set: updateData },
          { returnDocument: 'after', runValidators: true }
        ).select('-password');
        if (doc) {
          updatedObj = doc.toObject();
          updatedObj._id = doc._id.toString();
        }
      } catch (err) {
        console.warn('[UserStore] MongoDB updateUser failed:', err.message);
      }
    }

    if (updatedObj) {
      userMemoryStore.set(strId, updatedObj);
      return updatedObj;
    }

    const existing = userMemoryStore.get(strId);
    if (!existing) return null;

    const merged = {
      ...existing,
      ...updateData,
      updatedAt: new Date(),
    };
    userMemoryStore.set(strId, merged);
    const { password, ...safeUser } = merged;
    return safeUser;
  },

  async deleteUser(id) {
    const strId = id ? String(id) : '';
    if (!strId) return { deleted: false, mongoDeleted: false, memDeleted: false };

    let mongoDeleted = false;
    if (mongoose.connection.readyState === 1 && isValidUserId(strId)) {
      const result = await User.findByIdAndDelete(strId);
      mongoDeleted = Boolean(result);
    }

    const memDeleted = userMemoryStore.delete(strId);
    return {
      deleted: mongoDeleted || memDeleted,
      mongoDeleted,
      memDeleted,
    };
  },
};