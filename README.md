# VerdictGrid — Autonomous Multi-Agent AI Due Diligence Platform

**VerdictGrid** is a full-stack venture due diligence platform that turns raw startup pitches and pitch decks (`PDF`, `DOCX`, `PPTX`, or plain text) into structured, citation-backed Investment Committee (IC) dossiers. It orchestrates **4 concurrent LangGraph specialist agents**—**Market Analyst**, **Competitor Scout**, **Financial Modeler**, and **Risk Assessor**—backed by **deterministic unit-economics math**, **Tavily live web search**, **ChromaDB vector RAG**, **dual-pass cross-agent discrepancy synthesis**, and real-time **Socket.io + polling** telemetry.

The repository is organized as a two-service monorepo with **`engine-core/`** powering the primary multi-agent diligence platform and **`voice-pipeline/`** housing the companion AI thesis-testing voice interview service (`diligence-agent`).

> **Scope Note:** VerdictGrid is an AI-assisted investment research, screening, and memo-drafting tool. Generated verdicts, conviction scores, and benchmark comparisons are grounded in retrieved web and vector sources and should still be verified against primary deal rooms and original filings before making investment decisions.

---

## Live Preview & Screenshots

- **Core Stack (`engine-core`):** React 19 · Vite · Tailwind CSS v4 · `@react-pdf/renderer` · Recharts · Node.js / Express · Socket.io · MongoDB Atlas · LangGraph · Groq (Gemini fallback) · Tavily · ChromaDB · JWT & Google OAuth

### 1. Landing Page & Authentication

| Landing Page Hero & 4-Agent Preview | Split-Screen Workspace Authentication |
| :---: | :---: |
| ![VerdictGrid landing page hero showing 4 specialist previews and architecture strip](./assets/01-landing-hero.png) | ![VerdictGrid sign-in page with Google SSO and email authentication](./assets/02-auth-signin.png) |

### 2. AI Due Diligence War Room

| Streaming Intake & Prompt Console | Concurrent 4-Agent Execution Grid |
| :---: | :---: |
| ![AI Due Diligence War Room intake console with live streaming telemetry and Reset Chat button](./assets/03-warroom-intake.png) | ![4 parallel specialist agent cards with VALIDATED states, demo loaders, and source pills](./assets/04-warroom-agents.png) |

### 3. Deep-Dive Agent Inspector & Deal Flow Pipeline

| Single-Agent Inspector & Verified Citations | Deal Flow Pipeline & Conviction Filters |
| :---: | :---: |
| ![Agent 03 Financial Modeler inspector view with verified data citations and LangGraph telemetry](./assets/05-agent-inspector.png) | ![Deal Flow Pipeline showing multi-case tracking, conviction filter pills, and keyword search](./assets/06-dealflow-pipeline.png) |

### 4. Reconciled Investment Committee (IC) Dossier

| Investment Memo, Conviction Gauge & Radar | Debate, Consensus & Contradiction Audit |
| :---: | :---: |
| ![Investment Memo tab with calibrated conviction score, 5-axis radar chart, and executive thesis](./assets/07-dossier-memo.png) | ![Debate & Risks tab showing Consensus cards, Tension contradiction callout, and Risk Assessor breakdown](./assets/08-dossier-debate.png) |

### 5. Head-to-Head Deal Battle & Comparator

![Deal Battle and Comparator comparing two deals with IC Arbiter allocation split and overlaid radar](./assets/09-deal-battle.png)

---

## Repository Layout

VerdictGrid is structured as a two-service monorepo separating the core multi-agent due diligence engine from the real-time voice-interview service.

```text
VerdictGrid/
├── engine-core/                # Multi-agent pitch & deck due diligence platform
│   ├── backend/                # Express API, LangGraph swarm, RAG & MongoDB Atlas
│   │   ├── agents/             # 4 specialist agents, metricsHelper, parser, schema & synthesizer
│   │   ├── config/             # MongoDB connection & Groq/Gemini model router
│   │   ├── graph/              # pitchvaneGraph.js parallel orchestrator
│   │   ├── middleware/         # JWT auth & userId extraction
│   │   ├── models/             # Mongoose schemas & user-scoped stores (w/ memory fallback)
│   │   ├── rag/                # ChromaDB retrieval (distance-filtered) & Tavily fallback
│   │   ├── routes/             # Auth (incl. cascading DELETE) & isolated Case CRUD
│   │   └── server.js           # Express + Socket.io entry point
│   ├── frontend/               # React 19, Vite, Tailwind v4, Recharts & @react-pdf/renderer UI
│   │   └── src/
│   │       ├── components/     # War Room intake, agent cards, PDF generators & modals
│   │       ├── context/        # AuthContext (user-scoped cache cleanup) & ThemeContext
│   │       ├── hooks/          # useCaseSocket.js (Socket.io dev + 1.5s polling prod)
│   │       └── views/          # Home, Auth, War Room, Deal Flow, Dossiers, Compare & Profile
│   └── ingestion/              # Deterministic document chunking & ChromaDB upsert pipeline
│
├── voice-pipeline/             # AI thesis-testing voice interview service
│   ├── frontend/               # React, Vite & TanStack UI (Bun runtime)
│   ├── server/                 # Express API & interview orchestration
│   ├── src/                    # Real-time audio, avatar, call & state modules
│   └── supabase/               # PostgreSQL schema migrations
│
├── assets/                     # Product showcase screenshots
├── .gitignore
└── README.md
```

