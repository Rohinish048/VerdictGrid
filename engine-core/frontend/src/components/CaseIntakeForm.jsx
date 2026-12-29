import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Send,
  Paperclip,
  X,
  Bot,
  User,
  Sparkles,
  Rocket,
  Loader2,
  FileText,
  AlertCircle,
  Inbox,
  RotateCcw,
  Cpu,
  Layers,
} from 'lucide-react';
import { API_BASE_URL } from '../config.js';

const MESSAGES_STORAGE_KEY = 'verdictgrid_warroom_messages';
const PREPARED_STORAGE_KEY = 'verdictgrid_warroom_prepared';

const WELCOME_MESSAGE = {
  id: 'welcome-1',
  sender: 'bot',
  text: "👋 Welcome! I'm your VerdictGrid AI Diligence Copilot.\n\nTell me about the startup you're evaluating or upload a pitch deck. Once ready, I'll coordinate our 4 specialist agents (Market Analyst, Competitor Scout, Financial Modeler, and Risk Assessor) to generate a comprehensive investment committee memo using parallel specialist agents.",
  timestamp: 'Just now',
};

const PRESET_CASES = [
  {
    name: 'CargoPulse Logistics',
    label: '🚀 Load CargoPulse Demo Deck',
    category: 'Seed Extension ($2.8M at $14M Cap) · Supply Chain & Fleet Intelligence',
    text: 'Company: CargoPulse Intelligent Logistics\nStage: Seed Extension ($2.8M at $14M Cap)\nSector: Supply Chain & Cold-Chain Fleet Intelligence\n\nExecutive Summary:\nCargoPulse is an automated IoT + AI telemetry platform for pharmaceutical and perishables freight. It integrates directly with reefer trailers to predict temperature excursions 4 hours before they happen, automatically rerouting shipments and filing automated insurance claims.\n\nKey Metrics & Traction:\n- Current ARR: $820K across 19 regional freight carriers and 2 national pharma distributors\n- Customer Acquisition Cost (CAC): $14,200 / Customer Lifetime Value (LTV): $118,000 (LTV/CAC = 8.3x)\n- Churn: 0% net churn over trailing 12 months\n- Average Contract Value (ACV): $43,000/yr on 2-year upfront contracts\n- Unit Economics: Sensor hardware paid back in Month 2; 82% SaaS gross margin',
  },
  {
    name: 'OmniHealth AI',
    label: '💡 Telehealth & Remote Monitoring ($4M Series A)',
    category: 'Series A ($4M at $22M Cap) · AI Clinical Telemetry',
    text: 'Company: OmniHealth AI\nStage: Series A ($4M at $22M Cap)\nSector: AI Clinical Telemetry & Remote Patient Monitoring\n\nExecutive Summary:\nOmniHealth integrates non-invasive wearable sensors with hospital EHRs to continuously track post-operative vital signs, reducing 30-day readmissions by 38% for cardiology departments.\n\nKey Metrics & Traction:\n- ARR: $1.4M with 3 health system pilots converting to enterprise contracts\n- MoM Growth: 14% over past 6 months\n- Gross Margin: 78%',
  },
];

const ACCEPTED_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
];

