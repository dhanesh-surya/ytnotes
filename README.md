# Lumina — AI-Powered Learning & Research Platform

> Turn any learning material into an interactive course, tutor, notes, quizzes and personalized learning experience.

**Phase 1 foundation scaffold** is complete: auth, database, background jobs, the
YouTube → transcript → timed-chunks pipeline, the provider-agnostic AI service, an
`/api/v1` surface and the dashboard/ workspace UI. Modules from later phases
(courses, quizzes, flashcards, RAG tutor, research…) ship as guarded placeholders so the
skeleton never drifts from the PRD.

## What works today

```
Sign up (email/password + optional Google OAuth)          better-auth + MongoDB adapter
        │
Paste YouTube URL  ──►  POST /api/v1/sources
        │                        │
   poll status ◄────────  ingest-source job (BullMQ/Upstash,
        │                 or zero-infra MemoryQueueAdapter)
        ▼
 worker: oEmbed metadata → captions (InnerTube) → sentence-aware
        timed chunks (PRD §13) → Mongo: sources / transcript_chunks
        ▼
 Generate summary  ──► AIService (Gemini 2.5 Flash w/ structured JSON,
        or offline stub) ──► summary + key points + concepts, usage-metered
```

Every AI call records provider/model/tokens/latency in `ai_usage_events` (PRD §55/§69),
and imported content is always wrapped as untrusted data (`<source_material>`, PRD §53).

## Stack

| Layer | Choice |
|---|---|
| Web + API | Next.js 16 (App Router, `src/`), TypeScript strict, Tailwind v4 + shadcn/ui (Base UI) |
| Auth | better-auth 1.7 (Mongo adapter, admin plugin → `role: user\|admin`, Resend email) |
| Database | MongoDB (Atlas M0 free tier, or fully local via in-memory dev server) |
| Queues | BullMQ 6 + Upstash Redis free tier — `QUEUE_DRIVER=memory` for zero-infra dev |
| AI | Google Gemini via `@google/genai` behind the `AIProvider` abstraction (+ deterministic stub) |
| Transcripts | `youtube-transcript` (InnerTube API, official client; captions must exist on the video) |
| Data | Mongoose 9 |

## Quickstart (no accounts needed)

```bash
npm install
cp .env.example .env          # add at minimum BETTER_AUTH_SECRET
npm run dev:db                # throwaway local MongoDB on :27117 (terminal 1)
npm run dev                   # web (terminal 2)   → http://localhost:3000
```

Jobs run inside the web process when `QUEUE_DRIVER=memory`. To use the production queue
path, provision **MongoDB Atlas M0** (+ its vector-search preview once Phase 5 needs it)
and **Upstash Redis**, fill the `.env` values, then run the separate worker:

```bash
npm run worker                # BullMQ consumer (terminal 3)
```

Verify config at `GET /api/v1/health` — it reports db/queue/AI/email wiring and never
crashes the app. First admin: `npm run seed:admin -- --email you@example.com --password <pw>`.

### Scripts

`dev` · `dev:db` · `build` · `start` · `worker` · `lint` · `format` · `typecheck` · `test` (`vitest`) · `seed:admin`

`npm run typecheck && npm run lint && npm test && npm run build` is the CI gate used for
this scaffold.

## Project structure

```
src/
├── app/
│   ├── (auth)/          sign-in, sign-up, forgot-/reset-password
│   ├── (dashboard)/     shell + dashboard, sources/{new,[id]}, phase placeholders
│   └── api/
│       ├── auth/[...all]        better-auth handler
│       └── v1/                  health, sources CRUD, /chunks, /summarize
├── components/           app-shell, user-menu, status-badge + shadcn/ui
├── features/sources/     import form, workspace (poll/RQ), api client
├── lib/
│   ├── ai/               AIProvider interface, gemini + stub adapters, prompts, facade (+usage events)
│   ├── auth/             server instance/guards · react client
│   ├── db/               mongoose connect-once + models (source, transcript-chunk, ai-usage-event)
│   ├── queue/            QueueAdapter: bull (Upstash) | memory (dev)
│   ├── youtube/          url parsing, oEmbed metadata, captions fetch, timeline chunker
│   └── pipeline.ts       idempotent ingest job shared by web & worker
├── workers/index.ts      standalone BullMQ worker entrypoint
└── proxy.ts              session-aware route protection (Next 16 `proxy` convention)
scripts/  dev-memory-db.ts, seed-admin.ts
```

## Design decisions & trade-offs

- **Full-stack Next.js over client/server split** (PRD §45/§70 adapted): route handlers
  replace Express for Phase 1; extract a dedicated API service only if needed later.
- **Memory vs. Bull queue behind one interface** — clone-and-run DX *and* the production
  architecture, identical handlers.
- **Gemini behind `AIProvider`** — swapping providers is one adapter. Structured outputs use
  JSON-schema responses + zod validation + one prose retry.
- **Stub provider** makes the whole pipeline testable offline, with zero spend.
- **Usage events from day 1** so quotas/cost dashboards (PRD §55/§57) land on real data.

### Production notes (read before deploying)

- YouTube caption fetching is unofficial-API territory: it can rate-limit/block datacenter
  IPs (Vercel etc.). Run the worker on a long-lived host (Railway/Fly) and treat the
  transcript step as best-effort with clear user-facing failure states. Respect YouTube ToS;
  never ingest private/aged-restricted content.
- Upstash: disable key eviction on the Redis DB (queues are noeviction-critical); keep
  worker `concurrency: 1` for their free plan; BullMQ long-polling keeps idle command cost ~0.
- M0 transactions are unsupported → adapter is configured `transaction: false` (already set).
  Atlas Vector Search may require a paid tier when Phase 5 RAG starts — fallback is storing
  embeddings in Mongo + app-side cosine until corpus size demands Qdrant/Pinecone.
- Emails: verification/reset default to the server console; set `RESEND_API_KEY` +
  `RESEND_FROM_EMAIL` (verified domain) for real mail. Set `requireEmailVerification` in
  `src/lib/auth/server.ts` once mail is reliable.
- `BETTER_AUTH_SECRET` is mandatory in production; the app refuses to boot auth without it.

## Roadmap alignment

**Phase 1 (this commit):** scaffold, auth, dashboard shell, YouTube ingestion, jobs, AI
service abstraction, sources workspace, usage metering, tests/lint/typecheck/build.
**Phase 2:** PDF/DOCX (document worker + page-aligned chunks), richer summary styles.
**Phase 3–4:** course/notes/concepts generation, quiz + flashcard generators/evaluation.
**Phase 5:** embeddings (Gemini), Atlas Vector Search/app-side RAG, streaming tutor chat
with source citations (PRD §24–25). **Phase 6+:** progress/analytics, study planner,
research workspaces, subscriptions (Stripe), admin CMS, deploy story (web → Vercel,
worker → Railway/Fly, both using this repo).

## Verified

`node 24 · next 16.3.4`: 13/13 vitest green · eslint clean · `tsc --noEmit` clean ·
`next build` clean · end-to-end HTTP flow exercised with an in-memory MongoDB:
sign-up → session cookie → import → real transcript ingest (`ready`, 100%) → summary via
stub AI → dashboard/workspace render, with job states and usage logs.
