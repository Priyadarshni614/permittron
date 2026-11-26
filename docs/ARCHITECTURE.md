# PERMITTRON System Architecture

PERMITTRON uses a **hybrid AI + deterministic execution pipeline** designed to prevent hallucinated schedules, isolate secondary agent failures, and keep source provenance transparent.

## High-Level Flow

```text
React 19 Frontend (Vite + Tailwind CSS + Leaflet)
   │  Authorization: Bearer <Firebase ID Token>
   ▼
Express API Server (`server.ts` / `server/app.ts`)
   ├── Security Layer: Origin-validated CORS, Rate Limiters, Zod Validation, Auth Middleware
   ├── `/api/analyze` & `/api/analyze/stream` (SSE)
   │     ├── 1. Cache & In-Flight Deduplication (`TtlCache`, `inFlightAnalyses`)
   │     ├── 2. Parallel Web Search (`parallel-web`, bounded concurrency = 3, TTL = 15m)
   │     │      └─ Sorts official `.gov` / film office URLs first
   │     ├── 3. Unified Research Agent (`gemini-4-hydrogen` -> fallback `gemini-3.1-flash-lite`)
   │     │      └─ Zod-validated extraction + URL/date provenance resolution
   │     ├── 4. Deterministic Business-Day Timeline Agent (`server/utils/businessDays.ts`)
   │     │      └─ Excludes weekends, US federal holidays & custom holidays
   │     ├── 5. Deterministic Feasibility Scoring Agent (`server/agents/feasibilityAgent.ts`)
   │     │      └─ Computes 0-100 score, primary blocker & risk register
   │     └── 6. Isolated Secondary Agents (warnings[] on failure, never abort core analysis)
   │            ├── Alternative Location Agent (when status != FEASIBLE or score < 75)
   │            ├── Fee Estimation Agent (`calculateBaselineFees` + optional AI refinement)
   │            ├── GIS Mapping Agent (coordinates, hospital proximity, FAA/local airspace)
   │            └── Document Package Generator (`runDocumentGenerationAgent`)
   ├── `/api/maps-grounding`, `/api/chat`, `/api/transcribe`
   └── `/live` WebSocket Proxy (`gemini-3.8-live`)
```

## Provenance & Reliability Model

Every permit, regulation, insurance requirement, and mapping artifact carries an explicit `verification_status`:

| Status | Meaning |
|---|---|
| `VERIFIED_SOURCE` | Grounded directly in a retrieved official `.gov`/film commission URL or verified landmark dataset. Preserves `source_url` and `source_date`. |
| `AI_SYNTHESIS` | Synthesized from AI permitting knowledge without a direct live retrieved source link; users are advised to verify locally. |
| `ESTIMATE` | Deterministic or AI-assisted modeled estimate (such as municipal fee brackets or offset staging zones). |
| `UNCONFIRMED` | Required item whose processing lead time (`processing_days: null`) or status was unstated in published sources. |

### Secondary Agent Failure Isolation

`runUnifiedResearchAgent` represents the core required extraction step; if Gemini is unavailable or returns schema-invalid JSON, it throws an `ExternalServiceError` (`502`) rather than fabricating fake regulatory permits. Secondary enrichment steps (`runAlternativeAgent`, `runFeeEstimationAgent`, `runMappingAgent`) catch errors, emit structured warnings in `AnalysisResponse.warnings` (and `warning` SSE events), and return safe baseline estimates or empty lists.

## Performance Controls

- **Bounded Concurrency**: `mapWithConcurrency(queriesToRun, 3, ...)` prevents bursting external search APIs.
- **Multi-Layer Caching**:
  - `parallelSearchCache` (15-minute TTL, max 200 entries)
  - `analysisResponseCache` (10-minute TTL, max 100 entries) + `inFlightAnalyses` request coalescing
  - `mapsGroundingCache` (10-minute TTL, max 150 entries)
- **Request Timeouts & Retries**: All Gemini and Parallel calls enforce `withTimeout` bounds and exponential-backoff retries with automatic failover to `gemini-3.1-flash-lite`.
- **Client Request Deduplication**: Frontend submissions use `AbortController` to cancel superseded in-flight analyses.
