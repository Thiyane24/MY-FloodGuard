# MY-FloodGuard

**Malaysia Multilingual Voice-First Flood Early Warning & AI Rumour Verification System**

> **Prototype Disclaimer:** MY-FloodGuard is a hackathon prototype built for civic accessibility demonstrations. It **does not** replace official hydrological warnings or evacuation orders from **JPS Public Infobanjir**, **MET Malaysia**, or **NADMA**. In any life-threatening emergency in Malaysia, call **MERS 999** or **APM 991** immediately.

Built for the **ATOX × TAMAPUSC Malaysia AI Hackathon 2026** (4–6 December 2026 · Asia Pacific University, Kuala Lumpur).

---

## Hackathon Submission Summary

> Fill in your team details before submitting to **both** required portals by **Sunday, 6 December 2026, 12:00 noon MYT (UTC+8)**.

| Field | Details |
| :--- | :--- |
| **Project Title** | MY-FloodGuard |
| **Event** | ATOX × TAMAPUSC Malaysia AI Hackathon 2026 (with Watcha) |
| **Primary Track** |  **Climate Resilience & Circular Cities** |
| **Team Name** | `Final_Boss` |
| **Team** | `[Thiyane Xavier]` |
| **Team Contact** | `[thiyane24@gmail.com / +60176710951(Whatsapp)]` |
| **Live Prototype URL** | `https://my-floodguard.onrender.com` |
| **Attrax Demo Submission** | `[Confirm submitted before 6 Dec, 12:00 noon MYT]` |
| **Project & PPT Submission** | `[Confirm slides + form submitted before 6 Dec, 12:00 noon MYT]` |
| **Playable Backup Recording** | `[Link to MP4/MOV screen recording with audio]` |
| **Presentation Slides (PDF/PPT)** | `[Link to slide deck & local PDF backup]` |

---

## Table of Contents

