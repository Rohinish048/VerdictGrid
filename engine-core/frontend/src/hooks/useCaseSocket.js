import { useEffect, useState, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config';

const SOCKET_URL = API_BASE_URL;
const MAX_CONSECUTIVE_ERRORS = 10;

const INITIAL_AGENT_STATES = {
  market: { status: 'idle', step: '', detail: '', finding: null },
  competitor: { status: 'idle', step: '', detail: '', finding: null },
  financial: { status: 'idle', step: '', detail: '', finding: null },
  risk: { status: 'idle', step: '', detail: '', finding: null },
};

const RUNNING_AGENT_STATES = {
  market: { status: 'running', step: 'Initializing', detail: 'Sizing market & demand signals...', finding: null },
  competitor: { status: 'running', step: 'Initializing', detail: 'Mapping competitive landscape...', finding: null },
  financial: { status: 'running', step: 'Initializing', detail: 'Stress-testing unit economics...', finding: null },
  risk: { status: 'running', step: 'Initializing', detail: 'Red-teaming regulatory & execution risks...', finding: null },
};

function isRealVerdict(v) {
  return Boolean(v && typeof v === 'object' && (v.score != null || v.recommendation));
}

function hasRealText(f) {
  if (!f) return false;
  if (typeof f === 'string') return f.trim().length > 0;
  const t = f.finding ?? f.summary ?? f.analysis ?? f.output ?? '';
  return typeof t === 'string' && t.trim().length > 0;
}

export function useCaseSocket(caseId) {
  const [isConnected, setIsConnected] = useState(false);
  const [agentStates, setAgentStates] = useState(INITIAL_AGENT_STATES);
  const [debatePoints, setDebatePoints] = useState([]);
  const [verdict, setVerdict] = useState(null);
  const [fullCaseData, setFullCaseData] = useState(null);
  const [error, setError] = useState(null);

  const socketRef = useRef(null);
  const caseIdRef = useRef(caseId);
  const isDoneRef = useRef(false);
  const pendingStartRef = useRef(false);

  useEffect(() => {
    caseIdRef.current = caseId;
    isDoneRef.current = false;
  }, [caseId]);

  // 1. Connect Socket.IO only in local dev (Vercel serverless does not support WebSockets)
  useEffect(() => {
    if (!import.meta.env.DEV) return;

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    const isForCurrentCase = (payload) => {
      if (!caseIdRef.current) return false;
      if (!payload?.caseId) return false;
      return String(payload.caseId) === String(caseIdRef.current);
    };

    socket.on('connect', () => {
      setIsConnected(true);
      if (caseIdRef.current) {
        socket.emit('join:case', caseIdRef.current);
      }
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('agent:start', (payload) => {
      if (!isForCurrentCase(payload) || !payload?.agent) return;
      const { agent } = payload;
      setAgentStates((prev) => ({
        ...prev,
        [agent]: { ...prev[agent], status: 'running', step: 'Initializing' },
      }));
    });

    socket.on('agent:step', (payload) => {
      if (!isForCurrentCase(payload) || !payload?.agent) return;
      const { agent, step, detail } = payload;
      setAgentStates((prev) => ({
        ...prev,
        [agent]: { ...prev[agent], status: 'running', step, detail },
      }));
    });

    socket.on('agent:done', (payload) => {
      if (!isForCurrentCase(payload) || !payload?.agent) return;
      const { agent, finding } = payload;
      setAgentStates((prev) => ({
        ...prev,
        [agent]: { ...prev[agent], status: 'done', step: 'Completed', finding },
      }));
    });

    socket.on('synthesis:point', (point) => {
      if (!isForCurrentCase(point)) return;
      setDebatePoints((prev) => {
        if (point?.topic && prev.some((p) => p.topic === point.topic)) {
          return prev;
        }
        return [...prev, point];
      });
    });

    socket.on('report:ready', (payload) => {
      if (!isForCurrentCase(payload)) return;
      const { verdict: finalVerdict, report } = payload;

      if (report?.findings) {
        setAgentStates((prev) => {
          const next = { ...prev };
          for (const key of ['market', 'competitor', 'financial', 'risk']) {
            if (report.findings[key] && hasRealText(report.findings[key])) {
              next[key] = {
                ...next[key],
                status: 'done',
                step: 'Completed',
                finding: report.findings[key],
              };
            }
          }
          return next;
        });
      }

      if (Array.isArray(report?.debatePoints) && report.debatePoints.length > 0) {
        setDebatePoints(report.debatePoints);
      }

      if (isRealVerdict(finalVerdict)) {
        setVerdict(finalVerdict);
        isDoneRef.current = true;
      }

      if (report) setFullCaseData(report);
    });

    socket.on('case:error', (payload) => {
      if (!isForCurrentCase(payload)) return;
      setError(payload?.message || 'Analysis failed.');
      isDoneRef.current = true;
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // 2. Reset stale state on case switch, join room (dev), hydrate, and poll every 1.5s until done
  useEffect(() => {
    if (!caseId) {
      if (!pendingStartRef.current) {
        setAgentStates(INITIAL_AGENT_STATES);
        setDebatePoints([]);
        setVerdict(null);
        setFullCaseData(null);
        setError(null);
      }
      isDoneRef.current = false;
      return;
    }

    // Preserve RUNNING_AGENT_STATES if startPending() just fired before POST /api/cases returned caseId
    if (pendingStartRef.current) {
      pendingStartRef.current = false;
      setAgentStates((prev) => {
        const anyRunning = Object.values(prev).some((a) => a?.status === 'running' || a?.status === 'done');
        return anyRunning ? prev : RUNNING_AGENT_STATES;
      });
    } else {
      setAgentStates(INITIAL_AGENT_STATES);
    }

    setDebatePoints([]);
    setVerdict(null);
    setFullCaseData(null);
    setError(null);
    isDoneRef.current = false;

    const activeSocket = socketRef.current;
    if (activeSocket && activeSocket.connected) {
      activeSocket.emit('join:case', caseId);
    }

    let cancelled = false;
    let pollTimer = null;
    let consecutiveErrors = 0;
    const controller = new AbortController();

    const hydrateCase = async () => {
      if (isDoneRef.current || cancelled) return true;

      try {
        const token = localStorage.getItem('verdictgrid_auth_token') || localStorage.getItem('token');
        const res = await fetch(`${API_BASE_URL}/api/cases/${caseId}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: 'no-store',
          signal: controller.signal,
        });

        if (cancelled) return true;

        // Stop polling on permanent errors (deleted / unauthorized / missing)
        if (res.status === 404 || res.status === 401 || res.status === 403) {
          setError(res.status === 404 ? 'Case not found.' : 'Not authorized to view this case.');
          isDoneRef.current = true;
          return true;
        }

        if (!res.ok) {
          consecutiveErrors += 1;
          if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
            setError(`Unable to fetch case status (${res.status}). Please refresh.`);
            isDoneRef.current = true;
            return true;
          }
          return false;
        }

        consecutiveErrors = 0;
        const data = await res.json();
        const doc = data.case || data;
        if (!doc || cancelled) return false;

        const docId = doc._id || doc.id;
        if (docId && String(docId) !== String(caseId)) return false;

        setFullCaseData(doc);

        const findings = doc.findings || {};
        const isJobRunning = doc.status === 'pending' || doc.status === 'running';

        setAgentStates((prev) => {
          const next = { ...prev };
          for (const key of ['market', 'competitor', 'financial', 'risk']) {
            if (findings[key] && hasRealText(findings[key])) {
              next[key] = {
                ...next[key],
                status: 'done',
                step: 'Completed',
                finding: findings[key],
              };
            } else if (isJobRunning && next[key]?.status !== 'done') {
              next[key] = {
                ...next[key],
                status: 'running',
                step: next[key]?.step || 'Analyzing',
                detail: next[key]?.detail || 'Synthesizing market & diligence data...',
              };
            }
          }
          return next;
        });

        if (Array.isArray(doc.debatePoints) && doc.debatePoints.length > 0) {
          setDebatePoints((prev) =>
            doc.status === 'done' || doc.debatePoints.length >= prev.length
              ? doc.debatePoints
              : prev
          );
        }

        if (isRealVerdict(doc.verdict)) {
          setVerdict(doc.verdict);
          isDoneRef.current = true;
          return true;
        }

        if (doc.status === 'done') {
          isDoneRef.current = true;
          return true;
        }

        if (doc.status === 'error' || doc.status === 'failed') {
          setError(doc.error || 'Analysis failed.');
          isDoneRef.current = true;
          return true;
        }
      } catch (err) {
        if (err.name === 'AbortError' || cancelled) return true;
        consecutiveErrors += 1;
        console.warn('[useCaseSocket] Hydration failed:', err.message);
        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          setError('Lost connection while polling analysis status. Please refresh.');
          isDoneRef.current = true;
          return true;
        }
      }
      return false;
    };

    const runPoll = async () => {
      const done = await hydrateCase();
      if (!done && !cancelled && !isDoneRef.current) {
        pollTimer = setTimeout(runPoll, 1500);
      }
    };

    runPoll();

    return () => {
      cancelled = true;
      controller.abort();
      if (pollTimer) clearTimeout(pollTimer);
      if (activeSocket && activeSocket.connected) {
        activeSocket.emit('leave:case', caseId);
      }
    };
  }, [caseId]);

  const startPending = useCallback(() => {
    pendingStartRef.current = true;
    isDoneRef.current = false;
    setAgentStates(RUNNING_AGENT_STATES);
    setDebatePoints([]);
    setVerdict(null);
    setFullCaseData(null);
    setError(null);
  }, []);

  const resetState = useCallback(() => {
    pendingStartRef.current = false;
    isDoneRef.current = false;
    setAgentStates(INITIAL_AGENT_STATES);
    setDebatePoints([]);
    setVerdict(null);
    setFullCaseData(null);
    setError(null);
  }, []);

  return {
    isConnected,
    agentStates,
    debatePoints,
    verdict,
    fullCaseData,
    error,
    startPending,
    resetState,
  };
}