const MAX_FILE_SIZE_MB = 20;

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CaseIntakeForm({ onSubmit, loading, caseId, resetKey }) {
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(MESSAGES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [WELCOME_MESSAGE];
  });

  const [preparedText, setPreparedText] = useState(() => {
    try {
      return localStorage.getItem(PREPARED_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [inputVal, setInputVal] = useState('');
  const [files, setFiles] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [isLaunched, setIsLaunched] = useState(() => {
  if (caseId) return true;
  try {
    const saved = localStorage.getItem(MESSAGES_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return (
        Array.isArray(parsed) &&
        parsed.some((m) =>
          typeof m.text === 'string' &&
          m.text.includes('Launching 4-agent diligence pipeline')
        )
      );
    }
  } catch {
    // ignore storage errors
  }
  return false;
});

  const chatContainerRef = useRef(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const launchBtnRef = useRef(null);
  const lastResetKeyRef = useRef(resetKey);

  // Sync launched lock if a caseId is passed in from parent
  useEffect(() => {
    if (caseId) setIsLaunched(true);
  }, [caseId]);

  const hasFile = files.length > 0;
  const hasText = inputVal.trim().length > 0;
  const isAttachDisabled = isLaunched || hasFile || hasText || isParsing;
  const isTextDisabled = isLaunched || hasFile || isParsing;

  // Auto-grow textarea height as user types (capped at 160px)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [inputVal]);

  useEffect(() => {
    try {
      const serializable = messages.map((m) => ({
        ...m,
        files: m.files?.map((f) => ({ name: f.name, size: f.size })) || undefined,
      }));
      localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    try {
      localStorage.setItem(PREPARED_STORAGE_KEY, preparedText);
    } catch {
      // ignore storage errors
    }
  }, [preparedText]);

  useEffect(() => {
    if (resetKey !== undefined && resetKey !== lastResetKeyRef.current) {
      lastResetKeyRef.current = resetKey;
      setMessages([WELCOME_MESSAGE]);
      setInputVal('');
      setFiles([]);
      setPreparedText('');
      setFileError('');
      setIsLaunched(false);
      try {
        localStorage.removeItem(MESSAGES_STORAGE_KEY);
        localStorage.removeItem(PREPARED_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  }, [resetKey]);

  const scrollToBottom = useCallback(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping, isParsing, scrollToBottom]);

  // Allow strictly 1 file at a time and prevent mixing with typed text
  const addFiles = useCallback(
    (incoming) => {
      if (isLaunched) return;
      if (inputVal.trim().length > 0) {
        setFileError('Clear the text box first to upload a document.');
        return;
      }
      if (files.length > 0) {
        setFileError('Remove the current file (×) before attaching another.');
        return;
      }

      setFileError('');
      const f = incoming[0];
      if (!f) return;

      const lower = (f.name || '').toLowerCase();
      const isAllowedExt = /\.(pdf|docx|doc|pptx|ppt|txt|jpg|jpeg|png|webp)$/i.test(lower);
      if (!ACCEPTED_TYPES.includes(f.type) && !isAllowedExt) {
        setFileError(`"${f.name}" is not a supported file format.`);
        return;
      }
      if (f.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        setFileError(`"${f.name}" exceeds ${MAX_FILE_SIZE_MB}MB.`);
        return;
      }

      setFiles([f]);
      // Shift focus away from the paperclip button so Enter launches instead of reopening file picker
      setTimeout(() => {
        launchBtnRef.current?.focus();
      }, 50);
    },
    [files.length, inputVal, isLaunched]
  );

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragging(false);
      if (!isAttachDisabled) {
        addFiles(Array.from(e.dataTransfer.files));
      }
    },
    [addFiles, isAttachDisabled]
  );

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!isAttachDisabled) setDragging(true);
  };
  const handleDragLeave = () => setDragging(false);

  const handleFileInput = (e) => {
    addFiles(Array.from(e.target.files));
    e.target.value = '';
  };

  const removeFile = (name) => {
    setFiles((prev) => prev.filter((f) => f.name !== name));
    setFileError('');
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 30);
  };

  // Silently send PDF / DOCX / PPTX files to backend to extract clean text
  const parseAttachedFiles = async (attachedFiles) => {
    const docFiles = attachedFiles.filter((f) =>
      /\.(pdf|docx|pptx|txt)$/i.test(f.name || '')
    );
    if (docFiles.length === 0) return '';

    const formData = new FormData();
    docFiles.forEach((f) => formData.append('files', f));

    const token =
      localStorage.getItem('verdictgrid_auth_token') ||
      localStorage.getItem('token');
    const res = await fetch(`${API_BASE_URL}/api/cases/parse-document`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Failed to parse document (${res.status})`);
    }
    return (data.text || '').trim();
  };

  const handleSendMessage = async (textToSend = inputVal, attachedFiles = files) => {
    if (isLaunched) return;
    const text = textToSend.trim();
    if ((!text && attachedFiles.length === 0) || isParsing) return;

    const userMsgId = `user-${crypto.randomUUID()}`;
    const newMsg = {
      id: userMsgId,
      sender: 'user',
      text: text || `Uploaded ${attachedFiles.length} file(s) for diligence.`,
      files: attachedFiles.map((f) => ({ name: f.name, size: f.size })),
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputVal('');
    setFileError('');

    let combinedText = text;

    if (attachedFiles.length > 0) {
      setIsParsing(true);
      try {
        const extracted = await parseAttachedFiles(attachedFiles);
        if (extracted) {
          combinedText = text ? `${text}\n\n${extracted}` : extracted;
        }
      } catch (err) {
        setIsParsing(false);
        setFileError(err.message);
        setMessages((prev) => [
          ...prev,
          {
            id: `bot-${crypto.randomUUID()}`,
            sender: 'bot',
            text: `⚠️ Could not read the attached file: ${err.message}`,
            timestamp: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
        ]);
        return;
      } finally {
        setIsParsing(false);
      }
    }

    const isPitchText = combinedText.length >= 10;
    if (isPitchText) {
      setPreparedText(combinedText);
    }

    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${crypto.randomUUID()}`,
          sender: 'bot',
          text: isPitchText
            ? attachedFiles.length > 0
              ? `✅ Document Parsed (${attachedFiles.length} file)!\n\nI've silently extracted ${combinedText.length.toLocaleString()} characters of clean text from your pitch deck. All 4 specialist agents are standing by — click "Launch 4-Agent Diligence" below to begin.`
              : `✅ Case Intake Configured!\n\nI've parsed the startup details (${combinedText.slice(0, 80)}...). All 4 specialist agents are standing by on live data stream. Click "Launch 4-Agent Diligence" below or in the input bar to begin the parallel synthesis.`
            : `Please provide at least 10 characters describing the startup or upload a readable PDF/DOCX/PPTX deck so our agents have sufficient ground data.`,
          isActionable: isPitchText,
          caseIdea: combinedText,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    }, 500);
  };

  const handleLaunchAnalysis = useCallback(
    async (ideaToRun) => {
      if (isLaunched || loading || isParsing) return;

      let targetIdea = (ideaToRun || '').trim();
      const attachedFiles = files;
      const attachedCount = attachedFiles.length;

      // If user clicks Launch or presses Enter with a file attached and no text yet
      if (targetIdea.length < 10 && attachedCount > 0) {
        setIsParsing(true);
        setFileError('');
        try {
          const extracted = await parseAttachedFiles(attachedFiles);
          if (extracted) {
            targetIdea = targetIdea ? `${targetIdea}\n\n${extracted}` : extracted;
          }
        } catch (err) {
          setFileError(err.message);
          setIsParsing(false);
          return;
        } finally {
          setIsParsing(false);
        }
      }

      if (targetIdea.length < 10) {
        targetIdea = preparedText.trim();
      }

      if (targetIdea.length >= 10) {
        setPreparedText(targetIdea);
        setInputVal('');

        const time = new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });

        setMessages((prev) => [
          ...prev,
          {
            id: `user-${crypto.randomUUID()}`,
            sender: 'user',
            text:
              (ideaToRun || '').trim().length >= 10
                ? (ideaToRun || '').trim()
                : attachedCount > 0
                  ? `Uploaded ${attachedCount} file for diligence.`
                  : targetIdea,
            files: attachedFiles.map((f) => ({ name: f.name, size: f.size })),
            timestamp: time,
          },
          {
            id: `bot-${crypto.randomUUID()}`,
            sender: 'bot',
            text: '🚀 Launching 4-agent diligence pipeline now...',
            timestamp: time,
          },
        ]);

        setFiles([]);
        setIsLaunched(true);
        onSubmit(targetIdea, attachedFiles);
      }
    },
    [files, isLaunched, loading, isParsing, preparedText, onSubmit]
  );

  // Global Enter shortcut when a file is attached (since textarea is disabled)
  useEffect(() => {
    if (!hasFile || isLaunched || loading || isParsing) return;
    const onGlobalEnter = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'button') {
          e.preventDefault();
          handleLaunchAnalysis(inputVal || preparedText);
        }
      }
    };
    window.addEventListener('keydown', onGlobalEnter);
    return () => window.removeEventListener('keydown', onGlobalEnter);
  }, [hasFile, isLaunched, loading, isParsing, inputVal, preparedText, handleLaunchAnalysis]);

  const handleKeyDown = (e) => {
    if (isLaunched) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const candidate = inputVal.trim();
      if (candidate.length >= 10) {
        handleLaunchAnalysis(candidate);
      } else if (files.length > 0) {
        handleLaunchAnalysis(candidate);
      } else if (preparedText.trim().length >= 10) {
        handleLaunchAnalysis(preparedText);
      } else {
        handleSendMessage();
      }
    }
  };

  const handleApplyPreset = (preset) => {
    if (isLaunched || isParsing) return;
    setFiles([]);
    setPreparedText(preset.text);
    handleSendMessage(preset.text, []);
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: 'welcome-reset',
        sender: 'bot',
        text: '👋 Chat reset. Paste a startup summary or upload a PDF, DOCX, or PPTX deck to begin a fresh due diligence case.',
        timestamp: 'Just now',
      },
    ]);
    setInputVal('');
    setFiles([]);
    setPreparedText('');
    setFileError('');
    setIsLaunched(false);
    try {
      localStorage.removeItem(MESSAGES_STORAGE_KEY);
      localStorage.removeItem(PREPARED_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  return (
    <section id="intake-section" className="space-y-3 sm:space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-slate-200 dark:border-white/10 pb-3 gap-2">
        <div>
          <div className="font-telemetry-sm text-[10px] sm:text-[11px] font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider mb-0.5 sm:mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse"></span>{' '}
            AI Diligence Copilot
          </div>
          <h2 className="font-headline-lg text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Initiate Due Diligence Pipeline
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetChat}
            className={`text-[11px] font-telemetry-sm px-3 py-1.5 rounded-full border transition-all flex items-center gap-1.5 cursor-pointer ${isLaunched
                ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-white font-bold border-cyan-400/60 shadow-lg shadow-cyan-500/25 ring-2 ring-cyan-400/50 animate-pulse'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 border-slate-200 dark:border-white/10'
              }`}
            title="Reset conversation to start a new pitch"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isLaunched ? 'Reset Chat for New Pitch' : 'Reset Chat'}</span>
          </button>
        </div>
      </div>

      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`bg-white dark:bg-[#060b19] border rounded-2xl sm:rounded-3xl shadow-xl overflow-hidden flex flex-col transition-all duration-200 relative ${dragging
            ? 'border-cyan-500 ring-4 ring-cyan-500/20 bg-cyan-50/20 dark:bg-cyan-950/20'
            : 'border-slate-200 dark:border-white/10'
          }`}
        style={{ minHeight: 'min(480px, 75svh)' }}
      >
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 bg-slate-50/90 dark:bg-black/40 border-b border-slate-200 dark:border-white/10 flex items-center justify-between backdrop-blur-md">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="relative">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 dark:from-cyan-600 dark:via-sky-600 dark:to-indigo-600 flex items-center justify-center text-white shadow-sm">
                <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-2 sm:w-2.5 h-2 sm:h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"></span>
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="font-headline-sm text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  VerdictGrid Diligence Assistant
                </span>
                <span className="font-telemetry-sm text-[9px] font-bold bg-cyan-50 dark:bg-cyan-950/80 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30 px-1.5 sm:px-2 py-0.2 rounded-full">
                  4 Agents
                </span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Interactive intake & automated synthesis
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-[11px] font-telemetry-sm text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1">
              <Cpu className="w-3.5 h-3.5 text-cyan-500" /> Web Grounded
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />{' '}
              Dual-Pass Audit
            </span>
          </div>
        </div>

        {dragging && (
          <div className="absolute inset-0 bg-cyan-900/40 backdrop-blur-sm z-30 flex flex-col items-center justify-center text-white border-2 border-dashed border-cyan-400 m-3 rounded-2xl pointer-events-none">
            <Inbox className="w-12 h-12 text-cyan-300 animate-bounce mb-2" />
            <p className="text-sm font-bold">
              Drop deck or financial docs here
            </p>
            <p className="text-xs text-cyan-200">
              PDF, DOCX, PPTX up to 20MB
            </p>
          </div>
        )}

        <div
          ref={chatContainerRef}
          className="flex-1 p-3 sm:p-5 md:p-6 overflow-y-auto space-y-3 sm:space-y-4 max-h-[46svh] sm:max-h-[420px] bg-slate-50/40 dark:bg-[#040814]/50 dark:[color-scheme:dark]"
        >
          {messages.map((msg) => {
            const isBot = msg.sender === 'bot';
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className={`flex gap-2 sm:gap-3 ${isBot ? 'justify-start' : 'justify-end'
                  }`}
              >
                {isBot && (
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-cyan-500/10 dark:bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5">
                    <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                )}

                <div className="max-w-[86vw] sm:max-w-xl space-y-1.5 sm:space-y-2 text-left">
                  <div
                    className={`p-3 sm:p-4 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words text-left ${isBot
                        ? 'bg-white dark:bg-[#0c1329] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200 shadow-sm'
                        : 'bg-gradient-to-r from-cyan-600 via-indigo-600 to-indigo-700 text-white shadow-md'
                      }`}
                  >
                    {msg.text}

                    {msg.files && msg.files.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-white/20 flex flex-wrap gap-1.5">
                        {msg.files.map((f, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/20 text-[10px] sm:text-[11px] font-telemetry-sm font-medium"
                          >
                            <FileText className="w-3 h-3 text-cyan-200" />
                            <span className="truncate max-w-[120px]">
                              {f.name}
                            </span>
                            <span className="opacity-70 text-[9px]">
                              ({formatBytes(f.size)})
                            </span>
                          </span>
                        ))}
                      </div>
                    )}

                    {msg.isActionable && (
                      <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row gap-2">
                        <motion.button
                          type="button"
                          onClick={() => handleLaunchAnalysis(msg.caseIdea)}
                          disabled={isLaunched || loading || isParsing}
                          whileHover={isLaunched ? undefined : { scale: 1.02 }}
                          whileTap={isLaunched ? undefined : { scale: 0.98 }}
                          className="w-full sm:flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 dark:from-cyan-600 dark:via-sky-600 dark:to-indigo-600 text-white font-bold text-xs uppercase tracking-wider shadow-md hover:brightness-105 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {loading ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Running 4-Agent Diligence...</span>
                            </>
                          ) : isLaunched ? (
                            <span>Case Launched — Reset Chat for New Pitch</span>
                          ) : (
                            <>
                              <Rocket className="w-3.5 h-3.5" />
                              <span>Launch 4-Agent Diligence</span>
                            </>
                          )}
                        </motion.button>
                      </div>
                    )}
                  </div>

                  <span
                    className={`text-[10px] font-telemetry-sm text-slate-400 dark:text-slate-500 px-1 block ${isBot ? 'text-left' : 'text-right'
                      }`}
                  >
                    {msg.timestamp}
                  </span>
                </div>

                {!isBot && (
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-indigo-100 dark:bg-white/10 border border-indigo-200 dark:border-white/20 flex items-center justify-center text-indigo-700 dark:text-slate-200 shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                )}
              </motion.div>
            );
          })}

          {(isTyping || isParsing) && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs"
            >
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-500 shrink-0">
                <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <div className="p-2.5 sm:p-3 bg-white dark:bg-[#0c1329] border border-slate-200 dark:border-white/10 rounded-2xl flex items-center gap-2">
                {isParsing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-500" />
                    <span className="text-[11px] font-telemetry-sm">Extracting document text...</span>
                  </>
                ) : (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-bounce"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-bounce [animation-delay:0.15s]"></span>
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-bounce [animation-delay:0.3s]"></span>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </div>

        <div className="px-3 sm:px-5 py-2 sm:py-2.5 bg-slate-50 dark:bg-[#050814] border-t border-slate-200 dark:border-white/10 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar text-xs shrink-0">
          <span className="font-telemetry-sm text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-cyan-500" /> Demos:
          </span>
          {PRESET_CASES.map((preset, i) => (
            <button
              key={i}
              type="button"
              disabled={isLaunched || isParsing}
              onClick={() => handleApplyPreset(preset)}
              className="px-2.5 sm:px-3 py-1 rounded-full bg-white dark:bg-white/5 hover:bg-indigo-50 dark:hover:bg-cyan-950/40 border border-slate-200 dark:border-white/10 hover:border-cyan-400/40 text-slate-700 dark:text-slate-300 text-[10px] sm:text-[11px] font-medium whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer shadow-2xs shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span>{preset.label}</span>
            </button>
          ))}
        </div>

        {files.length > 0 && (
          <div className="px-3 sm:px-5 py-1.5 sm:py-2 bg-slate-100 dark:bg-[#080e22] border-t border-slate-200 dark:border-white/10 flex flex-wrap gap-1.5 sm:gap-2 items-center">
            <span className="text-[10px] font-telemetry-sm font-bold text-slate-500 dark:text-slate-400 uppercase">
              Attached ({files.length}):
            </span>
            {files.map((file) => (
              <div
                key={file.name}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 bg-white dark:bg-white/10 border border-slate-300 dark:border-white/15 rounded-lg text-xs text-slate-800 dark:text-slate-200"
              >
                <FileText className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span className="truncate max-w-[110px] sm:max-w-[130px]">
                  {file.name}
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  ({formatBytes(file.size)})
                </span>
                <button
                  type="button"
                  onClick={() => removeFile(file.name)}
                  className="text-slate-400 hover:text-rose-500 ml-1 cursor-pointer"
                  title="Remove document to re-enable typing"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {fileError && (
          <div className="px-4 py-1.5 bg-rose-50 dark:bg-rose-950/40 border-t border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span>{fileError}</span>
          </div>
        )}

        <div className="p-2.5 sm:p-4 bg-white dark:bg-[#060b19] border-t border-slate-200 dark:border-white/10">
          <div className="relative flex items-end gap-1.5 sm:gap-2 bg-slate-50 dark:bg-black/50 border border-slate-300 dark:border-white/15 rounded-2xl p-1.5 sm:p-2 focus-within:border-cyan-500 focus-within:ring-2 focus-within:ring-cyan-500/20 transition-all">
            <button
              type="button"
              disabled={isAttachDisabled}
              onClick={() => fileInputRef.current?.click()}
              className="p-2 sm:p-2.5 rounded-xl text-slate-500 hover:text-cyan-600 dark:text-slate-400 dark:hover:text-cyan-300 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-slate-500"
              title={
                isLaunched
                  ? 'Reset Chat to start a new pitch'
                  : hasFile
                    ? 'Remove attached file (×) to upload another'
                    : hasText
                      ? 'Clear text box to attach a document'
                      : 'Attach PDF, DOCX, or PPTX deck'
              }
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              disabled={isAttachDisabled}
              accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.txt,.ppt,.pptx"
              onChange={handleFileInput}
              className="hidden"
            />

            <textarea
              ref={textareaRef}
              rows={1}
              disabled={isTextDisabled}
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isLaunched
                  ? 'Case launched — click "Reset Chat" above to start a new pitch'
                  : hasFile
                    ? 'Document attached — press Enter or click Launch (× to remove)'
                    : 'Ask a question, paste deck notes, or attach a PDF/DOCX/PPTX...'
              }
              className="min-w-0 flex-1 bg-transparent border-none p-1.5 sm:p-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none resize-none font-sans max-h-40 overflow-y-auto dark:[color-scheme:dark] disabled:opacity-50 disabled:cursor-not-allowed"
            />

            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {!isLaunched && (preparedText || inputVal.trim().length >= 10 || files.length > 0) && (
                <button
                  ref={launchBtnRef}
                  type="button"
                  onClick={() => handleLaunchAnalysis(inputVal || preparedText)}
                  disabled={isLaunched || loading || isParsing}
                  className="px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 dark:from-cyan-600 dark:via-sky-600 dark:to-indigo-600 text-white font-bold text-xs uppercase tracking-wider hover:opacity-95 shadow-md flex items-center gap-1 sm:gap-1.5 cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  title="Launch 4-Agent Diligence Pipeline"
                >
                  {loading || isParsing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Rocket className="w-3.5 h-3.5 text-cyan-200" />
                      <span className="hidden sm:inline">Launch</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => handleSendMessage()}
                disabled={isLaunched || (!inputVal.trim() && files.length === 0) || isParsing}
                className="p-2 sm:p-2.5 rounded-xl bg-slate-900 dark:bg-white/10 hover:bg-slate-800 dark:hover:bg-white/20 text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                title="Send message"
              >
                <Send className="w-4 h-4 text-cyan-400" />
              </button>
            </div>
          </div>

          <div className="flex flex-col xs:flex-row items-start xs:items-center justify-between text-[10px] sm:text-[11px] font-telemetry-sm text-slate-400 dark:text-slate-500 mt-1.5 sm:mt-2 px-1 gap-0.5">
            <span className="leading-relaxed">
              💡 <strong>Tip:</strong>{' '}
              {isLaunched ? (
                <>Click <strong>Reset Chat for New Pitch</strong> above to run another startup.</>
              ) : (
                <>
                  Press{' '}
                  <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-white/10 font-mono text-[9px] sm:text-[10px]">
                    Enter
                  </kbd>{' '}
                  or click <strong>Launch</strong> to run the 4-agent memo · Either type a summary or upload a deck
                </>
              )}
            </span>
            <span className="hidden sm:inline shrink-0">
              PDF, DOCX, PPTX (max 20MB)
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}