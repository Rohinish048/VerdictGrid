import { useState, useEffect, useCallback, useRef } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation, useParams } from 'react-router-dom';
import { Header } from './components/Header.jsx';
import { Footer } from './components/Footer.jsx';
import { AuthModal } from './components/AuthModal.jsx';
import { HomeView } from './views/HomeView.jsx';
import { AuthView } from './views/AuthView.jsx';
import { WarRoomView } from './views/WarRoomView.jsx';
import { DealFlowView } from './views/DealFlowView.jsx';
import { DossiersView } from './views/DossiersView.jsx';
import { CompareView, DEMO_DEAL } from './views/CompareView.jsx';
import { ProfileView } from './views/ProfileView.jsx';
import { useCaseSocket } from './hooks/useCaseSocket.js';
import { useAuth } from './context/AuthContext.jsx';
import { useTheme } from './context/ThemeContext.jsx';
import { Loader2 } from 'lucide-react';
import { API_BASE_URL } from './config';

const ACTIVE_CASE_ID_KEY = 'verdictgrid_active_case_id';
const ACTIVE_CASE_IDEA_KEY = 'verdictgrid_active_case_idea';

const TAB_TO_PATH = {
  home: '/',
  auth: '/auth',
  warroom: '/warroom',
  dealflow: '/dealflow',
  dossiers: '/dossiers',
  compare: '/compare',
  profile: '/profile',
};

function getActiveTabFromPath(pathname) {
  if (pathname === '/') return 'home';
  const segment = pathname.split('/')[1];
  return TAB_TO_PATH[segment] ? segment : 'home';
}

function getCasesCacheKey(userId) {
  return userId ? `verdictgrid_completed_cases_${userId}` : null;
}

function parseCompanyName(idea = '') {
  if (!idea) return 'Startup Case';
  const explicitMatch = idea.match(/(?:Company|Startup|Name):\s*([^\n\r,]+)/i);
  if (explicitMatch?.[1]) return explicitMatch[1].trim();
  const calledMatch = idea.match(/\b(?:called|named)\s+([A-Z][A-Za-z0-9.\s&-]{1,30}?)(?=[:.,\n]|$)/i);
  if (calledMatch?.[1]) return calledMatch[1].trim();
  const firstLine = idea.split('\n')[0].trim();
  if (firstLine.length > 3 && firstLine.length < 60 && !firstLine.includes('.')) return firstLine;
  return idea.slice(0, 40).trim();
}

function parseRaise(idea = '') {
  const stageParenRaise = idea.match(
    /(?:Pre[-\s]?Seed|Seed|Series\s+[A-D])\s*\(\s*([$₹€]\s*[0-9.,]+\s*(?:M|K|B|Cr|L|million|crore|lakhs?)?)/i
  );
  if (stageParenRaise?.[1]) return stageParenRaise[1].trim();

  const raisingMatch = idea.match(
    /rais(?:ing|e)\s+(?:[$₹€]|USD|INR|EUR)?\s*([0-9.,]+\s*(?:M|K|B|Cr|L|million|crore|lakhs?)?)/i
  );
  if (raisingMatch?.[0]) {
    return raisingMatch[0].replace(/rais(?:ing|e)\s+/i, '').trim();
  }
  const currencyMatch = idea.match(/(?:[$₹€]\s*[0-9.,]+\s*(?:M|K|B|Cr|L)?)/i);
  return currencyMatch ? currencyMatch[0].trim() : null;
}

function getCaseStatusAndBadge(score, recommendation = '') {
  const s = parseFloat(score) || 0;
  const r = String(recommendation || '').toLowerCase();

  let status = 'Diligence Complete';
  if (r.includes('pass') || s < 4.5) status = 'Passed';
  else if (r.includes('hold') || s < 6.0) status = 'Hold — Diligence';
  else if (r.includes('conditional') || s < 7.5) status = 'Conditional';
  else if (r.includes('invest') || s >= 7.5) status = 'Term Sheet Active';

  const badgeColor =
    s >= 7.5
      ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/40'
      : s >= 6.0
        ? 'bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/40'
        : 'bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/40';

  return { status, badgeColor };
}

function ProtectedRoute({ isAuthenticated, children }) {
  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }
  return children;
}

