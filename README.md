# PIYUSH AI AGENCY — Zero-Budget AI Instagram Production Studio

A complete, functional, mobile-first **Progressive Web App (PWA)** designed for **Piyush** to manage an AI-powered Instagram Reel content production agency with **13 distinct agents** (1 AI Manager + 12 Specialized Agents) directly from an Android phone—at **₹0 mandatory cost**.

---

## Tech Stack (Zero-Budget, Free & Open-Source)

- **Frontend:** React 19 + TypeScript + Vite
- **Styling:** Custom Vanilla CSS Design System (*Cinema Obsidian Studio*) — mobile-first, Android safe-area aware, accessible dark theme
- **Icons:** `lucide-react` (MIT)
- **Local Database:** Browser **IndexedDB** (`piyush_ai_agency_v1`) storing projects, agents, persistent chat histories, tasks, complaints, notifications, approvals, growth entries, and **real binary media Blobs** (audio recordings, images, videos, rendered WebMs)
- **Lightweight Settings:** `localStorage`
- **PWA:** `public/manifest.webmanifest` + `public/sw.js` (offline-capable app shell)
- **Voice:** Web Speech API (`SpeechRecognition` / `SpeechSynthesis`) + `MediaRecorder` API
- **Export / Rendering:** Real `.SRT` caption export, CapCut/VN editing package (`.md`), and in-browser 9:16 WebM storyboard rendering via HTML5 `<canvas>` + `MediaRecorder`

---

## Run Locally

```bash
cd piyush-ai-agency
npm install
npm run dev
```

For a production build & local preview:

```bash
npm run build
npm run preview
```

---

## All 18 Built Screens

1. **Welcome / Setup** — Choose operating mode (`Demo`, `Manual`, or `Real AI`), profile setup, live browser capability check
2. **Main Dashboard** — Total Agents, Online Agents, Active Projects, Pending Tasks, Completed Projects, Tasks Requiring Approval, Recent Activities, Notifications, Quick Chat with AI Manager, Create New Reel Project
3. **Agent Directory** — Search & filter all 13 agents by department with live performance scores
4. **Individual Agent Profile** — Role, responsibilities, allowed tools, handoff graph, system prompt, tasks, complaint history
5. **Individual Agent Chat** — Dedicated persistent chat per agent, voice dictation mic, TTS playback, file/video/image/Reel URL attachments, project focus selector, message search, direct task assignment, clear source badges (`REAL AI` / `DEMO SIMULATED` / `MANUAL TEMPLATE`)
6. **Voice Chat Mode Overlay** — Full-screen hands-free voice conversation screen with listening/speaking orb, mute, and clean browser fallback
7. **Reel Inbox** — Submit Reel URL, reference video, screenshots, notes, or voice brief to create a project and auto-assign Agent 01 (Researcher)
8. **Project Workspace** — Multi-tab per-project cockpit: Pipeline (11 stages), Research, Script Versions & QA, Scene Blueprint & Prompts, Assets, Voice Studio, Audit Reports
9. **Task Center** — Central queue with statuses (`Pending`, `Assigned`, `In Progress`, `Under Review`, `Revision Required`, `Completed`, `Blocked`), retry limits (loop guard), and agent-to-agent handoffs
10. **Notification Center** — In-app alerts + browser Notification API toggle (with transparent background push limitation note)
11. **Complaint & Accountability Center** — File complaints, assign corrective tasks, track rechecks, and inspect live agent performance scores
12. **Asset Library** — Global IndexedDB media vault with real previews, filters, downloads, and deletions
13. **Recording Studio** — Mobile-first Voice Coordinator UI with Start, Pause, Resume, Stop, Play Preview, Record Again, Submit Recording, and file upload fallback
14. **Video Editing Workspace** — 9:16 synced storyboard player, scene reordering, duration/caption/transition edits, `.SRT` caption export, full CapCut/VN edit package download, and in-browser WebM storyboard render
15. **Approval Center** — Exclusive owner approval gate (Approve / Request Revision / Reject automatically logs accountability complaints)
16. **Publishing Center** — Instagram caption, opening line, hashtags, keywords, alt text, cover image upload, upload checklist, and owner final approval gate
17. **Growth Analytics** — Honest metric logger with ZERO fabricated data, engagement chart, save rate computation, and history
18. **Owner Control Center** — Operating Mode switch, free AI Provider configuration + live connection test, per-agent enable/disable & system prompt editor, workflow retry rules, JSON backup/restore, and Android PWA guide

---

## Free AI Provider Configuration (Optional)

The app works **100% without any API key** in **Demo Mode** (clearly labeled simulated workflows) or **Manual Mode** (structured templates & full local production tools).

To enable **Real AI Mode**, open **Owner Settings → AI Providers** and configure one of:
- **Google Gemini (Free Tier API)** — key from Google AI Studio (`gemini-2.0-flash`)
- **Groq (Free Tier, OpenAI-compatible)** (`llama-3.3-70b-versatile`)
- **OpenRouter (`:free` models)** (`meta-llama/llama-3.3-70b-instruct:free`)
- **Ollama (Self-hosted local free, zero key)** (`http://localhost:11434/v1`)
- **Any custom OpenAI-compatible endpoint**

Security guarantees:
- Keys are **never hardcoded** and **never sent to any backend owned by this app**.
- Keys live exclusively in your browser's IndexedDB and are automatically **stripped during JSON backup exports**.
- Real AI failures **never silently fall back** to simulated responses.

---

## Deploy Free & Install as Android PWA

1. Run `npm run build` to generate `dist/`.
2. Deploy `dist/` to any free HTTPS static host: **Cloudflare Pages**, **Netlify**, **Vercel**, or **GitHub Pages**.
3. Open your live `https://...` URL in **Chrome for Android** (HTTPS is required for PWA installation and microphone access).
4. Tap **⋮ → Install app** (or **Add to Home screen**).
5. Launch **Piyush AI** from your home screen in standalone full-screen mode.

---

## Backup & Restore Your Agency

Open **Owner Settings → Backup & Data**:
- **Export Full Backup JSON** downloads all projects, chats, tasks, complaints, scripts, growth metrics, and (optionally) media/voice recordings ≤ 12 MB each. API keys are stripped automatically.
- **Restore from Backup JSON** reloads the full agency cleanly into IndexedDB on the same or new phone.

---

## Honest Zero-Budget Limitations

- **Direct Instagram Scraping:** Browsers cannot download external Instagram Reel videos from a bare URL. Use screenshots, uploaded video, transcripts, or notes in the Reel Inbox.
- **Direct Instagram Auto-Publishing:** Official automated posting requires Meta Graph API approval on a Business/Creator account plus a backend token server. Publishing Center prepares the complete kit and checklist for compliant manual posting.
- **Background Push Notifications (App Closed):** Reliable push notifications when the app is fully terminated require a hosted push server (FCM/Web Push backend). While open or installed, in-app badges & browser notifications work cleanly.
- **Full Audio+Video MP4 Rendering on Phone:** Browser `<canvas>` + `MediaRecorder` exports a real 9:16 **WebM** visual storyboard with captions (no audio muxing). For final MP4 with voiceover + background music, download the saved voice clips, `.SRT` captions, and Edit Package into free **CapCut** or **VN Video Editor** on Android.
- **AI Image/Video Generation:** Free external image/video APIs are heavily rate-limited or require accounts. Creator 1 writes generation-ready prompts, and Creator 2 honestly tracks real uploaded files—never pretending ungenerated media exists.
