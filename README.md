# VerdictGrid — Autonomous Multi-Agent AI Due Diligence Platform

**VerdictGrid** is a full-stack venture due diligence platform that turns raw startup pitches and pitch decks (`PDF`, `DOCX`, `PPTX`, or plain text) into structured, citation-backed Investment Committee (IC) dossiers. It orchestrates **4 concurrent LangGraph specialist agents**—**Market Analyst**, **Competitor Scout**, **Financial Modeler**, and **Risk Assessor**—backed by **Tavily live web search**, **ChromaDB vector RAG**, **dual-pass cross-agent discrepancy synthesis**, and real-time **Socket.io** streaming telemetry.

The repository is organized as a two-service monorepo with **`engine-core/`** powering the primary multi-agent diligence platform and **`voice-pipeline/`** housing the companion AI thesis-testing voice interview service (`diligence-agent`).

> **Scope Note:** VerdictGrid is an AI-assisted investment research, screening, and memo-drafting tool. Generated verdicts, conviction scores, and benchmark comparisons are grounded in retrieved web and vector sources and should still be verified against primary deal rooms and original filings before making investment decisions.

---

## Live Preview & Screenshots

- **Core Stack (`engine-core`):** React 19 · Vite · Tailwind CSS v4 · Node.js / Express · Socket.io · MongoDB Atlas · LangGraph · Groq · Tavily · ChromaDB · JWT & Google OAuth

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
| ![Investment Memo tab with 7.8/10.0 conviction score, 5-axis radar chart, and executive thesis](./assets/07-dossier-memo.png) | ![Debate & Risks tab showing Consensus cards, Tension contradiction callout, and Risk Assessor breakdown](./assets/08-dossier-debate.png) |

### 5. Head-to-Head Deal Battle & Comparator

![Deal Battle and Comparator comparing VerdictGrid AI vs DockFlow AI with IC Arbiter allocation split and overlaid radar](./assets/09-deal-battle.png)

---

## Repository Layout

VerdictGrid is structured as a two-service monorepo separating the core multi-agent due diligence engine from the real-time voice-interview service.

```text
VerdictGrid/
├── engine-core/                # Multi-agent pitch & deck due diligence platform
│   ├── backend/                # Express API, LangGraph swarm, RAG & MongoDB Atlas
│   ├── frontend/               # React 19, Vite, Tailwind v4 & Socket.io UI
│   └── ingestion/              # Document chunking & ChromaDB embedding pipeline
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
        Chunk["Ingestion Pipeline\n(loadDocs → chunk → pushToChroma)"]
        Chroma[("ChromaDB\nVector Benchmarks")]
        Socket["Socket.io Streaming Gateway"]
    end

    subgraph Swarm ["2. Parallel LangGraph Agent Swarm"]
        Orch["pitchvaneGraph.js\nState Machine Orchestrator"]
        A1["Agent 01: Market Analyst\n(TAM • CAGR • Timing)"]
        A2["Agent 02: Competitor Scout\n(Moat • Incumbents)"]
        A3["Agent 03: Financial Modeler\n(Margins • LTV/CAC • Runway)"]
        A4["Agent 04: Risk Assessor\n(Regulatory • Key-Person)"]
        Tavily["Tavily Live Web Search API"]
    end

    subgraph Synthesis ["3. Grounding Verification & Dual-Pass Audit"]
        Verify["verifyGrounding.js\nCitation Hygiene & Source Mapping"]
        Synth["synthesizer.js\nConsensus • Tension • Conviction Score"]
    end

    subgraph Deliverables ["4. Persistence & IC Deliverables"]
        Mongo[("MongoDB Atlas\n(Cases & User Profiles)")]
        Dossier["Interactive IC Dossier\n(Memo • Radar • Debate & Risks)"]
        Compare["Deal Battle Comparator\n(IC Arbiter Allocation Split)"]
        PDF["1-Click Printable IC Report (PDF)"]
    end

    Input --> UI --> Socket --> Orch
    Input --> Chunk --> Chroma
    Chroma --> A1 & A2 & A3 & A4
    Orch --> A1 & A2 & A3 & A4
    A1 & A2 & A3 & A4 <--> Tavily
    A1 & A2 & A3 & A4 --> Verify --> Synth
    Synth --> Mongo
    Synth --> Socket --> Dossier
    Mongo --> Dossier & Compare
    Dossier --> PDF
```

---

## Key Capabilities

### 1. Autonomous 4-Agent Diligence Swarm
| Agent | Focus Area | Key Evaluation Dimensions | Grounding Protocol |
| :--- | :--- | :--- | :--- |
| **01 · Market Analyst** | Industry Size & Momentum | TAM, CAGR, customer pain, market timing | Tavily live web crawl + ChromaDB benchmarks |
| **02 · Competitor Scout** | Moat & Defensibility | Direct incumbents, differentiation, switching barriers | Live competitor lookup + vector context |
| **03 · Financial Modeler** | Unit Economics & Runway | Gross margins, LTV/CAC, payback period, burn & raise adequacy | SaaS benchmark grounding + unit-math checks |
| **04 · Risk Assessor** | Regulatory & Downside Audit | Compliance (e.g., UFLPA/CSDDD), key-person & adoption risks | Regulatory search + downside scoring |

### 2. War Room Intake, Demo Loaders & Live Streaming
- **Multi-Format Input:** Accepts raw pitch text alongside `PDF`, `DOCX`, and `PPTX` deck uploads (up to 20MB).
- **1-Click Demo Cases & Sample Access:** Quick-load demo pitches (`CargoPulse Demo Deck`, `Telehealth & Remote Monitoring`) inside the War Room, or jump straight into `/dossiers/verdictgrid-demo` from the landing page without signing in.
- **Session Reset & Telemetry:** Dedicated **`Reset Chat for New Pitch`** control paired with real-time `Socket: Streaming`, `4 Agents Active`, and `AI Engine: Ready` status indicators.