---

## System Architecture

```mermaid
flowchart TD
    subgraph Intake ["1. Pitch Intake & Document Ingestion"]
        Input["Pitch Text or Deck Upload\n(PDF / DOCX / PPTX — max 20MB)"]
        UI["React 19 + Vite + Tailwind v4\n(War Room Console)"]
        Chunk["Ingestion Pipeline\n(loadDocs → chunk → upsert pushToChroma)"]
        Chroma[("ChromaDB\nVector Benchmarks")]
        Stream["Socket.io (Dev) / 1.5s Polling (Prod)"]
    end

    subgraph Swarm ["2. Parallel LangGraph Agent Swarm"]
        Orch["pitchvaneGraph.js\nState Machine Orchestrator"]
        Math["metricsHelper.js & parsePitchDetails.js\nDeterministic Math (ARR, ACV, CAC Payback, LTV/CAC)"]
        A1["Agent 01: Market Analyst\n(TAM • CAGR • Timing)"]
        A2["Agent 02: Competitor Scout\n(Moat • Incumbents)"]
        A3["Agent 03: Financial Modeler\n(Margins • LTV/CAC • Runway)"]
        A4["Agent 04: Risk Assessor\n(Regulatory • Concentration • Key-Person)"]
        Tavily["Tavily Live Web Search API"]
    end

    subgraph Synthesis ["3. Grounding Verification & Calibrated Scoring"]
        Verify["verifyGrounding.js\nCitation Hygiene & Source Mapping"]
        Synth["synthesizer.js\nriskFlags → Calibrated subScores → Power Mean (p=-3)"]
    end

    subgraph Deliverables ["4. Persistence & IC Deliverables"]
        Mongo[("MongoDB Atlas\n(User-Isolated Cases & Profiles)")]
        Dossier["Interactive IC Dossier\n(Memo • subScores Radar • Debate & Risks)"]
        Compare["Deal Battle Comparator\n(IC Arbiter Allocation Split • Overlaid Radar)"]
        PDF["1-Click PDF Exports\n(@react-pdf/renderer + Ctrl+P Print View)"]
    end

    Input --> UI --> Stream --> Orch
    Orch --> Math
    Input --> Chunk --> Chroma
    Chroma --> A1 & A2 & A3 & A4
    Math --> A1 & A2 & A3 & A4
    Orch --> A1 & A2 & A3 & A4
    A1 & A2 & A3 & A4 <--> Tavily
    A1 & A2 & A3 & A4 --> Verify --> Synth
    Synth --> Mongo
    Synth --> Stream --> Dossier
    Mongo --> Dossier & Compare
    Dossier & Compare --> PDF
```

---

## Key Capabilities

### 1. Autonomous 4-Agent Diligence Swarm
| Agent | Focus Area | Key Evaluation Dimensions | Grounding Protocol |
| :--- | :--- | :--- | :--- |
| **01 · Market Analyst** | Industry Size & Momentum | TAM, CAGR, customer pain, market timing | Tavily live web crawl + distance-filtered ChromaDB |
| **02 · Competitor Scout** | Moat & Defensibility | Direct incumbents, differentiation, switching barriers | Live competitor lookup + vector context |
| **03 · Financial Modeler** | Unit Economics & Runway | Gross margins, LTV/CAC, payback period, ARR multiple, runway | `metricsHelper.js` deterministic math + SaaS benchmarks |
| **04 · Risk Assessor** | Regulatory & Downside Audit | Compliance breaches, concentration, deck-math discrepancies | Regulatory search + boolean `riskFlags` |

