import express from 'express';
import multer from 'multer';
import mammoth from 'mammoth';
import officeParser from 'officeparser';
import { waitUntil } from '@vercel/functions';
import jwt from 'jsonwebtoken';
import { CaseStore } from '../models/CaseStore.js';
import { executePitchGraph } from '../graph/pitchvaneGraph.js';
import { parsePitchDetails } from '../agents/parsePitchDetails.js';

const JWT_SECRET = process.env.JWT_SECRET || 'pitchvane_enterprise_jwt_secret_key_2026_secure';

// Store uploaded files in memory (max 20MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

// Extracts authenticated userId safely across any standard JWT claim shape
function extractUserId(req) {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    if (!token) return null;
    const decoded = jwt.verify(token, JWT_SECRET);
    const id = decoded?.id || decoded?._id || decoded?.userId || decoded?.sub || null;
    return id ? String(id) : null;
  } catch {
    return null;
  }
}

// Extract plain text from PDF, DOCX, or PPTX buffers
async function extractTextFromBuffer(file) {
  const name = (file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (name.endsWith('.pdf') || mime === 'application/pdf') {
    const { PDFParse } = await import('pdf-parse');
    const parser = new PDFParse({ data: file.buffer });
    const data = await parser.getText();
    await parser.destroy();
    return data.text || '';
  }

  if (
    name.endsWith('.docx') ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    return result.value || '';
  }

  if (
    name.endsWith('.pptx') ||
    mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) {
    const text = await officeParser.parseOfficeAsync(file.buffer);
    return typeof text === 'string' ? text : String(text || '');
  }

  throw new Error('Unsupported file type. Please upload a .pdf, .docx, or .pptx file.');
}

export function createCaseRouter(io) {
  const router = express.Router();

  // Parse uploaded document(s) (PDF, DOCX, PPTX) while preserving line structure for pitch parsing
  router.post('/parse-document', upload.array('files', 5), async (req, res) => {
    try {
      const files = req.files && req.files.length > 0 ? req.files : req.file ? [req.file] : [];
      if (files.length === 0) {
        return res.status(400).json({ error: 'No file uploaded.' });
      }

      const extractedParts = [];
      for (const file of files) {
        const raw = await extractTextFromBuffer(file);
        const cleaned = raw
          .replace(/\r\n?/g, '\n')
          .replace(/[ \t]+/g, ' ')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
        if (cleaned.length > 0) {
          extractedParts.push(cleaned);
        }
      }

      const combinedText = extractedParts.join('\n\n').trim();
      if (combinedText.length < 10) {
        return res.status(400).json({
          error:
            'Could not extract readable text from the uploaded file(s). If it is a scanned image PDF, please paste the summary text directly.',
        });
      }

      res.json({
        text: combinedText,
        fileCount: files.length,
        filenames: files.map((f) => f.originalname),
        charCount: combinedText.length,
      });
    } catch (err) {
      console.error('Document parse error:', err);
      res.status(400).json({ error: err.message || 'Failed to parse document.' });
    }
  });

  // List Cases — strictly isolated to the authenticated user (never returns other users' cases)
  router.get('/', async (req, res) => {
    try {
      const userId = extractUserId(req);
      if (!userId) {
        return res.json({ cases: [] });
      }
      const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
      const cases = await CaseStore.findAllCases({ limit, userId });
      res.json({ cases });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Aggregate Stats — strictly isolated to the authenticated user
  router.get('/stats', async (req, res) => {
    try {
      const userId = extractUserId(req);
      if (!userId) {
        return res.json({ total: 0, done: 0, avgScore: null });
      }
      const cases = await CaseStore.findAllCases({ limit: 1000, userId });
      const total = cases.length;
      const done = cases.filter((c) => c.status === 'done').length;
      const scoredCases = cases.filter((c) => c.status === 'done' && c.verdict?.score != null);
      const avgScore =
        scoredCases.length > 0
          ? (scoredCases.reduce((sum, c) => sum + c.verdict.score, 0) / scoredCases.length).toFixed(1)
          : null;
      res.json({ total, done, avgScore });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Create Case & Launch Graph — attach userId + parsed pitch metadata immediately
  router.post('/', async (req, res) => {
    try {
      const { idea, startupName, sector, stage, targetRaise } = req.body;
      if (!idea || idea.trim().length < 10) {
        return res.status(400).json({ error: 'Pitch/idea must be at least 10 characters long.' });
      }

      const userId = extractUserId(req);
      const parsed = parsePitchDetails(idea);

      const newCase = await CaseStore.createCase({
        idea,
        userId,
        startupName: startupName || parsed.companyName,
        sector: sector || parsed.sector,
        stage: stage || parsed.stage,
        targetRaise: targetRaise || parsed.targetRaise,
      });
      const caseId = newCase._id.toString();

      // Trigger graph asynchronously; keep alive on Vercel via waitUntil
      const job = executePitchGraph(caseId, idea, io).catch((err) =>
        console.error(`Async execution failed for case ${caseId}:`, err)
      );

      if (process.env.VERCEL) {
        waitUntil(job);
      }

      res.status(202).json({ caseId, status: 'pending' });
    } catch (err) {
      console.error('Case creation error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // Get Case Status / Full Case — enforce ownership if case belongs to a user
  router.get('/:id', async (req, res) => {
    try {
      const userId = extractUserId(req);
      const caseItem = await CaseStore.findCaseById(req.params.id);
      if (!caseItem) return res.status(404).json({ error: 'Case not found' });

      if (caseItem.userId) {
        if (!userId) return res.status(401).json({ error: 'Authentication required' });
        if (String(caseItem.userId) !== userId) {
          return res.status(403).json({ error: 'Not authorized to view this case' });
        }
      }

      res.json(caseItem);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get Final Report Dossier — enforce ownership if case belongs to a user
  router.get('/:id/report', async (req, res) => {
    try {
      const userId = extractUserId(req);
      const caseItem = await CaseStore.findCaseById(req.params.id);
      if (!caseItem) return res.status(404).json({ error: 'Case not found' });

      if (caseItem.userId) {
        if (!userId) return res.status(401).json({ error: 'Authentication required' });
        if (String(caseItem.userId) !== userId) {
          return res.status(403).json({ error: 'Not authorized to view this report' });
        }
      }

      res.json({
        id: caseItem._id,
        idea: caseItem.idea,
        startupName: caseItem.startupName || null,
        sector: caseItem.sector || null,
        stage: caseItem.stage || null,
        targetRaise: caseItem.targetRaise || null,
        status: caseItem.status,
        findings: caseItem.findings,
        sources: caseItem.sources || [],
        debatePoints: caseItem.debatePoints,
        verdict: caseItem.verdict,
        metrics: caseItem.metrics,
        createdAt: caseItem.createdAt,
        updatedAt: caseItem.updatedAt,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Delete Case — strict atomic userId-scoped MongoDB Atlas + Memory Cache removal
  router.delete('/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const userId = extractUserId(req);
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required to delete a case' });
      }

      const existing = await CaseStore.findCaseById(id);
      if (!existing) {
        return res.status(404).json({ error: 'Case not found' });
      }

      if (existing.userId && String(existing.userId) !== userId) {
        return res.status(403).json({ error: 'Not authorized to delete this case' });
      }

      const { deleted, mongoDeleted } = await CaseStore.deleteCase(
        id,
        existing.userId ? userId : null
      );
      if (!deleted) {
        return res.status(500).json({ error: 'Failed to delete case from storage' });
      }

      console.log(`[CaseStore] Deleted case ${id} (mongoDeleted=${mongoDeleted})`);

      if (io) {
        io.to(id).emit('case_deleted', { caseId: id });
      }

      res.json({ success: true, id, mongoDeleted });
    } catch (err) {
      console.error('Case deletion error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}