### 3. Citation Hygiene & Single-Agent Inspector
- **Clickable Inline Citations:** Source tags render as clean `[1]`, `[2]`, `[3]` badges with external verification links across both the War Room cards and full dossier views.
- **Deep-Dive Inspector:** Clicking any specialist card opens an isolated inspection view showing structured subsections, the **Verified Data Citations** sidebar, and live node telemetry (`langgraph_financial`, `Tavily + Chroma RAG`, audit status).

### 4. Reconciled IC Dossier, Debate Synthesis & PDF Export
- **Conviction Scoring & Radar:** Standardized `/ 10.0` conviction gauge paired with a 5-axis radar chart (**Market Sizing**, **Moat Strength**, **Unit Economics**, **Risk Profile**, **Conviction**) and clear recommendation callouts.
- **Consensus vs. Tension Audit:** Highlights cross-agent agreement (green **CONSENSUS** cards) alongside flagged contradictions (red **TENSION** callouts, e.g., Risk vs. Unit Economics) plus expandable Risk Assessor findings.
- **1-Click Export Report:** Print-optimized stylesheet (`PrintableReport.jsx`) for clean Investment Committee PDF exports.

### 5. Deal Flow Pipeline & Head-to-Head Deal Battle
- **Multi-Case Management:** Filter analyzed deals with **`All`**, **`8+: High Conviction`**, **`6-8: Med Conviction`**, and **`Under 6: Low Conviction`**, search by keyword/sector, track 4/4 agent completion bars, and delete stale cases.
- **Deal Battle Comparator (`/compare`):** Pit any two deals head-to-head with an **IC Arbiter** allocation split (e.g., `52% / 48%`), side-by-side strengths, and an overlaid diligence radar.

### 6. End-to-End Authentication & Live Profile Persistence
- **Auth & Prefill Handoff:** Email/password JWT auth + Google OAuth, plus landing-page email prefill handoff to `/auth` (`sessionStorage` cleanup on load).
- **Working Profile Persistence:** Full `PATCH /api/auth/profile` backend route backed by `UserStore.updateUser(...)` with password stripping, refreshed JWT issuance, and live `AuthContext` + `localStorage` (`verdictgrid_auth_user`) sync across the profile page and top navbar.

---

## Tech Stack

| Layer | Technologies (`engine-core`) |
| :--- | :--- |
| **Frontend UI** | React 19, Vite, Tailwind CSS v4, Lucide React |
| **Real-Time Transport** | Socket.io (`useCaseSocket.js`) |
| **Backend API** | Node.js (v18+), Express |
| **Database** | MongoDB Atlas, Mongoose (with in-memory `UserStore` fallback) |
| **AI Orchestration** | LangGraph (`pitchvaneGraph.js`), Groq LLM inference |
| **RAG & Grounding** | ChromaDB (`ingestion/`), Tavily Search API, `verifyGrounding.js` |
| **Authentication** | JWT (`jsonwebtoken`), `bcryptjs`, Google OAuth |
| **Companion Service** | `voice-pipeline/` — Express (port 3000), React/Vite/TanStack (Bun), Supabase Postgres, Boson AI, Anthropic, Clerk, LiveKit |

---

## API Endpoints (`engine-core/backend`)

| Method | Endpoint | Description | Protected |
| :--- | :--- | :--- | :---: |
| `POST` | `/api/cases/analyze` | Initiates the 4-agent parallel diligence pipeline | No |
| `GET` | `/api/cases` | Lists historical diligence cases for the user | Yes (JWT) |
| `GET` | `/api/cases/:id` | Fetches a complete dossier by case ID | No |
| `GET` | `/api/cases/stats` | Returns total cases, completed count, and average score | Yes (JWT) |
| `POST` | `/api/auth/register` | Registers a new analyst / partner account | No |
| `POST` | `/api/auth/login` | Authenticates via email/password and returns JWT | No |
| `POST` | `/api/auth/google` | Verifies Google OAuth credential and signs session JWT | No |
| `GET` | `/api/auth/me` | Returns the currently authenticated user session | Yes (JWT) |
| `PATCH` | `/api/auth/profile` | Updates `name`, `organization`, and `role` in MongoDB & refreshes JWT | Yes (JWT) |

---

## Getting Started (Local Development)

### Prerequisites
- **Node.js v18+** and **npm**
- **MongoDB Atlas** URI (or local MongoDB instance)
- API keys for **Groq** and **Tavily** (plus optional **Google OAuth Client ID**)

### 1. Clone the Repository

```bash
git clone [https://github.com/Rohinish048/VerdictGrid.git](https://github.com/Rohinish048/VerdictGrid.git)
cd VerdictGrid
```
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

### 4. Companion Service: `voice-pipeline/`

The `voice-pipeline/` directory contains the independent thesis-testing voice interview service (Express on port `3000`, React/Vite/TanStack frontend using Bun, Supabase Postgres, Boson AI, Anthropic, and Clerk). Refer to `voice-pipeline/README.md` if you plan to configure Supabase migrations and voice API keys separately.

---

## Operational Notes

- **Secrets & Safety:** `.gitignore` excludes all `.env` files, build outputs, and local credentials. Verify no active API keys are staged before pushing.
- **Offline DB Fallback:** `UserStore.js` includes an in-memory `Map` fallback if MongoDB is temporarily disconnected, though full persistence across server restarts requires an active `MONGODB_URI`.
- **Verification Build Checks:** Run `npm run build` and `npm run lint` inside `engine-core/frontend` to verify production bundling before deploying.

---

## License

This project is released under the **MIT License**. See the `LICENSE` file for details.