1. [The Problem in Malaysia](#1-the-problem-in-malaysia)
2. [Our Solution & Core User Journey](#2-our-solution--core-user-journey)
3. [What AI Contributes — and Where AI Is Strictly Excluded](#3-what-ai-contributes--and-where-ai-is-strictly-excluded)
4. [Key Features](#4-key-features)
5. [System Architecture](#5-system-architecture)
6. [Built-In 12-Step Judge Presentation Mode](#6-built-in-12-step-judge-presentation-mode)
7. [Alignment with the Judging Rubric](#7-alignment-with-the-judging-rubric)
8. [API Reference](#8-api-reference)
9. [Local Setup & Running](#9-local-setup--running)
10. [Testing Evidence & Measured Results vs. Expected Impact](#10-testing-evidence--measured-results-vs-expected-impact)
11. [Repository Structure](#11-repository-structure)
12. [Sources, Models, Tools & Responsible Disclosure](#12-sources-models-tools--responsible-disclosure)
13. [Limitations & Next Steps](#13-limitations--next-steps)
14. [Hackathon Programme & Submission Checklist](#14-hackathon-programme--submission-checklist)

---

## 1. The Problem in Malaysia

During Malaysia's monsoon and flash-flood seasons (including urban events in the Klang Valley, East Coast states, Sabah, and Sarawak), official river-level telemetry exists on open government portals (`api.data.gov.my` / JPS Public Infobanjir). However, last-mile citizens still face three recurring gaps during fast-rising water:

1. **Language & Literacy Barriers:** Elderly residents, migrant workers, and low-literacy households frequently rely on **Tamil (தமிழ்)**, **Mandarin (中文)**, or spoken **Bahasa Melayu / English** rather than dense numerical tables or technical hydrology portals.
2. **Missing Native Voice Support on Devices:** Many phones and laptops lack pre-installed Tamil (or Malay) system text-to-speech voice packs, causing standard browser `speechSynthesis` tools to fail silently or read Tamil Unicode alerts in an English voice.
3. **WhatsApp Rumours vs. Real SOS Calls:** Viral forwarded messages claiming false dam collapses (e.g., *"Empangan Klang Gates pecah!"*) trigger panic, while genuine trapped-resident SOS messages circulate in the same chat groups without clear escalation to **MERS 999** or **APM 991**.

---

## 2. Our Solution & Core User Journey

**MY-FloodGuard** is a full-stack, mobile-first, voice-first civic web application designed with a calm, high-contrast authority layout (inspired by GOV.UK, JPS, and NADMA emergency design systems).

**Core 4-step user journey (zero app install required):**

1. **Inspect Live or Simulated River Level:** View real-time Malaysian JPS river stations via `api.data.gov.my/flood-warning` (filtered by state and sorted `Bahaya → Amaran → Waspada → Normal`) or step through the deterministic 4-stage Replay Simulator (**Sungai Klang @ Jambatan Sulaiman, KL**).
2. **Switch Language & Listen in One Tap:** Toggle instantly across **Bahasa Melayu**, **English**, **中文 (Mandarin)**, and **தமிழ் (Tamil)** with `18px–20px` plain-language alerts, tabular water-level readouts (`31.50 m`), and **one-tap server-side neural voice playback** (WAV audio with pause/resume/stop and progress tracking).
3. **Share to Family on WhatsApp or Mobile QR:** Open a scannable **QR code** encoding the exact station, mode, stage, and language (`?mode=&station=&lang=&stage=`), or tap **Send to Family via WhatsApp** (`wa.me`) with the warning text, top safety action, emergency hotlines, and deep link.
4. **Verify Viral Messages / Screenshots & Ask Grounded Safety Questions:** Paste a forwarded WhatsApp message or upload a screenshot (PNG/JPG/WEBP, max 5 MB) to receive one of **three strict verdicts** cross-checked against active JPS telemetry, or ask Malaysian flood preparedness questions grounded strictly in verified JPS/NADMA/TNB/KKM guidance.

---

## 3. What AI Contributes — and Where AI Is Strictly Excluded

MY-FloodGuard uses a **safety-first hybrid architecture**: deterministic code governs life-safety severity, while generative AI handles unstructured language, multimodal screenshots, and accessible neural speech.

| Responsibility | Engine | Why |
| :--- | :--- | :--- |
| **Flood Severity Classification (`Normal` / `Waspada` / `Amaran` / `Bahaya`)** | **100% Deterministic Rule Engine** (`src/shared/rules.ts`) | Zero hallucination risk. Every card exposes an expandable **Deterministic Rule Trace** (e.g. `water_level_m (28.40m) >= alert_threshold_m (28.00m) -> WASPADA \| NADMA/JPS Standard`). |
| **Upstream Dirty Data Sanitization** | **Deterministic Monotonic Guard** (`server/liveFeed.ts`) | Enforces ascending threshold order (`normal < alert < warning < danger`) when real JPS rows contain inverted upstream threshold numbers. |
| **Locked Civic Terminology & Checklists** | **Verified Static Glossary** (`src/shared/glossary.ts`) | Exact water levels and official acronyms (`JPS`, `NADMA`, `APM`, `MERS 999`, `PPS`, `Waspada`, `Amaran`, `Bahaya`) are preserved across all 4 languages. |
| **Life-Threat SOS Detection Override** | **Deterministic Keyword Guard + AI** (`src/shared/triage.ts`) | Multilingual trapped/distress phrases force `Possible Emergency — Call 999` even if the AI service times out or is unavailable. |
| **Multimodal Rumour & Screenshot Verification** | **Gemini Flash (`gemini-4-hydrogen`)** via `POST /api/rumour/verify` | Extracts structured `place`, `time`, and `event` from messy forwarded text and screenshots, cross-checking against active telemetry with structured JSON schema output and prompt-injection framing. |
| **Grounded Flood Safety Q&A** | **Gemini Flash (`gemini-4-hydrogen`)** via `POST /api/ask` | Translates and summarizes curated NADMA/JPS/TNB/KKM guidance passages in the user's selected language; refuses out-of-scope queries (medical diagnosis, legal, finance, coding, politics). |
| **Native Multilingual Voice Broadcasts** | **Gemini Flash Lite TTS (`gemini-3.8-flash-lite-tts`, `v1beta`)** via `POST /api/tts` | Generates clear native female broadcast WAV audio (`24 kHz`, mono, 16-bit PCM, voice `Kore`) for **Tamil, Bahasa Melayu, Mandarin, and English** regardless of device OS voice packs. |

---

## 4. Key Features

### Dual Data Mode (`Live JPS Feed` + `Replay Simulator`)
- **Live JPS / `data.gov.my` Feed:** Server fetches `https://api.data.gov.my/flood-warning` and supplemental alerts from `https://api.data.gov.my/weather/warning` with an **8-second timeout**, background polling, **3-minute in-memory cache**, state filtering (`All States`, `Kuala Lumpur`, `Selangor`, `Pahang`, `Johor`, `Kelantan`, `Terengganu`, `Sarawak`, `Sabah`), and manual **Refresh Now**. Falls back gracefully to cached snapshot or clearly labelled Replay Mode on upstream timeout—never showing raw HTTP `503` stack traces.
- **4-Stage Flood Replay Simulator:** Clearly badged **`REPLAY SIMULATION DATA`**. Steps **Sungai Klang @ Jambatan Sulaiman, Kuala Lumpur** (`WL-KL-001`) through:
  - Stage 1: **Normal** — `25.20 m` (below `28.00 m` alert threshold)
  - Stage 2: **Waspada (Alert)** — `28.40 m` (`>= 28.00 m`)
  - Stage 3: **Amaran (Warning)** — `29.80 m` (`>= 29.50 m`)
  - Stage 4: **Bahaya (Danger)** — `31.50 m` (`>= 31.00 m`)

### Multilingual Voice-First Accessibility (`BM | EN | 中文 | தமிழ்`)
- Zero-flicker segmented language switcher keeping `<html lang="...">` synchronized for screen readers.
- **Native Neural TTS (`POST /api/tts`):** Uses `gemini-3.8-flash-lite-tts` with server-side LRU caching (up to 40 clips + in-flight request deduplication) and client-side Blob URL caching (up to 24 clips).
- **Spoken-Script Normalization (`src/shared/ttsUtils.ts`):** Keeps exact numeric display strings on screen (`31.50m`, `JPS`, `PPS`) while transliterating Latin units, acronyms, and river names cleanly into Tamil script (`31.50 மீட்டர்`, `சுங்கை கிள்ளான்`, `ஜம்பாத்தான் சுலைமான்`, `ஜே.பி.எஸ்`, `நாட்மா`, `மெர்ஸ் 999`, `பி.பி.எஸ்`) so Tamil pronunciation is completely natural.
- **Strict Language-Matched Fallback:** If server TTS is unreachable, browser `speechSynthesis` is used **only** when a native voice matching the selected language family (`ta*`, `ms*`/`id*`, `zh*`, `en*`) is actually installed. It **never** falls back to an English OS voice (`voices[0]`) to read Tamil text.

### Multimodal AI Rumour & Screenshot Verifier
- Accepts pasted viral text (BM, EN, 中文, தமிழ்) and/or uploaded screenshots (`PNG`, `JPEG`, `WEBP`, up to `5 MB`) validated by **both** MIME type and **binary magic-byte signatures** on the server.
- Three built-in one-click sample cases for rapid judging:
  1. **Official Match** → `Matches Official Data`
  2. **False Dam Rumour** → `Not Confirmed`
  3. **Trapped SOS** → `Possible Emergency — Call 999` (displays immediate clickable `tel:999` and `tel:991` action buttons)
- Deterministic fallback cross-check runs automatically if Gemini times out (`10s` timeout) or is unconfigured.

### Grounded Malaysian Safety Q&A
- Separate tab inside the verification panel answering preparedness questions strictly from curated **NADMA, JPS, TNB CareLine 15454, and KKM** passages.
- Fast deterministic guardrails catch SOS distress, prompt injections, and out-of-scope requests before calling the LLM.

### Civic Emergency Design & Sharing
- **Persistent Emergency Bars:** Single-row sticky top utility bar (`MERS 999` + `APM 991` clickable `tel:` links + prototype disclaimer) and matching footer strip with official JPS / NADMA portal links.
- **Mobile-First (`360px` to `1280px`):** `>= 48px` touch targets, `18px–20px` warning text (`leading-[1.6]`), `tabular-nums` alignment on all water levels and timestamps, zero horizontal overflow on `360px` viewports.
- **Restrained Semantic Colors:** `#15803D` (Normal), `#B45309` (Waspada), `#C2410C` (Amaran), `#B91C1C` (Bahaya) restricted strictly to the 4px left alert stripe, compact severity badge, river gauge marker, and 3px active stepper indicator.
- **Zero-Install Sharing:** Scannable QR code modal + one-tap WhatsApp share link (`wa.me`). No Telegram integration.

---

## 5. System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    Browser SPA (React 19 + TypeScript)                  │
│                        Vite 8 · Tailwind CSS v4                         │
│                                                                         │
│  ControlBar · ReplayStepper · LiveStationPicker · ActiveAlertCard       │
│  RiverGauge · VoiceAlertPlayer (<audio> + Blob cache) · QrCodeModal     │
│  RumourVerifierPanel (Rumour + Safety Q&A tabs) · DemoCaptionBar        │
│                                                                         │
│  Shared Pure Logic (src/shared/): rules · glossary · triage · ttsUtils  │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ HTTP / JSON / multipart / audio/wav
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   Node.js + Express Server (server.ts)                  │
│                        Port 3000 · Server-only keys                     │
│                                                                         │
│  GET  /api/health          GET  /api/live/stations                      │
│  GET  /api/alerts/latest   POST /api/replay/step                        │
│  POST /api/rumour/verify   POST /api/ask           POST /api/tts        │
│                                                                         │
│  • 3-min TTL station cache + background poller (server/liveFeed.ts)     │
│  • 40-entry LRU WAV cache + in-flight dedupe (server/gemini.ts)         │
│  • Magic-byte image validation (PNG/JPG/WEBP, <= 5 MB via Multer)       │
└───────────────┬─────────────────────────────────────┬───────────────────┘
                │ 8s timeout                          │ Server-side GEMINI_API_KEY
                ▼                                     ▼
┌───────────────────────────────┐     ┌───────────────────────────────────┐
│   Malaysian Open Data APIs    │     │         Google Gemini API         │
│   api.data.gov.my             │     │          (@google/genai)          │
│                               │     │                                   │
│  • /flood-warning (JPS)       │     │  • gemini-4-hydrogen              │
│  • /weather/warning (MET MY)  │     │    (Rumour Verifier & Safety Q&A) │
│                               │     │  • gemini-3.8-flash-lite-tts      │
│                               │     │    (v1beta Neural WAV, voice Kore)│
└───────────────────────────────┘     └───────────────────────────────────┘
```

---

## 6. Built-In 12-Step Judge Presentation Mode

Designed directly for the **Sunday 6 December judging walkthrough (13:00–15:00 MYT)** and the **3-minute finalist pitch (15:00–16:30 MYT)**.

Click **Judge Demo Walkthrough** in the control bar to launch an interruptible `async` runner controlled via `useRef` flags and `AbortController` (zero nested `setTimeout` chains). A floating bottom-right dark slate controller provides:
- `Step X of 12` indicator, live countdown (`Xs left` / `Paused`), and progress bar
- **`Pause` / `Resume`**, **`Next Step →`** (`Finish Demo` on step 12), and **`Stop`**
- Smooth auto-scrolling spotlights (`ring-2`) around each active UI component
- Pre-fetching of Bahasa Melayu audio during Step 4 and Tamil audio during Step 6 so voice playback starts promptly on Steps 5 and 7

| Step | Duration | Focus | What Happens |
| :---: | :---: | :--- | :--- |
| **1** | `8 s` | Emergency Bar & Live Feed | Switches to **Live JPS Feed** (`en`) with persistent `MERS 999` / `APM 991` hotlines |
| **2** | `8 s` | Replay Stepper | Switches to **Replay Simulator** — Stage 1: **Normal** (`25.20 m`) |
| **3** | `9 s` | Rule Trace | Advances to Stage 2: **Waspada** (`28.40 m`) and auto-expands **Deterministic Rule Trace** |
| **4** | `9 s` | Active Alert Card | Advances to Stage 3: **Amaran** (`29.80 m`) in **Bahasa Melayu** *(prefetches BM audio)* |
| **5** | `12 s` | Voice Player | Plays **Bahasa Melayu** neural voice alert |
| **6** | `8 s` | Language Switcher | Switches **English** (`4 s`) → **Mandarin 中文** (`4 s`) with locked acronyms *(prefetches Tamil audio)* |
| **7** | `12 s` | Active Alert Card | Switches to **Tamil (தமிழ்)** and plays **Tamil** neural voice alert |
| **8** | `10 s` | Active Alert Card | Advances to Stage 4: **Bahaya** (`31.50 m`) evacuation alert (`en`) pointing to **PPS** |
| **9** | `10 s` | QR Modal & WhatsApp | Opens scannable **Mobile QR Code** (`7 s`, unobstructed beside presenter bar), closes, spotlights **WhatsApp Share** (`3 s`) |
| **10** | `14 s` | Rumour Verifier | Runs Sample Case 1 → **`Matches Official Data`** |
| **11** | `14 s` | Rumour Verifier | Runs Sample Case 2 → **`Not Confirmed`** (viral dam-collapse rumour) |
| **12** | `15 s` | Rumour Verifier | Runs Sample Case 3 → **`Possible Emergency — Call 999`** (trapped SOS escalation) |

> **Total active dwell:** `129 s` (~`2 min 09 s`; ~`2 min 25 s`–`2 min 30 s` including smooth transitions and live AI checks), leaving ~30 seconds inside a 3-minute finalist pitch for opening/closing remarks. Use **`Next Step →`** anytime to skip ahead or pause for judge Q&A.

---

## 7. Alignment with the Judging Rubric

Based on the proposed **ATOX × TAMAPUSC Malaysia AI Hackathon 2026** rubric (Section 06 of the Participant Handbook, total 100%):

| Criterion | Weight | How MY-FloodGuard Addresses It |
| :--- | :---: | :--- |
| **Local Need & Potential Impact** | **30%** | Targets real Malaysian monsoon/flash-flood pain points: elderly & low-literacy accessibility in all 4 major local languages (`BM`, `EN`, `中文`, `தமிழ்`), authentic Malaysian agencies (`JPS`, `NADMA`, `APM`, `MERS 999`, `PPS`, `TNB 15454`), real `api.data.gov.my` river stations, and viral WhatsApp rumour containment. |
| **Innovation & Creativity** | **20%** | Combines real-time hydrological telemetry, **deterministic rule traces** (zero-LLM severity), **Tamil script-transliterated server neural TTS**, zero-install QR deep linking, and multimodal screenshot rumour verification with automatic SOS triage in one cohesive civic workspace. |
| **AI Integration** | **20%** | Uses AI strictly where it adds clear value (`gemini-4-hydrogen` for multimodal claim extraction & grounded Q&A; `gemini-3.8-flash-lite-tts` for native 4-language WAV voice synthesis) while explicitly **excluding** AI from threshold severity math. Includes prompt-injection hardening, structured JSON schemas, and deterministic offline fallbacks. |
| **Prototype Execution** | **20%** | Full-stack React + TypeScript + Express app running end-to-end against live JPS open data and live Gemini APIs, backed by 19 automated `node:test` unit tests, zero TypeScript errors, zero console errors, verified `1280×800` desktop & `360×800` mobile layouts, and a race-condition-free 12-step demo controller. |
| **Presentation & Pitch** | **10%** | Includes an interactive 12-step Judge Presentation Mode (~2.5 min) with plain-English captions, `Pause/Resume`, `Next Step →`, `Stop`, transparent limitations, and clear separation of measured results vs. expected benefits. |

---

## 8. API Reference

All external calls (`api.data.gov.my` and Gemini API) run strictly on the Node.js server (`server.ts`).

| Method | Endpoint | Purpose | Key Parameters / Body |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/health` | Service health & cache status | — |
| `GET` | `/api/live/stations` | Normalized JPS stations sorted by severity + MET Malaysia weather warnings | `?state=Selangor&refresh=1` |
| `GET` | `/api/alerts/latest` | Evaluated alert with plain-language message, voice script, rule trace & share URLs | `?mode=live\|replay&station=WL-KL-001&lang=ms\|en\|zh\|ta&stage=normal\|waspada\|amaran\|bahaya` |
| `POST` | `/api/replay/step` | Advance or set server-side replay simulator stage | `{ action: "next"\|"prev"\|"reset"\|"set", stage, current_stage, lang }` |
| `POST` | `/api/rumour/verify` | Multimodal rumour & screenshot verification (JSON or `multipart/form-data`) | `message_text`, optional `image` file (`PNG/JPG/WEBP <= 5 MB`) or `image_data_url`, `station_id`, `mode`, `stage`, `lang` |
| `POST` | `/api/ask` | Grounded Malaysian flood safety Q&A | `{ question, lang }` |
| `POST` | `/api/tts` | Server-side neural WAV speech synthesis (`audio/wav`, 24 kHz mono 16-bit) | `{ text, lang }` (returns `X-TTS-Cache: HIT\|MISS`, `X-TTS-Voice: Kore`) |

---

## 9. Local Setup & Running

### Prerequisites
- **Node.js** `>= 20` (with `npm`)
- A **Google Gemini API key** (for live AI rumour verification, grounded Q&A, and neural multilingual TTS; note that live JPS data, replay simulation, and deterministic fallback verification still work without a key)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and populate your key (**never commit `.env` or share secrets in public demos**):

```bash
cp .env.example .env
```

```env
GEMINI_API_KEY="your-gemini-api-key"
APP_URL="http://localhost:3000"
```

### 3. Run in Development Mode
Runs Express (`server.ts`) on port `3000` with Vite middleware mounted:

```bash
npm run dev
```

Open **`http://localhost:3000`**.

### 4. Type-Check, Build & Run Production Server
```bash
npm run lint      # TypeScript check (tsc --noEmit)
npm run build     # Build frontend bundle into dist/
NODE_ENV=production npm start
```

### Deep-Link URL Parameters
Shareable links and QR codes restore exact application state:
```text
http://localhost:3000/?mode=replay&station=WL-KL-001&lang=ta&stage=bahaya
http://localhost:3000/?mode=live&station=<STATION_ID>&lang=ms
```

---

## 10. Testing Evidence & Measured Results vs. Expected Impact

### Automated Unit Tests (`node:test`)
Run all 4 unit test suites (19 tests total):

```bash
npx --yes tsx --test \
  src/shared/rules.test.ts \
  src/shared/triage.test.ts \
  src/shared/demoTimeline.test.ts \
  src/shared/ttsUtils.test.ts
```

What is covered:
- `rules.test.ts` — JPS hydrological threshold boundary math (`Normal` / `Waspada` / `Amaran` / `Bahaya`), severity sorting, replay stage clamping, URL query validation & station ID sanitization, locked multilingual glossary/acronym preservation, WhatsApp URL encoding, gauge bounds `[0, 100]`, and inverted JPS threshold sanitization.
- `triage.test.ts` — Multilingual trapped/SOS distress detection, deterministic rumour fallback for all 3 sample cases, fuzzy verdict normalization to the 3 exact strings, grounded Q&A fallback, prompt-injection & out-of-scope refusal.
- `demoTimeline.test.ts` — Exact 12-step durations `[8, 8, 9, 9, 12, 8, 12, 10, 10, 14, 14, 15]` s (`129 s` dwell), `X/12:` caption prefixes, and clamped progress percentages.
- `ttsUtils.test.ts` — Strict non-English device voice matching (asserts English voices are **never** picked for Tamil), native Tamil voice matching when installed, Tamil script transliteration of Latin units/acronyms/river names, and non-destructive RIFF WAV header handling.

### Measured Prototype Results (Verified During Development)
- **Unit test suite:** `19 / 19` tests passing; `tsc --noEmit` (`npm run lint`) and `vite build` (`npm run build`) pass with `0` errors.
- **Live upstream telemetry:** Successfully polled and normalized **92 real JPS stations** from `api.data.gov.my/flood-warning` alongside MET Malaysia weather warnings, automatically sanitizing real-world inverted upstream thresholds (e.g., stations where `warning_level < alert_level`).
- **Neural Tamil TTS (`POST /api/tts`):** Verified `HTTP 200` `audio/wav` (`24 kHz`, mono, 16-bit RIFF PCM, voice `Kore`, non-silent RMS `0.1770`, `47.28 s` full Bahaya alert clip) generated in **`~7.8 s` on cold miss** and served in **`10 ms` on cache hit**, with **`0` calls** to browser `speechSynthesis` English fallback.
- **Browser & responsive verification (headless Chromium):** Verified **`0` console errors and `0` warnings**, `scrollWidth <= innerWidth` (zero horizontal overflow) at both **`1280×800`** desktop and **`360×800`** mobile, untruncated Bahasa Melayu navigation/tab labels at `360px`, non-overlapping `QrCodeModal` and `DemoCaptionBar` (`16px` horizontal clearance at `1280px`), working `Pause` / `Resume` / `Next Step →` / `Stop` across all 12 demo steps.

### Expected Real-World Benefits *(Not Yet Field-Measured)*
- Faster alert comprehension for elderly, non-Malay-literate, and visually impaired household members during rapidly rising urban flash floods.
- Reduced panic forwarding of unverified dam-collapse rumours inside family and neighbourhood WhatsApp groups.
- Faster escalation of genuine trapped-resident distress messages toward **MERS 999** and **APM 991**.
- Lower deployment friction during emergencies because citizens open shared alerts in any mobile browser without downloading an app.

---

## 11. Repository Structure

```text
.
├── .env.example                 # Required environment variable template (no secrets)
├── index.html                   # HTML entry point & OpenGraph metadata
├── metadata.json                # App name, description & server-side capability flags
├── package.json                 # Dependencies & scripts (dev, build, start, lint)
├── tsconfig.json                # TypeScript compiler configuration
├── vite.config.ts               # Vite 8 + React + Tailwind CSS v4 configuration
├── server.ts                    # Express server (port 3000), API routes & upload guards
├── server/
│   ├── gemini.ts                # Server-side Gemini Flash & v1beta TTS clients + LRU cache
│   └── liveFeed.ts              # api.data.gov.my poller, 3-min cache & threshold sanitizer
└── src/
    ├── main.tsx                 # React entry point
    ├── index.css                # Tailwind CSS v4 import & civic design tokens
    ├── App.tsx                  # Main workspace & 12-step async Judge Demo runner
    ├── hooks/
    │   └── useSpeechPlayer.ts   # Neural WAV <audio> player, Blob cache & safe fallback
    ├── components/
    │   ├── ActiveAlertCard.tsx  # Severity badge, plain-language alert, voice, rule trace
    │   ├── ControlBar.tsx       # Brand header, 4-language & dual-mode segmented toggles
    │   ├── DemoCaptionBar.tsx   # Floating bottom-right Judge Presentation controller
    │   ├── EmergencyFooter.tsx  # Persistent footer hotlines & JPS/NADMA attribution
    │   ├── EmergencyTopBar.tsx  # Sticky prototype disclaimer + MERS 999 / APM 991 links
    │   ├── LiveStationPicker.tsx# State filter, live station selector & MET warnings
    │   ├── QrCodeModal.tsx      # Scannable deep-link QR code & copy-link dialog
    │   ├── ReplayStepper.tsx    # 4-stage Sungai Klang replay timeline stepper
    │   ├── RiverGauge.tsx       # Tabular water-level gauge with threshold markers
    │   ├── RumourVerifierPanel.tsx # Multimodal rumour checker & grounded Safety Q&A tabs
    │   └── VoiceAlertPlayer.tsx # Play/Loading/Pause/Stop controls & waveform progress
    └── shared/
        ├── demoTimeline.ts      # 12-step presentation timeline constants & progress math
        ├── demoTimeline.test.ts # Unit tests for demo timeline
        ├── glossary.ts          # 4-language UI strings, safety checklists & locked terms
        ├── rules.ts             # Deterministic JPS threshold engine & alert formatters
        ├── rules.test.ts        # Unit tests for rule engine & sanitizer
        ├── triage.ts            # SOS detector, prompt-injection guard & offline fallbacks
        ├── triage.test.ts       # Unit tests for triage & rumour/Q&A fallbacks
        ├── ttsUtils.ts          # TTS script normalization, WAV check & strict voice matcher
        ├── ttsUtils.test.ts     # Unit tests for TTS helpers
        └── types.ts             # Shared TypeScript interfaces
```

---

## 12. Sources, Models, Tools & Responsible Disclosure

Per **Section 05 (Responsible Collaboration)** of the Participant Handbook:

- **Open Data Sources:**
  - Malaysian Government Open Data (`api.data.gov.my/flood-warning`) — JPS Public Infobanjir river telemetry
  - Malaysian Government Open Data (`api.data.gov.my/weather/warning`) — MET Malaysia weather warnings
  - Public Malaysian agency preparedness guidance references: **JPS**, **NADMA**, **APM**, **MERS 999**, **TNB CareLine 15454**, and **KKM**
- **AI Models & SDK (Server-Side Only):**
  - `@google/genai` (`^3.7.0`)
  - `gemini-4-hydrogen` — Multimodal rumour/screenshot extraction (`responseSchema`, `ThinkingLevel.LOW`) and grounded safety Q&A
  - `gemini-3.8-flash-lite-tts` (`apiVersion: "v1beta"`, prebuilt voice `Kore`) — Native neural WAV speech synthesis across `ms`, `en`, `zh`, and `ta`
- **Core Frameworks & Libraries:**
  - Frontend: `react` (`19`), `react-dom` (`19`), `vite` (`8`), `tailwindcss` (`4`), `lucide-react`, `motion`, `qrcode`
  - Backend: `express` (`4`), `multer` (`2`), `dotenv`, `tsx`, `typescript`
- **What Was Built During This Event:** All full-stack source code, deterministic rule engine, upstream threshold sanitizer, 4-language glossary and safety checklists, neural TTS caching and Tamil transliteration pipeline, multimodal verifier UI/API, 12-step judge demo runner, and 19 automated unit tests were developed for this hackathon prototype. No third-party proprietary codebases or private datasets were used.
- **Privacy & Security Hygiene:**
  - `GEMINI_API_KEY` stays strictly server-side (`process.env`); never bundled to the browser or committed to source control.
  - Uploaded rumour screenshots are held strictly in memory (`multer.memoryStorage()`) for the single verification request—never written to disk, logged, or persisted.
  - No user accounts, tracking cookies, or personal data collection. Keep personal phone numbers and private screenshots out of live public demos.

---

## 13. Limitations & Next Steps

### Honest Current Limitations
- **Prototype — Not an Official Warning System:** Depends on public `api.data.gov.my` feed freshness and does not integrate private telemetry or official NADMA SMS/CAP broadcasts.
- **Cold-Start Neural Audio Latency:** The first uncached synthesis of a full 500-character Tamil alert takes ~7–8 seconds before caching (`10 ms` thereafter).
- **In-Memory Caching Only:** Station and WAV audio caches reset when the Node.js server restarts (not backed by Redis/object storage).
- **Screenshot Forensics Scope:** The multimodal verifier cross-checks text/visual claims against active station telemetry; it cannot run reverse image search or verify EXIF dates stripped by WhatsApp compression.
- **No Native Offline PWA Audio Pack Yet:** Requires connectivity on first visit to fetch live stations or generate uncached neural WAV audio.

### Concrete Next Steps
1. **Low-Bandwidth / Offline Resilience:** Add a Progressive Web App (PWA) service worker with compressed Opus/MP3 audio caching and ultra-light SMS/USSD fallback text mode for congested flood-zone networks.
2. **Pre-Generated & Edge-Cached Audio:** Pre-synthesize common severity announcements and store audio clips in persistent object storage (CDN) for sub-second first-play latency across all stations.
3. **Nearest PPS Relief Centre Routing:** Integrate verified NADMA **Pusat Pemindahan Sementara (PPS)** capacity and open-road geolocation data with accessible evacuation directions.
4. **Community Usability Testing:** Conduct comprehension and audio-clarity trials with elderly Bahasa Melayu, Tamil, and Mandarin speakers across flood-prone Malaysian districts, and add **Iban / Kadazandusun** language tracks for Sarawak & Sabah.
5. **Reverse-Image & Historical Archive Check:** Detect recycled flood photos/videos forwarded from previous monsoon years.

---

## 14. Hackathon Programme & Submission Checklist

Quick reference from the **ATOX × TAMAPUSC Malaysia AI Hackathon 2026 Participant Handbook** (all times **MYT / UTC+8**; venue: **Auditorium 3, Block C, Level 9, Asia Pacific University, Kuala Lumpur**):

### Key Dates & Schedule
- **Registration Deadline:** 3 December 2026, 12:00 noon MYT — [luma.com/jaj86dvg](https://luma.com/jaj86dvg)
- **Friday, 4 December (13:00–14:00):** Online introductory briefing via Microsoft Teams
- **Saturday, 5 December (09:00–18:00):** Opening, rules, tracks, Cradle Fund sharing, **Hi3D Creator Workshop (13:00–15:00)**, building & mentoring
- **Sunday, 6 December:**
  - `08:30–09:00` — Check-in & technical checks
  - `09:00–12:00` — Final polish & demo rehearsal
  - **`12:00 noon` — HARD SUBMISSION DEADLINE (both Demo Submission and Project & PPT Submission required)**
  - `13:00–15:00` — Project walkthrough by 6–8 judges (shortlisting 8–10 finalists)
  - `15:00–16:30` — Finalist pitches (**3-min pitch + 3-min Q&A** per project)
  - `16:30–17:30` — Awards ceremony, networking & closing

### Dual Submission Checklist (Complete Before 6 Dec, 12:00 noon MYT)
- [ ] **Attrax Demo Submission** completed and public link verified in an incognito browser
- [ ] **Project & PPT Submission** form completed with team name, member names, contact & track
- [ ] Presentation slides exported with a **local PDF backup**
- [ ] **Playable local screen recording** (with Bahasa Melayu & Tamil audio captured) in case venue Wi-Fi drops
- [ ] Pre-warmed Tamil & BM voice playback tested on demo laptop (`Replay Mode` works even if `api.data.gov.my` is slow)
- [ ] API key kept inside local `.env` / server secrets only (no credentials visible in slides, repo, or shared links)
- [ ] *(Optional — if attending Hi3D workshop)* Separate workshop submission at [portfolio.attrax.ai/hi3d](https://portfolio.attrax.ai/hi3d)

### Organiser Contact
- **Event & Registration:** [https://luma.com/jaj86dvg](https://luma.com/jaj86dvg)
- **Enquiries:** `contact@atox.global`
- **Organisers:** ATOX, Watcha, and TAMAPUSC (APU) · **Exclusive AI 3D Special-Track Partner:** Hi3D
