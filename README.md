# 🎬 PERMITTRON

### AI-Powered Film Production Feasibility & Permitting Intelligence

PERMITTRON is an agentic AI platform designed to help filmmakers, producers, and location scouts determine whether a filming location is legally, logistically, and temporally feasible before committing production resources.

The platform combines **Google Gemini**, **Google Maps grounding**, **Firebase / Cloud Firestore**, and the **Parallel Search API** to research film regulations, identify permitting risks, calculate production feasibility, generate production documents, and assist location scouts through an AI-powered workflow.

Built for the **Agentic Cinema: The Blockbuster Hackathon — Parallel Track**.

---

## 🌐 Live Demo

**PERMITTRON:**  
https://permittron.ai.studio

---

## 🎯 The Problem

Film permitting information is fragmented across municipal websites, film commissions, park authorities, police departments, transportation agencies, and other government sources.

A filmmaker may find the perfect location only to later discover:

- Permit processing times exceed the available production window
- Additional insurance coverage is required
- Drone operations require additional authorization
- Night filming is restricted
- Community notification is required
- Multiple agencies have jurisdiction over the same location

Independent filmmakers often lack dedicated legal and location-management teams to research these requirements.

PERMITTRON turns this fragmented information into actionable production intelligence.

---

## 💡 What PERMITTRON Does

PERMITTRON analyzes a proposed filming location and production requirements to help answer one critical question:

> **Can we actually shoot here?**

The platform provides:

### 🔎 Regulatory Research

PERMITTRON uses the **Parallel Search API at runtime** to search for relevant municipal regulations, film commission information, permit requirements, and other production-related sources.

### 🧠 Gemini-Powered Analysis

Google Gemini processes the retrieved information and converts fragmented regulatory information into structured production intelligence.

The system can identify:

- Relevant jurisdictions
- Permit requirements
- Processing timelines
- Production restrictions
- Insurance requirements
- Potential blockers

### 📊 Feasibility Scoring

PERMITTRON generates a **0–100 production feasibility score** based on major risk categories such as:

- Timeline
- Permits
- Regulations
- Insurance

Critical calculations are handled using deterministic application logic rather than relying entirely on LLM-generated calculations.

### 📅 Timeline Analysis

The application evaluates production dates against permit-processing requirements to identify:

- Filing deadlines
- Timeline risks
- Insufficient preparation windows
- Potential production blockers

### 📄 Production Document Generation

PERMITTRON uses Gemini to assist with generating production-related documents and structured guidance based on the analyzed requirements.

### 🗺️ Location Intelligence

Google Maps grounding and interactive mapping provide additional geographic context for production planning.

### 🎙️ AI Scouting

PERMITTRON integrates Gemini-powered multimodal capabilities to support more natural interaction during the location-scouting workflow.

### 🔐 Saved Production Projects

Firebase Authentication and Cloud Firestore allow users to authenticate and persist project information.

---

# 🏗️ Architecture

```text
                         ┌─────────────────────┐
                         │      Filmmaker      │
                         └──────────┬──────────┘
                                    │
                                    ▼
                         ┌─────────────────────┐
                         │  PERMITTRON Web UI  │
                         │ React + TypeScript  │
                         └──────────┬──────────┘
                                    │
                                    ▼
                         ┌─────────────────────┐
                         │ Node.js / Express   │
                         │      Backend        │
                         └──────┬────────┬─────┘
                                │        │
                   ┌────────────┘        └────────────┐
                   ▼                                  ▼
        ┌─────────────────────┐            ┌─────────────────────┐
        │   Parallel Search   │            │    Google Gemini    │
        │       API           │            │  @google/genai SDK  │
        └──────────┬──────────┘            └──────────┬──────────┘
                   │                                  │
                   ▼                                  ▼
        Municipal / regulatory              Regulatory synthesis
        web research                        AI reasoning
                                            document generation
                                            multimodal interaction
                                                    │
                                                    ▼
                                         ┌─────────────────────┐
                                         │ Google Maps         │
                                         │ Grounding           │
                                         └─────────────────────┘

                         ┌─────────────────────┐
                         │ Firebase /         │
                         │ Cloud Firestore    │
                         │ Authentication     │
                         └─────────────────────┘
```

---

# 🤖 Google Technology Integration

PERMITTRON actively uses Google's AI technology at runtime.

## Google GenAI SDK

The backend uses the official Google GenAI SDK:

```ts
import { GoogleGenAI } from "@google/genai";
```

Gemini is called from the application backend for AI-powered analysis and generation.

For example:

```ts
client.models.generateContent(...)
```

Gemini is used for tasks including:

- Regulatory information synthesis
- Production feasibility analysis
- Structured information extraction
- Production document generation
- Conversational assistance
- Multimodal scouting workflows

PERMITTRON does not simply mention Gemini in this README — the Google GenAI SDK is imported and called directly by the application's runtime code.

---

## 🗺️ Google Maps Grounding

PERMITTRON also uses Google Maps grounding through Gemini for location-aware research.

The backend configures the Google Maps tool:

```ts
tools: [{ googleMaps: {} }]
```

This provides geographic context for location and production planning.

---

## 🔥 Firebase & Cloud Firestore

PERMITTRON uses Firebase services for application functionality including:

- User authentication
- Saved projects
- Persistent production data
- Saved application sessions

Cloud Firestore operations are performed directly by the application at runtime.

---

# ⚡ Parallel Integration

PERMITTRON was built for the **Parallel Partner Track**.

The application actively uses the **Parallel Search API at runtime** through the official `parallel-web` SDK.

## Parallel SDK

The backend imports Parallel:

```ts
import { Parallel } from "parallel-web";
```

The application initializes the Parallel client using the configured API key and performs searches through:

```ts
await client.search(...)
```

Parallel is used to retrieve relevant web information for the production-permitting research workflow.

### Why Parallel?

Film regulations are distributed across many sources.

A production may need information from:

- Municipal websites
- Film commissions
- Park authorities
- Government agencies
- Transportation authorities
- Public regulatory documents

Parallel allows PERMITTRON to retrieve relevant information before Gemini transforms the research into structured production intelligence.

The core workflow is:

```text
Production Request
        ↓
Parallel Search API
        ↓
Relevant Regulatory Sources
        ↓
Google Gemini
        ↓
Structured Requirement Extraction
        ↓
Deterministic Validation
        ↓
Feasibility Score + Blockers + Actions
```

Parallel is therefore part of PERMITTRON's runtime research pipeline rather than being used only during development.

---

# 🧮 Deterministic Feasibility Engine

PERMITTRON follows a hybrid AI architecture.

Generative AI is used for understanding regulatory information, while deterministic application logic handles calculations where consistency is critical.

The conceptual feasibility model is:

```text
Feasibility Score =
100
- Timeline Risk
- Permit Risk
- Regulation Risk
- Insurance Risk
```

This architecture reduces dependence on an LLM for critical calculations such as date comparisons and production deadlines.

---

# 🛠️ Technology Stack

## Frontend

- React
- TypeScript
- Tailwind CSS
- Motion
- Leaflet

## Backend

- Node.js
- Express
- TypeScript
- esbuild

## Google Technologies

- Google Gemini
- `@google/genai`
- Google Maps grounding
- Firebase Authentication
- Cloud Firestore

## Partner Technology

- Parallel Search API
- `parallel-web`

---

# 🚀 Running PERMITTRON Locally

## Prerequisites

Make sure you have:

- Node.js installed
- npm installed
- A Google Gemini API key
- A Parallel API key
- Firebase configuration for the application

---

## 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd permittron
```

Replace `YOUR_GITHUB_REPOSITORY_URL` with the URL of this repository.

---

## 2. Install Dependencies

```bash
npm install
```

---

## 3. Configure Environment Variables

Create a `.env` file in the project root.

```env
GEMINI_API_KEY=your_google_gemini_api_key
PARALLEL_API_KEY=your_parallel_api_key
```

If your local Firebase configuration requires additional environment variables, configure them according to the Firebase configuration used by the application.

> **Never commit real API keys or secrets to the repository.**

---

## 4. Start the Application

```bash
npm run dev
```

Open the local URL displayed in the terminal.

---

# 🔑 Required API Keys

### Google Gemini

A Gemini API key is required for Gemini-powered functionality.

### Parallel

A Parallel API key is required for regulatory web research through the Parallel Search API.

Both integrations are used by the application's runtime code.

---

# 📁 Project Structure

The repository contains the frontend, backend, AI integrations, search integration, Firebase integration, application assets, and configuration required to run PERMITTRON.

Major components include:

```text
PERMITTRON
│
├── Frontend
│   ├── React
│   ├── TypeScript
│   └── Interactive mapping/UI
│
├── Backend
│   ├── Node.js
│   ├── Express
│   ├── Gemini integration
│   └── Parallel integration
│
├── Firebase
│   ├── Authentication
│   └── Cloud Firestore
│
└── Configuration
    ├── package.json
    └── environment configuration
```

---

# 🔒 Security

API secrets are supplied through environment variables and should never be committed to source control.

Before running the project, configure:

```env
GEMINI_API_KEY=...
PARALLEL_API_KEY=...
```

Do not commit your `.env` file.

---

# 🧩 Hackathon Integration Summary

| Requirement | PERMITTRON Implementation |
|---|---|
| Web application | React + TypeScript |
| Google AI | Google Gemini |
| Google SDK | `@google/genai` |
| Google Maps | Gemini Google Maps grounding |
| Authentication | Firebase Authentication |
| Database | Cloud Firestore |
| Partner Track | Parallel |
| Partner SDK | `parallel-web` |
| Partner runtime integration | Parallel Search API |
| Backend | Node.js + Express |
| Hosted demo | https://permittron.ai.studio |

---

# 🧠 What We Learned

Building PERMITTRON reinforced several important lessons.

### Hybrid AI Is More Reliable

LLMs are powerful for interpreting complex information, but deterministic algorithms are better suited for critical calculations such as deadlines and numerical risk calculations.

### Agentic Search Can Transform Public Information

Film regulations are public but highly fragmented. Combining Parallel's search capabilities with Gemini allows PERMITTRON to transform scattered information into structured production intelligence.

### AI Should Produce Actions, Not Just Answers

PERMITTRON is designed around the workflow:

```text
Research
   ↓
Understand
   ↓
Detect Risk
   ↓
Calculate
   ↓
Recommend
   ↓
Act
```

The goal is not simply to summarize regulations but to help production teams decide what to do next.

---

# 🔮 What's Next

Future development of PERMITTRON could include:

- Direct municipal permit filing
- Expanded regulatory coverage
- Drone and airspace intelligence
- Real-time regulatory monitoring
- Production budget risk forecasting
- Collaborative production dossiers
- Additional cities and countries

---

# 🎬 Our Vision

PERMITTRON aims to turn fragmented production regulations into actionable intelligence.

Instead of spending hours navigating government portals, permit documents, insurance requirements, and production restrictions, filmmakers should be able to start with one question:

> **Can we actually shoot here?**

---

## Built for Agentic Cinema: The Blockbuster Hackathon

**Track:** Parallel

**Google:** Gemini / Google GenAI / Firebase / Google Maps Grounding

**Partner:** Parallel Search API

**Live Demo:** https://permittron.ai.studio
