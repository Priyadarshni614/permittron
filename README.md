# PERMITTRON — AI Film Production Feasibility & Permitting Engine

PERMITTRON helps filmmakers, line producers, and location scouts determine whether a filming location is legally, logistically, and temporally shootable before committing production resources.

It combines **Google Gemini** (`@google/genai`), **Parallel Web Search** (`parallel-web`), **Google Maps Grounding**, **Firebase Authentication**, and **Cloud Firestore** inside a hybrid architecture: live web search retrieves municipal and film-office rules, Gemini synthesizes structured requirements validated with Zod, and deterministic TypeScript engines calculate business-day deadlines and feasibility scores.

---

## Key Capabilities

- **Official-Source Research & Provenance Tracking**: Searches municipal film commissions, park authorities, and aviation portals via Parallel Web Search with bounded concurrency (`mapWithConcurrency`). Every extracted requirement carries an explicit provenance tag (`VERIFIED_SOURCE`, `AI_SYNTHESIS`, `ESTIMATE`, or `UNCONFIRMED`), source URL, and publication date when available.
- **Business-Day Timeline Engine**: Computes permit filing windows in business days excluding weekends, US federal municipal holidays (with observed weekend shifts), and user-configurable holidays. Never guesses unstated lead times (`NEEDS_CONFIRMATION` when `processing_days` is `null`).
- **Deterministic Feasibility Scoring**: Evaluates 0–100 readiness across Timeline (45%), Permits (25%), Regulations (20%), and Insurance (10%), identifying the primary blocker and actionable mitigations.
- **Alternative Locations, Fee Modeling & GIS Mapping**: Recommends faster nearby locations when a shoot is at risk or infeasible, calculates transparent modeled fee estimates, renders Leaflet tactical maps (hospital, staging, airspace), and generates submission-ready document templates.
- **Multimodal AI Scouting**: Includes Google Maps Grounding, multi-turn permitting counsel chat (`gemini-4-hydrogen`, `gemini-3.1-flash-lite`, `gemini-3.1-pro-preview`), location audio memo transcription (`gemini-3.5-transcribe`), and authenticated real-time Live Voice assistance (`gemini-3.8-live`).

---

## Architecture & Documentation

Detailed technical documentation is maintained under [`docs/`](./docs):

- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — Hybrid multi-agent pipeline, bounded concurrency, TTL caching, and provenance model.
- [`docs/SECURITY.md`](./docs/SECURITY.md) — Firebase ID token verification, WebSocket origin & token validation, rate limiting, CORS, payload validation, and Firestore ownership rules.
- [`docs/API.md`](./docs/API.md) — Endpoint reference, Zod schemas, SSE stream events, and error codes.

---

## Quick Start

### Prerequisites

- Node.js 20+ and npm
- Google Gemini API key (`GEMINI_API_KEY`)
- Parallel Web Search API key (`PARALLEL_API_KEY`)
- Firebase project config (`firebase-applet-config.json`)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and populate your server-side credentials (never commit `.env`):

```env
GEMINI_API_KEY=your_gemini_api_key
PARALLEL_API_KEY=your_parallel_api_key
ALLOWED_ORIGINS=http://localhost:3000
PORT=3000
```

### 3. Run Development Server

```bash
npm run dev
```

The Express API server and Vite dev middleware run together on port `3000`.

---

## Verification, Linting & Testing

PERMITTRON includes a full automated Vitest + Supertest suite covering business-day math, timeline & feasibility engines, permit provenance extraction, API auth/validation/CORS/rate limiting, WebSocket authentication, AI/Search failure isolation, and Firestore security rules—without making paid API calls.

```bash
# Run TypeScript typechecking
npm run lint

# Run automated unit & API integration tests (mocked AI/Search)
npm test

# Validate Firestore security rules with @firebase/eslint-plugin-security-rules
npx eslint firestore.rules

# Build production bundle
npm run build
```

---

## Security Highlights

- All `/api/*` AI and permitting routes (except public `GET /api/health`) verify Firebase ID tokens via `firebase-admin/auth`.
- Live Voice WebSocket upgrades (`/live`) verify both allowed `Origin` headers and Firebase ID tokens, enforcing idle and max-session timeouts plus message rate limits.
- Incoming payloads are validated with strict Zod schemas and route-scoped Express body size limits (`256KB` default, `10MB` for audio uploads).
- Cloud Firestore rules (`firestore.rules`) deny access by default, enforce verified authentication (`email_verified == true`), isolate user projects and chat histories (`userId == request.auth.uid`), and enforce immutable ownership/timestamp fields.
