import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ArrowRight, ShieldCheck, Lock, Sparkles, Send } from 'lucide-react';

export function CallToAction({ onRequestAccess }) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [email, setEmail] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes('@') || !cleaned.includes('.')) return;

    try {
      sessionStorage.setItem('verdictgrid_prefill_email', cleaned);
    } catch {
      // ignore storage errors
    }

    if (onRequestAccess) {
      onRequestAccess(cleaned);
    } else {
      navigate('/auth');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <section className="bg-white dark:bg-[#050914]/90 border border-slate-200 dark:border-white/10 rounded-3xl p-8 md:p-12 text-center space-y-8 shadow-sm dark:shadow-2xl relative overflow-hidden backdrop-blur-xl" id="demo">
      {/* Ambient Glow */}
      <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/10 via-transparent to-indigo-500/10 pointer-events-none"></div>

      <div className="relative z-10 max-w-2xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-indigo-50 dark:bg-white/5 border border-indigo-200 dark:border-white/10 text-indigo-700 dark:text-cyan-300 font-mono text-xs uppercase tracking-wider backdrop-blur-md">
          <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" />
          Start Your First Case
        </div>
        <h2 className="font-display-lg text-3xl md:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
          Turn Raw Pitch Decks Into Clear Verdicts
        </h2>
        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed font-light">
          Upload a PDF, DOCX, or PPTX deck — or paste a summary — to generate a scored, citation-backed investment committee dossier.
        </p>
      </div>

      <div className="relative z-10 max-w-xl mx-auto space-y-4">
        {isAuthenticated ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                navigate('/warroom');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-8 py-3.5 rounded-full bg-gradient-to-r from-cyan-600 via-sky-600 to-indigo-600 hover:from-cyan-500 hover:via-sky-500 hover:to-indigo-500 text-white font-semibold text-xs uppercase tracking-wider transition-all duration-300 shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Launch War Room</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-slate-50 dark:bg-black/60 border border-slate-300 dark:border-white/20 rounded-full px-5 py-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 dark:focus:border-cyan-400 focus:ring-1 focus:ring-indigo-500 dark:focus:ring-cyan-400 flex-1 min-w-0 backdrop-blur-md transition-colors"
                placeholder="you@company.com"
              />
              <button
                type="submit"
                className="px-8 py-3.5 rounded-full bg-gradient-to-r from-cyan-600 via-sky-600 to-indigo-600 hover:from-cyan-500 hover:via-sky-500 hover:to-indigo-500 text-white font-semibold text-xs uppercase tracking-wider transition-all duration-300 shadow-md flex items-center justify-center gap-2 shrink-0 cursor-pointer"
              >
                <span>Get Started</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Just exploring?{' '}
              <button
                type="button"
                onClick={() => {
                  navigate('/dossiers/verdictgrid-demo');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="text-indigo-600 dark:text-cyan-400 hover:underline font-semibold cursor-pointer"
              >
                View the sample dossier →
              </button>
            </p>
          </>
        )}
      </div>

      <div className="relative z-10 font-mono text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-4 flex-wrap">
        <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" />
          Role-Scoped Access
        </span>
        <span className="text-cyan-600 dark:text-cyan-400 font-medium flex items-center gap-1.5">
          <Lock className="w-4 h-4" />
          Session-Isolated Storage
        </span>
        <span className="text-indigo-600 dark:text-indigo-400 font-medium flex items-center gap-1.5">
          <Sparkles className="w-4 h-4" />
          No Cross-Case Leakage
        </span>
      </div>
    </section>
  );
}