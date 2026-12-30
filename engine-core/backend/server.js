import 'dotenv/config';

if (typeof globalThis.DOMMatrix === 'undefined') {
  globalThis.DOMMatrix = class DOMMatrix {};
}

import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { connectDB, getDBStatus } from './config/db.js';
import { createCaseRouter } from './routes/cases.js';
import { createAuthRouter } from './routes/auth.js';

const app = express();
const server = http.createServer(app);

const allowedOrigins = [
  'http://localhost:5173',
  'https://pitch-vane.vercel.app',
  'https://verdictgrid-ai.vercel.app',
];

const corsOptions = {
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
};

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    credentials: true,
  },
});

app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));

// Socket.io Room Subscription
io.on('connection', (socket) => {
  socket.on('join:case', (caseId) => {
    if (!caseId || typeof caseId !== 'string') return;
    socket.join(caseId);
    console.log(`[Socket] ${socket.id} joined case room: ${caseId}`);
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'VerdictGrid Multi-Agent Backend',
    version: '2.4.0',
    dbConnected: getDBStatus(),
    timestamp: new Date(),
  });
});

// Deduplicate concurrent cold-start DB connections on serverless hosts
let dbConnectPromise = null;
async function ensureDBConnected() {
  if (getDBStatus() || !process.env.MONGODB_URI) return;
  if (!dbConnectPromise) {
    dbConnectPromise = connectDB().finally(() => {
      dbConnectPromise = null;
    });
  }
  await dbConnectPromise;
}

app.use(async (req, res, next) => {
  try {
    await ensureDBConnected();
    next();
  } catch (err) {
    console.error('MongoDB connection error:', err);
    res.status(500).json({ error: 'Database connection failed' });
  }
});

// API Routes
app.use('/api/auth', createAuthRouter());
app.use('/api/cases', createCaseRouter(io));

const PORT = process.env.PORT || 5000;

if (!process.env.VERCEL) {
  async function startServer() {
    await ensureDBConnected();
    server.listen(PORT, () => {
      console.log(`🚀 VerdictGrid Backend listening on http://localhost:${PORT}`);
    });
  }
  startServer();
}

export default app;