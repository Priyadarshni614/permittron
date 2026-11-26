# PERMITTRON API Reference

All endpoints under `/api/*` enforce origin-validated CORS, rate limiting, JSON payload bounds (`256KB` default, `10MB` for `/api/transcribe`), and structured JSON error responses (`{ error, code, details? }`).

Except for `GET /api/health`, all endpoints require a valid Firebase ID token:

```http
Authorization: Bearer <firebase_id_token>
```

---

## Endpoints

### `GET /api/health` (Public)

Returns service liveness and integration configuration flags (no secrets).

**Response (`200 OK`)**
```json
{
  "status": "ok",
  "service": "PERMITTRON API",
  "timestamp": "2026-06-01T12:00:00.000Z",
  "integrations": {
    "gemini": { "configured": true, "model": "gemini-4-hydrogen" },
    "parallel": { "configured": true, "sdk": "parallel-web" }
  }
}
```

---

### `POST /api/analyze` (Authenticated, Rate Limit: 10/min)

Runs the full permitting research, business-day timeline, feasibility scoring, fee modeling, GIS mapping, and document template pipeline and returns the complete `AnalysisResponse`.

**Request Body (`ProductionInputSchema`)**
```json
{
  "location": "Santa Monica Pier, CA",
  "shootDate": "2026-08-20",
  "shootDurationDays": 2,
  "crewSize": 25,
  "shootType": "Commercial",
  "requirements": {
    "dayShoot": true,
    "nightShoot": false,
    "drone": true,
    "roadUsage": false,
    "publicSpace": true,
    "largeEquipment": false,
    "specialEffects": false,
    "stunts": false,
    "notes": ""
  },
  "holidays": ["2026-08-14"]
}
```

---

### `POST /api/analyze/stream` (Authenticated, Rate Limit: 10/min)

Accepts the same `ProductionInputSchema` payload and streams Server-Sent Events (`text/event-stream`):

- `event: step` — Stage progress updates (`detecting_jurisdictions`, `searching_parallel`, `permit_agent`, `timeline_engine`, `feasibility_engine`, `alternative_agent`, `logistics_and_budget`, `completed`)
- `event: query_dispatched` — Individual search query dispatched
- `event: source_found` — Discovered official/web reference metadata
- `event: warning` — Non-fatal secondary agent or partial search degradation notices
- `event: complete` — Final serialized `AnalysisResponse`
- `event: error` — Sanitized `{ code, message }` error payload if core pipeline fails
- `event: done` — Stream termination marker

---

### `POST /api/maps-grounding` (Authenticated, Rate Limit: 30/min)

Queries `gemini-4-hydrogen` with the `googleMaps` grounding tool for nearby municipal film desks and facilities.

**Request Body (`MapsGroundingRequestSchema`)**
```json
{
  "query": "Los Angeles film permit office near Hollywood",
  "latitude": 34.0928,
  "longitude": -118.3287
}
```

---

### `POST /api/chat` (Authenticated, Rate Limit: 30/min)

Multi-turn film permitting counsel chat supporting `gemini-4-hydrogen`, `gemini-3.1-flash-lite`, and `gemini-3.1-pro-preview`.

**Request Body (`ChatRequestSchema`)**
- `messages`: `Array<{ role: 'user' | 'model'; content: string }>` (1–50 messages, max 8000 chars each)
- `model`: optional allowed model identifier
- `systemInstruction`: optional custom instruction (max 2000 chars)
- `productionContext`: optional active `AnalysisResponse` context

---

### `POST /api/transcribe` (Authenticated, Rate Limit: 30/min, Max Body: 10MB)

Transcribes voice scouting memos using `gemini-3.5-transcribe`.

**Request Body (`TranscribeRequestSchema`)**
- `audioData`: valid base64 string (max ~7MB binary equivalent)
- `mimeType`: `audio/webm`, `audio/mp4`, `audio/mpeg`, `audio/mp3`, `audio/wav`, or `audio/ogg` (optional codec parameters allowed)

---

### `WS /live` (Authenticated WebSocket)

Real-time bidirectional voice proxy to `gemini-3.8-live`. Requires an allowed `Origin` header and `?token=<firebase_id_token>` (or `Authorization: Bearer ...` header).

---

## Standard Error Codes

| HTTP Status | Code | Meaning |
|---|---|---|
| `400` | `VALIDATION_ERROR` / `MALFORMED_JSON` | Invalid request body or malformed JSON |
| `401` | `AUTHENTICATION_REQUIRED` | Missing, invalid, or expired Firebase ID token |
| `403` | `CORS_ORIGIN_FORBIDDEN` | Request origin blocked by CORS policy |
| `404` | `NOT_FOUND` | Unknown `/api/*` endpoint |
| `413` | `PAYLOAD_TOO_LARGE` | Request body exceeded route size limit |
| `429` | `RATE_LIMIT_EXCEEDED` | Per-user/IP rate limit exceeded |
| `502` / `503` | `EXTERNAL_SERVICE_ERROR` | Upstream AI/search timeout, failure, or missing configuration |
| `500` | `INTERNAL_ERROR` | Sanitized unexpected server error |