### 2. Deterministic Math & Calibrated Conviction Scoring
- **Strict Pitch-vs-Benchmark Isolation:** `metricsHelper.js` computes exact ARR valuation multiples, ACV, monthly gross profit, CAC payback, and LTV/CAC directly from pitch numbers so external web benchmarks never overwrite a startup's actual financials.
- **Objective Underwriting Ceilings:** `synthesizer.js` derives boolean `riskFlags` across agents, enforces deterministic `calibrateSubScores()` ceilings, and aggregates the final **0.0–10.0** score using a **Weighted Generalized Power Mean ($p = -3$)**.
- **Standardized 4-Band Verdict Scale:** `>= 7.5` (**Invest / High Conviction**), `6.0–7.4` (**Conditional**), `4.5–5.9` (**Hold / Caution**), and `< 4.5` (**Pass / High Risk**), synced 1:1 across backend synthesis, Deal Flow cards, Dossier badges, PDF exports, and Radar Charts.

### 3. War Room Intake, Demo Loaders & Hybrid Live Sync
- **Multi-Format Input:** Accepts raw pitch text alongside `PDF`, `DOCX`, and `PPTX` deck uploads (up to 20MB, with clean newline preservation).
- **1-Click Demo Cases & Sample Access:** Quick-load demo pitches inside the War Room, or jump straight into `#/dossiers/verdictgrid-demo` from the landing page without signing in.
- **Hybrid Real-Time Transport:** Uses Socket.io streaming locally and automatically hydrates via authenticated `1.5s` polling in serverless production environments (Vercel).
- **Full Session Reset:** Dedicated **`Reset Chat for New Pitch`** control clears chat history, active case state, and the 4-agent War Room grid in one click.

### 4. Citation Hygiene, Single-Agent Inspector & Clean Rendering
- **Clickable Inline Citations:** Source tags render as clean `[1]`, `[2]`, `[3]` badges with unique domain labels across War Room cards, the Inspector, and full dossiers.
- **Artifact-Free Formatting:** `DossiersView.jsx` automatically strips stray citation brackets, orphaned bullet lines, and redundant standalone `Risk Score` lines at render time.
- **Deep-Dive Inspector:** Clicking any specialist card opens an isolated view showing structured subsections, the **Verified Data Citations** sidebar, and live node telemetry (`langgraph_*`, `Tavily + Chroma RAG`, audit status).

### 5. Reconciled IC Dossier, Deal Battle & `@react-pdf/renderer` Exports
- **Calibrated Radar Charts:** Both **Dossiers** and **Deal Battle** plot the synthesizer's calibrated `verdict.subScores` directly (**Market Sizing**, **Moat Strength**, **Unit Economics**, **Risk Profile**, **Conviction**).
- **Consensus vs. Tension Audit:** Highlights cross-agent agreement (**CONSENSUS**) alongside flagged contradictions (**TENSION**), plus an expandable Risk Assessor breakdown with color-coded `HIGH RISK` / `CRITICAL` badges.
- **Native PDF Downloads:** One-click exports powered by `@react-pdf/renderer` (`DossierPdfDocument.jsx` and `ComparePdfDocument.jsx`) with native `Save As` picker support, `Helvetica` font compatibility (`₹` → `INR`), and a dedicated `Ctrl+P` print layout (`PrintableReport.jsx`).

### 6. Deal Flow Pipeline, Auth Isolation & Cascading Profile Deletion
- **Multi-Case Pipeline:** Filter analyzed deals with **`All`**, **`High`**, **`Med`**, and **`Low`** conviction bands, search by keyword/sector, track `4/4` agent completion, and delete individual cases.
- **Strict User Isolation:** All case reads, stats, updates, and deletes are scoped to the authenticated `userId` in MongoDB Atlas and cached under per-user `localStorage` keys (`verdictgrid_completed_cases_<userId>`), with `AbortController` race protection on account switch/logout.
- **End-to-End Profile Management:** Supports email/password JWT auth, Google OAuth, `PATCH /api/auth/profile` (preserving custom roles like `Investment Director`), and a **Delete Profile** confirmation modal backed by `DELETE /api/auth/profile` that permanently removes the user account and cascades deletion across all associated cases.

---

## Tech Stack

| Layer | Technologies (`engine-core`) |
| :--- | :--- |
| **Frontend UI** | React 19, Vite, Tailwind CSS v4, Lucide React, Recharts, Framer Motion |
| **PDF & Print Export** | `@react-pdf/renderer` (`DossierPdfDocument.jsx`, `ComparePdfDocument.jsx`), Print CSS (`PrintableReport.jsx`) |
| **Real-Time Transport** | Socket.io (`useCaseSocket.js`) + authenticated polling fallback |
| **Backend API** | Node.js (v18+), Express |
| **Database** | MongoDB Atlas, Mongoose (with user-scoped in-memory cache fallback) |
| **AI Orchestration** | LangGraph (`pitchvaneGraph.js`), Groq LLM inference (with Gemini fallback router in `config/models.js`) |
| **RAG & Grounding** | ChromaDB (`ingestion/` deterministic upsert), Tavily Search API, `verifyGrounding.js` |
| **Authentication** | JWT (`jsonwebtoken`), `bcryptjs`, Google OAuth |
| **Companion Service** | `voice-pipeline/` — Express (port 3000), React/Vite/TanStack (Bun), Supabase Postgres, Boson AI, Anthropic, Clerk, LiveKit |

