import { ShieldCheck, Lock } from 'lucide-react';

export function Footer({ onNavigate }) {
  return (
    <footer className="print:hidden relative z-10 bg-white/90 dark:bg-[#050811]/95 border-t border-slate-200 dark:border-white/10 mt-20 backdrop-blur-2xl transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8">

        {/* Top Grid: Brand + Nav Columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-12 pb-12 border-b border-slate-100 dark:border-white/10">

          {/* Column 1: Brand & Mission (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <img
                src="/favicon.svg"
                alt="VerdictGrid"
                className="w-8 h-8 rounded-xl shadow-md shadow-cyan-500/15"
              />
              <span className="font-headline-lg text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Verdict<span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-500 to-indigo-500 dark:from-cyan-400 dark:to-indigo-400">Grid</span>
              </span>
              <span className="font-mono text-[10px] text-indigo-700 dark:text-cyan-300 bg-indigo-50 dark:bg-cyan-950/80 border border-indigo-200 dark:border-cyan-500/30 px-2 py-0.5 rounded-full font-bold">
                v4.0 Core
              </span>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-light">
              Autonomous multi-agent due diligence system for venture capitalists, angels, and syndicate leads. Synthesizes structured, citation-backed investment committee memos from pitch decks and live web data.
            </p>

            <div className="flex items-center gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                Zero Data Retention
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                <Lock className="w-3.5 h-3.5 text-cyan-500" />
                256-Bit TLS
              </span>
            </div>
          </div>

          {/* Column 2: Platform Engine (3 cols) */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="font-headline-sm text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Platform
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate?.('warroom')}
                  className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  Live War Room
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate?.('dealflow')}
                  className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  Deal Flow Pipeline
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate?.('dossiers')}
                  className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  IC Dossiers & Reports
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate?.('compare')}
                  className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
                >
                  Deal Battle Comparator
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: AI Specialist Swarm (4 cols) */}
          <div className="lg:col-span-4 space-y-3">
            <h4 className="font-headline-sm text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Agent Architecture
            </h4>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                <span>Market Analyst (TAM & Market Sizing)</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                <span>Competitor Scout (Moat & Defensibility)</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
                <span>Financial Modeler (Unit Economics & Runway)</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                <span>Risk Assessor (Volatility & Red Flags)</span>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar: Copyright + Operational Status */}
        <div className="pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
          <div className="text-slate-500 dark:text-slate-400 font-light text-center md:text-left">
            © {new Date().getFullYear()} <span className="font-semibold text-slate-700 dark:text-slate-300">VerdictGrid</span>. All rights reserved.
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px] text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]" />
            <span>Mesh: 100% Operational</span>
          </div>
        </div>

      </div>
    </footer>
  );
}