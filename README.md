# BOLO — Bol ke seekho

A voice-first AI tutor built with Next.js, React, React Three Fiber and Gemini. Ask questions by voice, text or a photo; get a Hinglish explanation, a visual concept flow and optional spoken answers.

## Run locally

1. Install Node.js 20.9 or newer.
2. Install dependencies: `npm install`.
3. Copy `.env.local.example` to `.env.local`.
4. Add a valid Gemini API key to `GEMINI_API_KEY` (get one at <https://aistudio.google.com/apikey>).
5. Start the app: `npm run dev`.
6. Open <http://localhost:3000> in Chrome. Microphone input uses the browser's Web Speech API and requires microphone permission; text input and offline samples work without microphone access.

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm run start` — production server
- `npm run lint` — ESLint

## Project structure

- `components/BoloExperience.tsx` — main experience and interaction state
- `components/hero/` — 3D device and device screen
- `components/tutor/` — explanation, quiz and animated diagram UI
- `components/sections/` — landing-page sections
- `app/api/tutor/route.ts` — Gemini tutor endpoint and streamed responses
- `app/api/tts/route.ts` — Gemini text-to-speech endpoint
- `lib/` — prompts, topics, speech utilities, Gemini integration and local progress

## Configuration

- `GEMINI_API_KEY` is required for AI answers and Gemini TTS. It is server-only and must never use a `NEXT_PUBLIC_` prefix.
- `GEMINI_MODEL` defaults to `gemini-2.5-flash`.
- `GEMINI_TTS_MODEL` defaults to `gemini-2.5-flash-preview-tts`. TTS availability can depend on Google AI Studio / API access; browser speech is used as a fallback.

## Deployment notes

Add the same environment variables in your hosting provider (for example, Vercel). The included in-memory request limit is suitable only for a demo or a single server process; use a shared rate-limit store for multi-instance production deployments. User progress is stored locally in the browser.