---

## API Endpoints (`engine-core/backend`)

| Method | Endpoint | Description | Protected |
| :--- | :--- | :--- | :---: |
| `POST` | `/api/cases` | Creates a case and starts the 4-agent parallel diligence pipeline | Yes (JWT) |
| `POST` | `/api/cases/parse-document` | Extracts clean text from uploaded `PDF`, `DOCX`, or `PPTX` decks | Yes (JWT) |
| `GET` | `/api/cases` | Lists historical diligence cases owned by the authenticated user | Yes (JWT) |
| `GET` | `/api/cases/stats` | Returns total cases, completed count, and average score for the user | Yes (JWT) |
| `GET` | `/api/cases/:id` | Fetches a complete dossier by case ID (user-scoped) | Yes (JWT) |
| `DELETE` | `/api/cases/:id` | Deletes a saved case owned by the authenticated user | Yes (JWT) |
| `POST` | `/api/auth/register` | Registers a new analyst / partner account | No |
| `POST` | `/api/auth/login` | Authenticates via email/password and returns JWT | No |
| `POST` | `/api/auth/google` | Verifies Google OAuth credential and signs session JWT | No |
| `GET` | `/api/auth/me` | Returns the currently authenticated user session | Yes (JWT) |
| `PATCH` | `/api/auth/profile` | Updates `name`, `organization`, and `role` in MongoDB & refreshes JWT | Yes (JWT) |
| `DELETE` | `/api/auth/profile` | Permanently deletes user account and cascades deletion to all associated cases | Yes (JWT) |

---

## Getting Started (Local Development)

### Prerequisites
- **Node.js v18+** and **npm**
- **MongoDB Atlas** URI (or local MongoDB instance)
- API keys for **Groq** and **Tavily** (plus optional **Gemini API Key** and **Google OAuth Client ID**)

### 1. Clone the Repository

```bash
git clone https://github.com/Rohinish048/VerdictGrid.git
cd VerdictGrid
```

### 2. Start the Backend (`engine-core/backend`)

```bash
cd engine-core/backend
npm install
cp .env.example .env
```

Fill in `engine-core/backend/.env`:

```env
GROQ_API_KEY=gsk_your_groq_api_key_here
TAVILY_API_KEY=tvly_your_tavily_api_key_here
MONGODB_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/verdictgrid
JWT_SECRET=your_jwt_secret_key_here
```

Run the backend server:

```bash
npm run dev
# Express + Socket.io running on http://localhost:5000
```

### 3. Start the Frontend (`engine-core/frontend`)

In a second terminal:

```bash
cd engine-core/frontend
npm install
cp .env.example .env
```

Fill in `engine-core/frontend/.env`:

```env
VITE_GOOGLE_CLIENT_ID=your_google_oauth_client_id
```

Run the Vite dev server:

```bash
npm run dev
# Frontend running on http://localhost:5173
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### 4. Vector Ingestion (`engine-core/ingestion`)

Add `.txt`, `.md`, `.csv`, or `.json` benchmark files inside `engine-core/ingestion/data/` and run:

```bash
cd engine-core/ingestion
node pushToChroma.js
```

Deterministic chunk IDs and `collection.upsert()` prevent duplicate chunk bloat across re-runs.

### 5. Companion Service: `voice-pipeline/`

The `voice-pipeline/` directory contains the independent thesis-testing voice interview service (Express on port `3000`, React/Vite/TanStack frontend using Bun, Supabase Postgres, Boson AI, Anthropic, and Clerk). Refer to `voice-pipeline/README.md` if you plan to configure Supabase migrations and voice API keys separately.

---

## Operational Notes

- **Secrets & Safety:** `.gitignore` excludes all `.env` files, build outputs, and local credentials. Verify no active API keys are staged before pushing.
- **Offline DB Fallback:** `CaseStore.js` and `UserStore.js` include in-memory `Map` fallbacks if MongoDB is temporarily disconnected, though full persistence across server restarts requires an active `MONGODB_URI`.
- **Verification Build Checks:** Run `npm run build` and `npm run lint` inside `engine-core/frontend` to verify production bundling before deploying.

---

## License

This project is released under the **MIT License**. See the `LICENSE` file for details.