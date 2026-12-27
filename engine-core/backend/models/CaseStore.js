import mongoose from 'mongoose';
import Case from './Case.js';

// In-Memory Storage Cache fallback for offline / disconnected modes
const memoryStore = new Map();

function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id) && !id.startsWith('case_');
}

export const CaseStore = {
  async createCase(data) {
    if (mongoose.connection.readyState === 1) {
      try {
        const doc = await Case.create(data);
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
      userId: data.userId || null,
      idea: data.idea,
      startupName: data.startupName || null,
      sector: data.sector || null,
      stage: data.stage || null,
      targetRaise: data.targetRaise || null,
      status: 'pending',
      findings: {
        market: { finding: '', confidence: 'medium', evidence: [], verdictTag: 'Pending' },
        competitor: { finding: '', confidence: 'medium', evidence: [], verdictTag: 'Pending' },
        financial: { finding: '', confidence: 'medium', evidence: [], verdictTag: 'Pending' },
        risk: { finding: '', confidence: 'medium', evidence: [], verdictTag: 'Pending' },
      },
      debatePoints: [],
      verdict: null,
      metrics: { latencyMs: 0 },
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
        const doc = await Case.findByIdAndUpdate(id, updateData, { returnDocument: 'after' });
        if (doc) {
          updatedObj = doc.toObject();
          updatedObj._id = doc._id.toString();
        }
      } catch (err) {
        console.warn('[CaseStore] MongoDB update failed, fallback to memory:', err.message);
      }
    }

    const existing = memoryStore.get(id) || { _id: id };
    const merged = {
      ...existing,
      ...updateData,
      updatedAt: new Date(),
    };
    memoryStore.set(id, merged);
    return updatedObj || merged;
  },

  async findCaseById(id) {
    if (mongoose.connection.readyState === 1 && isValidObjectId(id)) {
      try {
        const doc = await Case.findById(id);
        if (doc) {
          const obj = doc.toObject();
          obj._id = doc._id.toString();
          return obj;
        }
      } catch (err) {
        console.warn('[CaseStore] MongoDB findById failed:', err.message);
      }
    }
    return memoryStore.get(id) || null;
  },

  async findAllCases({ limit = 50, userId = null } = {}) {
    if (mongoose.connection.readyState === 1) {
      try {
        const query = userId ? { userId } : {};
        const docs = await Case.find(query).sort({ createdAt: -1 }).limit(limit).lean();
        return docs.map((d) => ({ ...d, _id: d._id.toString() }));
      } catch (err) {
        console.warn('[CaseStore] MongoDB findAll failed, using memory cache:', err.message);
      }
    }
    let all = Array.from(memoryStore.values());
    if (userId) all = all.filter((c) => c.userId === userId);
    all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return all.slice(0, limit);
  },

  async deleteCase(id) {
    const dbConnected = mongoose.connection.readyState === 1;
    let mongoDeleted = false;

    if (dbConnected && isValidObjectId(id)) {
      // Do NOT swallow MongoDB errors here — let the route return 500 if Atlas fails
      const result = await Case.findByIdAndDelete(id);
      mongoDeleted = Boolean(result);
    }

    const memDeleted = memoryStore.delete(id);

    return {
      deleted: mongoDeleted || memDeleted,
      mongoDeleted,
      memDeleted,
    };
  },
};