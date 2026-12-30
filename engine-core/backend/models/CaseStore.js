import mongoose from 'mongoose';
import Case from './Case.js';

// In-Memory Storage Cache fallback for offline / disconnected modes
const memoryStore = new Map();

function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id) && !id.startsWith('case_');
}

function normalizeUserId(userId) {
  if (userId === null || userId === undefined || userId === '') return null;
  return String(userId);
}

function mergeDotNotation(target, updateData) {
  const result = { ...target };

  for (const [key, value] of Object.entries(updateData || {})) {
    if (key.includes('.')) {
      const parts = key.split('.');
      let cursor = result;
      for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        cursor[part] = cursor[part] && typeof cursor[part] === 'object' ? { ...cursor[part] } : {};
        cursor = cursor[part];
      }
      cursor[parts[parts.length - 1]] = value;
    } else {
      result[key] = value;
    }
  }

  return result;
}

export const CaseStore = {
  async createCase(data) {
    const normalizedData = {
      ...data,
      userId: normalizeUserId(data.userId),
    };

    if (mongoose.connection.readyState === 1) {
      try {
        const doc = await Case.create(normalizedData);
        const obj = doc.toObject();
        obj._id = doc._id.toString();
        memoryStore.set(obj._id, obj);
        return obj;
      } catch (err) {
        console.warn('[CaseStore] MongoDB create failed, using memory cache:', err.message);
      }
    }

    const id = 'case_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const newRecord = {
      _id: id,
      userId: normalizedData.userId,
      idea: normalizedData.idea,
      startupName: normalizedData.startupName || null,
      sector: normalizedData.sector || null,
      stage: normalizedData.stage || null,
      targetRaise: normalizedData.targetRaise || null,
      score: null,
      status: 'pending',
      findings: {
        market: { finding: '', confidence: 'medium', evidence: [], verdictTag: 'Pending', traceability: 'unverified', sources: [] },
        competitor: { finding: '', confidence: 'medium', evidence: [], verdictTag: 'Pending', traceability: 'unverified', sources: [] },
        financial: { finding: '', confidence: 'medium', evidence: [], verdictTag: 'Pending', traceability: 'unverified', sources: [] },
        risk: { finding: '', confidence: 'medium', evidence: [], verdictTag: 'Pending', traceability: 'unverified', sources: [] },
      },
      sources: [],
      debatePoints: [],
      verdict: null,
      metrics: { latencyMs: 0, sourcesCount: 0 },
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    memoryStore.set(id, newRecord);
    return newRecord;
  },

  async updateCase(id, updateData) {
    let updatedObj = null;

    if (mongoose.connection.readyState === 1 && isValidObjectId(id)) {
      try {
        const doc = await Case.findByIdAndUpdate(
          id,
          { $set: updateData },
          { returnDocument: 'after' }
        );
        if (doc) {
          updatedObj = doc.toObject();
          updatedObj._id = doc._id.toString();
        }
      } catch (err) {
        console.warn('[CaseStore] MongoDB update failed, fallback to memory:', err.message);
      }
    }

    if (updatedObj) {
      memoryStore.set(id, updatedObj);
      return updatedObj;
    }

    const existing = memoryStore.get(id) || { _id: id };
    const merged = {
      ...mergeDotNotation(existing, updateData),
      updatedAt: new Date(),
    };
    memoryStore.set(id, merged);
    return merged;
  },

  async findCaseById(id, userId = null) {
    const ownerId = normalizeUserId(userId);

    if (mongoose.connection.readyState === 1 && isValidObjectId(id)) {
      try {
        const query = ownerId ? { _id: id, userId: ownerId } : { _id: id };
        const doc = await Case.findOne(query);
        if (doc) {
          const obj = doc.toObject();
          obj._id = doc._id.toString();
          return obj;
        }
        return null;
      } catch (err) {
        console.warn('[CaseStore] MongoDB findById failed:', err.message);
      }
    }

    const cached = memoryStore.get(id) || null;
    if (!cached) return null;
    if (ownerId && normalizeUserId(cached.userId) !== ownerId) return null;
    return cached;
  },

  async findAllCases({ limit = 50, userId = null } = {}) {
    const ownerId = normalizeUserId(userId);

    if (mongoose.connection.readyState === 1) {
      try {
        const query = ownerId ? { userId: ownerId } : {};
        const docs = await Case.find(query).sort({ createdAt: -1 }).limit(limit).lean();
        return docs.map((d) => ({ ...d, _id: d._id.toString() }));
      } catch (err) {
        console.warn('[CaseStore] MongoDB findAll failed, using memory cache:', err.message);
      }
    }

    let all = Array.from(memoryStore.values());
    if (ownerId) all = all.filter((c) => normalizeUserId(c.userId) === ownerId);
    all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return all.slice(0, limit);
  },

  async deleteCase(id, userId = null) {
    const dbConnected = mongoose.connection.readyState === 1;
    const ownerId = normalizeUserId(userId);
    let mongoDeleted = false;

    if (dbConnected && isValidObjectId(id)) {
      // Atomic ownership-enforced delete in MongoDB — do NOT swallow Atlas errors
      const query = ownerId ? { _id: id, userId: ownerId } : { _id: id };
      const result = await Case.findOneAndDelete(query);
      mongoDeleted = Boolean(result);
    }

    let memDeleted = false;
    const cached = memoryStore.get(id);
    if (cached && (!ownerId || normalizeUserId(cached.userId) === ownerId)) {
      memDeleted = memoryStore.delete(id);
    }

    return {
      deleted: mongoDeleted || memDeleted,
      mongoDeleted,
      memDeleted,
    };
  },

  async deleteCasesByUserId(userId) {
    const ownerId = normalizeUserId(userId);
    if (!ownerId) return { deletedCount: 0 };

    let mongoDeletedCount = 0;
    if (mongoose.connection.readyState === 1) {
      const result = await Case.deleteMany({ userId: ownerId });
      mongoDeletedCount = result?.deletedCount || 0;
    }

    let memDeletedCount = 0;
    for (const [id, c] of memoryStore.entries()) {
      if (normalizeUserId(c.userId) === ownerId) {
        memoryStore.delete(id);
        memDeletedCount += 1;
      }
    }

    return {
      deletedCount: Math.max(mongoDeletedCount, memDeletedCount),
      mongoDeletedCount,
      memDeletedCount,
    };
  },
};