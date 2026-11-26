# PERMITTRON Security Architecture

This document outlines the security controls protecting API keys, user authentication, WebSocket sessions, input handling, and Cloud Firestore data.

## 1. Secrets & Key Isolation

- `GEMINI_API_KEY` and `PARALLEL_API_KEY` are read strictly on the server via `process.env` (`server/services/gemini.ts`, `server/services/parallelSearch.ts`).
- Frontend assets (`src/`) contain zero AI or search API keys and communicate exclusively with Express `/api/*` and `/live` proxy endpoints.
- Error handlers (`getSafePublicErrorMessage` in `server/middleware/errorHandler.ts`) return sanitized public error codes and messages, never exposing stack traces, filesystem paths, or internal environment details.

## 2. Authentication & WebSocket Security

- **API Authentication (`server/middleware/auth.ts`)**: All analysis and AI routes (`/api/analyze`, `/api/analyze/stream`, `/api/chat`, `/api/maps-grounding`, `/api/transcribe`) require `Authorization: Bearer <Firebase ID Token>`. Tokens are verified server-side with `firebase-admin/auth` (`verifyIdToken`) using project ID resolution from `FIREBASE_PROJECT_ID` or `firebase-applet-config.json`.
- **WebSocket Upgrade Auth (`server.ts`)**: Upgrades to `/live` require:
  1. Validated `Origin` header (`isOriginAllowed`).
  2. Verified Firebase ID token via `Authorization` header or `?token=` query parameter.
  - Enforces max payload size (`256KB`), idle timeout (5 min), maximum session duration (15 min), and message rate throttling (120 msgs / 10s).
- **Public Health Check**: `GET /api/health` remains public for platform readiness checks and returns only non-sensitive boolean integration status flags.

## 3. Request Validation, Payload Limits & Rate Limiting

- **CORS (`server/middleware/cors.ts`)**: Validates `Origin` against same-host requests, `ALLOWED_ORIGINS`, and non-production `localhost`/`127.0.0.1` origins. Rejects unknown origins with HTTP `403 CORS_ORIGIN_FORBIDDEN`. Never uses wildcard `*`.
- **Zod Input & Output Validation (`server/validation/schemas.ts`)**:
  - Strict validation for location length, `YYYY-MM-DD` date format, bounded crew size (`1–1000`) and duration (`1–90`), chat history bounds, and audio uploads (strict base64 + normalized audio MIME allowlist: `audio/webm`, `audio/mp4`, `audio/mpeg`, `audio/mp3`, `audio/wav`, `audio/ogg`).
  - All AI JSON outputs pass through `parseAndValidateAiJson` with Zod schemas before touching application state.
- **Route-Scoped Body Limits (`server/app.ts`)**: `256KB` max JSON/urlencoded payload across general API routes; `10MB` scoped specifically to `/api/transcribe`.
- **Rate Limiting (`server/middleware/rateLimit.ts`)**: Per-user (`uid`) / IP-normalized rate limits (`120/min` general API, `10/min` `/api/analyze*`, `30/min` AI feature routes).

## 4. XSS & URL Injection Prevention

- All external URLs from AI or web search outputs pass through `sanitizeHttpUrl` (`server/utils/url.ts` and `src/utils/url.ts`), blocking `javascript:`, `data:`, and non-HTTP(S) schemes.
- Interactive Leaflet map popups (`src/components/InteractiveMapView.tsx`) escape all dynamic strings with `escapeHtml()`.

## 5. Cloud Firestore Ownership & Rules (`firestore.rules`)

- **Default Deny**: `match /{document=**} { allow read, write: if false; }`
- **Verified Identity**: Requires `request.auth != null && request.auth.token.email_verified == true`.
- **Strict Ownership**:
  - `/users/{userId}`: owner-only `get`, `create`, `update`, `delete`; cross-user `list` disabled (`allow list: if false`).
  - `/savedProjects/{projectId}` & `/chatSessions/{sessionId}`: read/list/write restricted to `resource.data.userId == request.auth.uid`. `userId` and `createdAt` are immutable across updates.
- **Schema Allowlists**: Every document type enforces `keys().hasOnly(...)`, `keys().hasAll(...)`, type/length limits, and server `request.time` timestamp equality (`firebase-blueprint.json`).
- Rules are linted with `npx eslint firestore.rules` using `@firebase/eslint-plugin-security-rules`.
