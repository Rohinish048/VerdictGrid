import { useEffect, useState, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config';

const SOCKET_URL = API_BASE_URL;

const INITIAL_AGENT_STATES = {
  market: { status: 'idle', step: '', detail: '', finding: null },
  competitor: { status: 'idle', step: '', detail: '', finding: null },
  financial: { status: 'idle', step: '', detail: '', finding: null },
  risk: { status: 'idle', step: '', detail: '', finding: null },
};

function isRealVerdict(v) {
  return Boolean(v && typeof v === 'object' && (v.score != null || v.recommendation));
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

  useEffect(() => {
    caseIdRef.current = caseId;
  }, [caseId]);

  // 1. Create ONE persistent socket connection (never disconnects on caseId change)
  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      if (caseIdRef.current) {
        socket.emit('join:case', caseIdRef.current);
      }
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('agent:start', ({ agent }) => {
      setAgentStates((prev) => ({
        ...prev,
        [agent]: { ...prev[agent], status: 'running', step: 'Initializing' },
      }));
    });

    socket.on('agent:step', ({ agent, step, detail }) => {
      setAgentStates((prev) => ({
        ...prev,
        [agent]: { ...prev[agent], status: 'running', step, detail },
      }));
    });

    socket.on('agent:done', ({ agent, finding }) => {
      setAgentStates((prev) => ({
        ...prev,
        [agent]: { ...prev[agent], status: 'done', step: 'Completed', finding },
      }));
    });

    socket.on('synthesis:point', (point) => {
      setDebatePoints((prev) => {
        if (point?.topic && prev.some((p) => p.topic === point.topic)) {
          return prev;
        }
        return [...prev, point];
      });
    });

    socket.on('report:ready', ({ verdict: finalVerdict, report }) => {
      if (isRealVerdict(finalVerdict)) {
        setVerdict(finalVerdict);
      }
      if (report) setFullCaseData(report);
    });

    socket.on('case:error', ({ message }) => {
      setError(message);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // 2. Join room immediately on the already-open socket + hydrate saved state on F5/mount
  useEffect(() => {
    if (!caseId) return;

    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit('join:case', caseId);
    }

    let cancelled = false;
    const hydrateCase = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_BASE_URL}/api/cases/${caseId}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok || cancelled) return;

        const data = await res.json();
        const doc = data.case || data;
        if (!doc || cancelled) return;

        // Guard against stale responses from a previous case
        const docId = doc._id || doc.id;
        if (docId && docId !== caseId) return;

        setFullCaseData((prev) => prev || doc);

        // Hydrate any agent findings already saved in MongoDB
        const findings = doc.findings || {};
        setAgentStates((prev) => {
          const next = { ...prev };
          for (const key of ['market', 'competitor', 'financial', 'risk']) {
            if (findings[key] && !next[key]?.finding) {
              next[key] = {
                ...next[key],
                status: 'done',
                step: 'Completed',
                finding: findings[key],
              };
            }
          }
          return next;
        });

        if (Array.isArray(doc.debatePoints) && doc.debatePoints.length > 0) {
          setDebatePoints((prev) => (prev.length > 0 ? prev : doc.debatePoints));
        }

        if (isRealVerdict(doc.verdict)) {
          setVerdict((prev) => prev || doc.verdict);
        }
      } catch (err) {
        console.warn('[useCaseSocket] Hydration failed:', err.message);
      }
    };

    hydrateCase();

    return () => {
      cancelled = true;
    };
  }, [caseId]);

  const resetState = useCallback(() => {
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
    resetState,
  };
}