function DossiersRoute({
  selectedDeal,
  completedCases,
  onSelectDeal,
  currentAnalysis,
  onGoToDealFlow,
  onGoToCompare,
  onStartNew,
}) {
  const { caseId } = useParams();
  const matchedDeal = caseId
    ? caseId === DEMO_DEAL.id
      ? DEMO_DEAL
      : completedCases.find((c) => (c.id || c._id) === caseId) || selectedDeal
    : selectedDeal;

  useEffect(() => {
    if (caseId && matchedDeal && (matchedDeal.id || matchedDeal._id) !== (selectedDeal?.id || selectedDeal?._id)) {
      onSelectDeal(matchedDeal);
    }
  }, [caseId, matchedDeal, selectedDeal, onSelectDeal]);

  return (
    <DossiersView
      selectedDeal={matchedDeal}
      completedCases={completedCases}
      onSelectDeal={onSelectDeal}
      currentAnalysis={currentAnalysis}
      onGoToDealFlow={onGoToDealFlow}
      onGoToCompare={onGoToCompare}
      onStartNew={onStartNew}
    />
  );
}

export default function App() {
  const { isAuthenticated, isLoading, token, user } = useAuth();
  const currentUserId = user?._id || user?.id ? String(user._id || user.id) : null;
  useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const activeTab = getActiveTabFromPath(location.pathname);

  const [caseId, setCaseId] = useState(() => {
    try {
      return localStorage.getItem(ACTIVE_CASE_ID_KEY) || null;
    } catch {
      return null;
    }
  });
  const [currentCaseIdea, setCurrentCaseIdea] = useState(() => {
    try {
      return localStorage.getItem(ACTIVE_CASE_IDEA_KEY) || '';
    } catch {
      return '';
    }
  });
  const [selectedDeal, setSelectedDeal] = useState(null);
  const [completedCases, setCompletedCases] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [profileRefreshKey, setProfileRefreshKey] = useState(0);
  const [warRoomResetKey, setWarRoomResetKey] = useState(0);

  // Persist active War Room case across reloads
  useEffect(() => {
    try {
      if (caseId) {
        localStorage.setItem(ACTIVE_CASE_ID_KEY, caseId);
      } else {
        localStorage.removeItem(ACTIVE_CASE_ID_KEY);
      }
    } catch {
      // ignore
    }
  }, [caseId]);

  useEffect(() => {
    try {
      if (currentCaseIdea) {
        localStorage.setItem(ACTIVE_CASE_IDEA_KEY, currentCaseIdea);
      } else {
        localStorage.removeItem(ACTIVE_CASE_IDEA_KEY);
      }
    } catch {
      // ignore
    }
  }, [currentCaseIdea]);

  // Persist completedCases strictly under a user-scoped key (prevents cross-account bleed)
  useEffect(() => {
    const cacheKey = getCasesCacheKey(currentUserId);
    if (!isAuthenticated || !cacheKey) return;
    try {
      localStorage.setItem(cacheKey, JSON.stringify(completedCases));
    } catch (e) {
      console.error('Failed to save completed cases', e);
    }
  }, [completedCases, isAuthenticated, currentUserId]);

  // Load existing cases from MongoDB Atlas with AbortController + user-scoped cache hydration
  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated || !token || !currentUserId) {
      setCompletedCases([]);
      setSelectedDeal(null);
      return;
    }

    // Hydrate this user's own cached cases immediately for snappy rendering
    const cacheKey = getCasesCacheKey(currentUserId);
    try {
      const saved = cacheKey ? localStorage.getItem(cacheKey) : null;
      setCompletedCases(saved ? JSON.parse(saved) : []);
    } catch {
      setCompletedCases([]);
    }

    const controller = new AbortController();

    fetch(`${API_BASE_URL}/api/cases`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || controller.signal.aborted) return;
        const list = Array.isArray(data) ? data : data.cases || [];
        const normalized = list.map((c) => {
          const id = c.id || c._id;
          const agentStates =
            c.agentStates ||
            (c.findings
              ? Object.fromEntries(
                  ['market', 'competitor', 'financial', 'risk']
                    .filter((k) => Boolean(c.findings[k]?.finding))
                    .map((k) => [
                      k,
                      {
                        status: 'done',
                        finding: c.findings[k],
                      },
                    ])
                )
              : {});
          const rawScore = c.verdict?.score ?? c.score;
          const scoreStr = rawScore != null ? Number(rawScore).toFixed(1) : '0.0';
          const { status, badgeColor } = getCaseStatusAndBadge(scoreStr, c.verdict?.recommendation);

          return {
            ...c,
            id,
            name: c.startupName || c.name || parseCompanyName(c.idea),
            raise: c.targetRaise || c.raise || parseRaise(c.idea) || 'Not specified',
            score: scoreStr,
            status: c.status === 'done' ? status : c.status,
            badgeColor,
            agentStates,
          };
        });
        setCompletedCases(normalized);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.error('Failed to load cases from API:', err);
        }
      });

    return () => controller.abort();
  }, [isAuthenticated, isLoading, token, currentUserId]);

  const {
    isConnected,
    agentStates,
    debatePoints,
    verdict,
    fullCaseData,
    error: socketError,
    startPending,
    resetState,
  } = useCaseSocket(caseId);

  const [registeredCaseIds, setRegisteredCaseIds] = useState(() => new Set());
  const prevUserIdRef = useRef(null);

  // Wipe War Room state ONLY on actual logout or account switch (NOT on initial reload)
  useEffect(() => {
    if (isLoading) return;

    const prevUserId = prevUserIdRef.current;
    const didLogout = prevUserId !== null && !isAuthenticated;
    const didSwitchAccount =
      prevUserId !== null && currentUserId !== null && prevUserId !== currentUserId;

    if (didLogout || didSwitchAccount) {
      setCaseId(null);
      setCurrentCaseIdea('');
      setSelectedDeal(null);
      setFetchError(null);
      setRegisteredCaseIds(new Set());
      resetState();
      setWarRoomResetKey((k) => k + 1);
      try {
        localStorage.removeItem(ACTIVE_CASE_ID_KEY);
        localStorage.removeItem(ACTIVE_CASE_IDEA_KEY);
      } catch {
        // ignore
      }
    }

    prevUserIdRef.current = isAuthenticated ? currentUserId : null;
  }, [isAuthenticated, isLoading, currentUserId, resetState]);

  useEffect(() => {
    if (!verdict || !currentCaseIdea || !caseId || registeredCaseIds.has(caseId)) {
      return;
    }

    const scoreNum = verdict?.score != null ? Number(verdict.score).toFixed(1) : '0.0';
    const companyName = fullCaseData?.startupName || fullCaseData?.companyName || parseCompanyName(currentCaseIdea);
    const raise = fullCaseData?.targetRaise || fullCaseData?.raise || parseRaise(currentCaseIdea) || 'Not specified';
    const { status, badgeColor } = getCaseStatusAndBadge(scoreNum, verdict?.recommendation);

    const newCase = {
      id: caseId,
      _id: caseId,
      name: companyName,
      startupName: companyName,
      stage: fullCaseData?.stage || 'Seed / Series A',
      sector: fullCaseData?.sector || 'Technology & AI',
      score: scoreNum,
      raise,
      targetRaise: raise,
      syndicate: 'VerdictGrid AI Research',
      summary: currentCaseIdea.trim(),
      consensus: `${Object.values(agentStates).filter((a) => a?.status === 'done').length}/4 Agents Validated`,
      status,
      badgeColor,
      verdict,
      debatePoints,
      agentStates,
      sources: fullCaseData?.sources || [],
      idea: currentCaseIdea,
      fullCaseData,
    };

    setCompletedCases((prev) => [newCase, ...prev.filter((c) => (c.id || c._id) !== caseId)]);
    setRegisteredCaseIds((prev) => new Set([...prev, caseId]));
    setSelectedDeal(newCase);
    setProfileRefreshKey((k) => k + 1);
  }, [verdict, currentCaseIdea, caseId, registeredCaseIds, agentStates, debatePoints, fullCaseData]);

  const handleDeleteDeal = useCallback(async (id) => {
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${API_BASE_URL}/api/cases/${id}`, {
      method: 'DELETE',
      headers,
    });

    if (!res.ok && res.status !== 404) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || `Failed to delete case (${res.status})`);
    }

    setCompletedCases((prev) => prev.filter((c) => (c.id || c._id) !== id));
    setSelectedDeal((prev) => (prev && (prev.id || prev._id) === id ? null : prev));
    setRegisteredCaseIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });

    if (caseId === id) {
      setCaseId(null);
      setCurrentCaseIdea('');
      resetState();
      try {
        localStorage.removeItem(ACTIVE_CASE_ID_KEY);
        localStorage.removeItem(ACTIVE_CASE_IDEA_KEY);
      } catch {
        // ignore
      }
    }

    setProfileRefreshKey((k) => k + 1);
  }, [token, caseId, resetState]);

  const handleResetWarRoom = useCallback(() => {
    setCaseId(null);
    setCurrentCaseIdea('');
    setSelectedDeal(null);
    setFetchError(null);
    resetState();
    setWarRoomResetKey((k) => k + 1);
    try {
      localStorage.removeItem(ACTIVE_CASE_ID_KEY);
      localStorage.removeItem(ACTIVE_CASE_IDEA_KEY);
    } catch {
      // ignore
    }
  }, [resetState]);

  const handleTabChange = (tabId) => {
    const targetPath = TAB_TO_PATH[tabId] || '/';
    if (tabId === 'home' || tabId === 'auth') {
      navigate(targetPath);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!isAuthenticated) {
      navigate('/auth');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    navigate(targetPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartAnalysis = async (idea) => {
    setLoading(true);
    setFetchError(null);
    setCurrentCaseIdea(idea);
    startPending();

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${API_BASE_URL}/api/cases`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ idea }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.error || `Server returned error: ${response.statusText}`);
      }
      const data = await response.json();
      setCaseId(data.caseId);
    } catch (err) {
      console.error('Failed to initiate case:', err);
      resetState();
      setCaseId(null);
      setFetchError(err.message || `Could not connect to backend server at ${API_BASE_URL}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDeal = useCallback((deal) => {
    setSelectedDeal(deal);
    const id = deal?.id || deal?._id;
    if (id) {
      navigate(`/dossiers/${id}`);
    } else {
      navigate('/dossiers');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [navigate]);

  const handleViewInDealFlow = () => {
    navigate('/dealflow');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pendingCase =
    caseId && currentCaseIdea && !verdict && !registeredCaseIds.has(caseId)
      ? {
          id: caseId,
          name: fullCaseData?.startupName || fullCaseData?.companyName || parseCompanyName(currentCaseIdea),
          sector: fullCaseData?.sector || 'Analyzing...',
          idea: currentCaseIdea,
          agentStates,
          agentsDone: Object.values(agentStates || {}).filter((a) => a?.status === 'done').length,
        }
      : null;

  const currentAnalysis =
    verdict && currentCaseIdea
      ? {
          id: caseId || 'current',
          name: fullCaseData?.startupName || fullCaseData?.companyName || parseCompanyName(currentCaseIdea),
          sector: fullCaseData?.sector || 'Technology & AI',
          stage: fullCaseData?.stage || 'Seed / Series A',
          raise: fullCaseData?.targetRaise || fullCaseData?.raise || parseRaise(currentCaseIdea) || 'Not specified',
          targetRaise: fullCaseData?.targetRaise || fullCaseData?.raise || parseRaise(currentCaseIdea) || 'Not specified',
          score: verdict?.score != null ? Number(verdict.score).toFixed(1) : '0.0',
          verdict,
          debatePoints,
          agentStates,
          idea: currentCaseIdea,
          fullCaseData,
        }
      : null;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#030712] flex flex-col items-center justify-center text-slate-700 dark:text-slate-300">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600 dark:text-cyan-400 mb-4" />
        <p className="text-xs font-mono text-slate-500 dark:text-slate-400">Verifying session...</p>
      </div>
    );
  }

  return (
    <div className="bg-[#f8fafc] dark:bg-[#030712] text-[#090d16] dark:text-slate-100 font-sans antialiased min-h-screen flex flex-col justify-between selection:bg-indigo-600 dark:selection:bg-cyan-500 selection:text-white dark:selection:text-black relative overflow-x-hidden transition-colors duration-200">
      <Header
        activeTab={activeTab}
        onTabChange={handleTabChange}
        isConnected={isConnected}
      />

      {activeTab === 'home' ? (
        <main className="relative z-10 flex-grow w-full">
          <Routes>
            <Route
              path="/"
              element={
                <HomeView
                  onEnterWarRoom={() => handleTabChange('warroom')}
                  onExploreDossiers={() => {
                    setSelectedDeal(DEMO_DEAL);
                    navigate(`/dossiers/${DEMO_DEAL.id}`);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onOpenAuth={() => handleTabChange('auth')}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      ) : (
        <main className="relative z-10 flex-grow w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
          <Routes>
            <Route
              path="/auth"
              element={
                <AuthView
                  initialMode="signin"
                  onSuccess={() => {
                    navigate('/warroom');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              }
            />

            <Route
              path="/warroom"
              element={
                <ProtectedRoute isAuthenticated={isAuthenticated}>
                  <WarRoomView
                    key={currentUserId || 'anon'}
                    caseId={caseId}
                    resetKey={warRoomResetKey}
                    onResetWarRoom={handleResetWarRoom}
                    onStartAnalysis={handleStartAnalysis}
                    loading={loading}
                    fetchError={fetchError}
                    socketError={socketError}
                    agentStates={agentStates}
                    verdict={verdict}
                    debatePoints={debatePoints}
                    currentCaseIdea={currentCaseIdea}
                    fullCaseData={fullCaseData}
                    isConnected={isConnected}
                    onViewInDealFlow={handleViewInDealFlow}
                  />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dealflow"
              element={
                <ProtectedRoute isAuthenticated={isAuthenticated}>
                  <DealFlowView
                    onSelectDeal={handleSelectDeal}
                    completedCases={completedCases}
                    onStartNew={() => handleTabChange('warroom')}
                    onGoToCompare={() => handleTabChange('compare')}
                    onDeleteDeal={handleDeleteDeal}
                    pendingCase={pendingCase}
                  />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dossiers"
              element={
                <ProtectedRoute isAuthenticated={isAuthenticated}>
                  <DossiersRoute
                    selectedDeal={selectedDeal}
                    completedCases={completedCases}
                    onSelectDeal={handleSelectDeal}
                    currentAnalysis={currentAnalysis}
                    onGoToDealFlow={() => handleTabChange('dealflow')}
                    onGoToCompare={() => handleTabChange('compare')}
                    onStartNew={() => handleTabChange('warroom')}
                  />
                </ProtectedRoute>
              }
            />

            {/* Public Sample Demo Dossier — accessible without signing in */}
            <Route
              path={`/dossiers/${DEMO_DEAL.id}`}
              element={
                <DossiersView
                  selectedDeal={DEMO_DEAL}
                  completedCases={isAuthenticated ? completedCases : []}
                  onSelectDeal={handleSelectDeal}
                  currentAnalysis={null}
                  onGoToDealFlow={() => handleTabChange('dealflow')}
                  onGoToCompare={() => handleTabChange('compare')}
                  onStartNew={() => handleTabChange('warroom')}
                />
              }
            />

            <Route
              path="/dossiers/:caseId"
              element={
                <ProtectedRoute isAuthenticated={isAuthenticated}>
                  <DossiersRoute
                    selectedDeal={selectedDeal}
                    completedCases={completedCases}
                    onSelectDeal={handleSelectDeal}
                    currentAnalysis={currentAnalysis}
                    onGoToDealFlow={() => handleTabChange('dealflow')}
                    onGoToCompare={() => handleTabChange('compare')}
                    onStartNew={() => handleTabChange('warroom')}
                  />
                </ProtectedRoute>
              }
            />

            <Route
              path="/compare"
              element={
                <ProtectedRoute isAuthenticated={isAuthenticated}>
                  <CompareView
                    completedCases={completedCases}
                    onSelectForDossier={handleSelectDeal}
                    onStartNew={() => handleTabChange('warroom')}
                  />
                </ProtectedRoute>
              }
            />

            <Route
              path="/profile"
              element={
                <ProtectedRoute isAuthenticated={isAuthenticated}>
                  <ProfileView onNavigate={handleTabChange} refreshKey={profileRefreshKey} />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      )}

      <AuthModal />
      {(activeTab === 'home' || activeTab === 'profile') && (
        <Footer onNavigate={handleTabChange} />
      )}
    </div>
  );
}