# auto-code — Design Spec
**Date:** 2026-04-07  
**Status:** Approved

---

## Overview

`auto-code` is a local autonomous agents development tool that takes a project brief from A to Z — from rough idea to structured plan, and later to code execution and maintenance. Phase 1 delivers brief intake, AI-driven refinement, plan generation, and a visual project dashboard.

**Primary user:** Solo developer (portable to VPS or team later)  
**Core principle:** Front-load all ambiguity before execution. Uninterrupted autonomous runs.

---

## Architecture

Monorepo with three packages communicating over local network:

```
auto-code/
├── orchestrator/        # Python (FastAPI) — AI brain, stateless
├── api/                 # NestJS (TypeScript) — data, storage, websockets
├── web/                 # React (TypeScript) — dashboard
└── docker-compose.yml   # local dev orchestration
```

**Ports:**
- Python orchestrator: `8001`
- NestJS API: `3000`
- React dev server: `5173`

**Data flow:**
1. User submits brief via React form
2. NestJS creates a `Project` record, triggers Python orchestrator via HTTP
3. Python orchestrator runs Refinement Agent — streams clarifying questions back via WebSocket
4. React displays questions as a live chat; user answers inline
5. On confirmation, orchestrator runs Planner Agent — generates structured spec + phase/ticket plan
6. NestJS stores all output in SQLite
7. React board auto-populates with phases and tickets

**Key principle:** NestJS is the single source of truth. Python orchestrator is stateless — receives a job, does AI work, streams results, done.

---

## Python Orchestrator

**Stack:** FastAPI + Anthropic SDK (direct, no LangChain in Phase 1)

**Agents:**

| Agent | Input | Output |
|-------|-------|--------|
| Refinement Agent | Raw brief | Validated structured spec (title, goals, tech stack, constraints, success criteria) |
| Planner Agent | Validated spec | Phases → epics → tickets with descriptions, acceptance criteria, complexity |

**Agent interface:**
```python
class BaseAgent:
    async def run(self, input: dict, ws_callback: Callable) -> dict
```

- `ws_callback` streams messages to NestJS in real time (questions, progress, final output)
- NestJS starts jobs via HTTP POST; orchestrator streams responses via WebSocket

**LangGraph added in Phase 2** when multi-agent parallel execution requires coordination.

---

## NestJS API

**Modules:**
- `ProjectsModule` — CRUD for projects
- `PhasesModule` — ordered phases per project
- `TicketsModule` — tasks within phases
- `OrchestratorGateway` — WebSocket proxy between React and Python orchestrator
- `NotificationsModule` — internal event bus; dashboard events in Phase 1, external hooks (Slack/Telegram) in Phase 2

**Database:** SQLite via TypeORM (single file, zero infra, one config change to migrate to Postgres)

**Entities:**
```
Project       { id, title, rawBrief, refinedSpec, status, createdAt }
Phase         { id, projectId, title, order, status }
Ticket        { id, phaseId, title, description, acceptanceCriteria,
                status, blockedReason, branch, assignedAgent }
Notification  { id, projectId, ticketId, message, read, createdAt }
```

**WebSocket events (NestJS ↔ React):**
- `refinement:question` — agent asks a clarifying question
- `refinement:answer` — user answers a question
- `refinement:complete` — validated spec ready
- `planning:progress` — planner streaming progress
- `planning:complete` — full plan ready
- `notification:new` — something needs user attention

---

## React Dashboard

**Stack:** Vite + React + TypeScript + TailwindCSS + shadcn/ui + TanStack Query + socket.io-client

**Pages:**

| Page | Description |
|------|-------------|
| Home | Project list, create new project button |
| New Project | Brief textarea + live refinement chat UI |
| Project Board | Kanban board — phases as columns, tickets as cards |
| Roadmap | Timeline view of phases with progress indicators |
| Notifications | Bell icon with unread badge, dropdown + full history page |

**Key UI behaviors:**
- Refinement chat streams in real time — conversational feel, not a form
- Plan auto-populates board live after refinement completes
- Blocked tickets show agent question + suggested answers inline; user clicks to respond and resume
- Notification bell shows unread count badge in navbar

---

## Ticket Lifecycle

```
pending → in_progress → done
                ↓
            blocked (agent hit ambiguity)
                ↓
         [notify user, save question + context, commit progress to branch]
                ↓
         [user answers via dashboard]
                ↓
            in_progress (agent resumes)
```

---

## Phase 1 Scope

### In Scope
- Project creation with raw brief input
- Refinement agent: clarifying questions → validated spec
- Planner agent: phases + tickets generated
- NestJS stores everything in SQLite
- React dashboard: project list, board, roadmap, notifications
- Blocked ticket flow: mark blocked → notify → user answers → resume

### Out of Scope (Phase 2+)
- Agent code execution (writing actual code)
- Autonomous bug/improvement ticket creation
- GitHub Issues sync
- Multi-agent parallel execution
- Codex / open model support (Gemini, Ollama, Mistral)
- VPS deployment
- External notifications (Slack, Telegram, Discord)
- Git branch creation and commits from agents

### Success Criteria
- Paste a rough brief → have a conversation with the refinement agent → end up with a structured project plan on a visual board
- All local, no manual setup beyond `docker compose up`

---

## Future Phases (Overview)

**Phase 2 — Execution**
- Agents execute tickets: write code, run tests, commit
- Blocked ticket full flow with git branch + commit on pause
- Bug/improvement ticket auto-creation
- LangGraph for multi-agent coordination

**Phase 3 — Integrations & Scale**
- GitHub Issues sync (optional, if repo configured)
- Slack/Telegram/Discord notifications
- Codex + open model support via LiteLLM
- VPS deployment (Docker Compose → remote)
- Multi-user / team support
