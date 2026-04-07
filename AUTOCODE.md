# AUTOCODE.md

This file is the single source of truth for the **auto-code** system operating in this repository.
When auto-code initializes in any directory, it reads this file to understand the project's architecture,
conventions, goals, and current state — so that every generated ticket, spec, and implementation
decision is grounded in real context rather than hallucination.

---

## Project Identity

**Name:** auto-code
**Purpose:** An autonomous local development platform. You describe a project idea; auto-code interviews
you, plans the work, then writes all the code — ticket by ticket — using Claude Code CLI as the
execution engine.
**Status:** Phase 1 complete. Feature-based multi-feature flow active.
**Primary audience:** Solo developers and small teams who want to bootstrap or extend projects using AI agents.

---

## What This System Does

1. **Brief intake** — User writes a rough project idea (or feature request) in natural language.
2. **Refinement Q&A** — A Groq LLM agent asks targeted clarifying questions one at a time via live chat.
3. **Spec generation** — When enough context is gathered, the agent produces a structured spec:
   title, goals, tech stack, constraints, success criteria.
4. **Planning** — A second Groq LLM agent reads the spec and generates a phased plan:
   phases → tickets, each ticket with exact description and acceptance criteria.
5. **Ticket spec** — Before each ticket is coded, a third agent scans the workspace file tree
   and writes a precise technical spec: files to touch, function signatures, implementation steps.
6. **Code execution** — Claude Code CLI executes the ticket spec inside the workspace directory.
7. **Auto-chain** — When a ticket completes, the next ticket auto-starts. When a feature is done,
   the next queued feature begins its refinement flow. No human clicking required.
8. **Feature queue** — Users can add new features at any time. Each feature goes through the same
   refinement → planning → coding pipeline and queues behind the currently active feature.

---

## Monorepo Structure

```
auto-code/
├── AUTOCODE.md                          ← you are here
├── docker-compose.yml                   ← runs api (48000) + web (48005)
├── start-orchestrator.sh                ← runs orchestrator locally (port 48001, NO --reload)
├── .env                                 ← GROQ_API_KEY, ORCHESTRATOR_URL
│
├── orchestrator/                        ← Python 3.11 + FastAPI — AI agent execution
│   ├── main.py                          ← app entry, CORS, router
│   ├── requirements.txt
│   ├── models/schemas.py                ← Pydantic: RefineJobRequest, PlanJobRequest, ProjectPlan, etc.
│   ├── routers/jobs.py                  ← POST /jobs/refine|plan|answer|execute
│   └── agents/
│       ├── base.py                      ← BaseAgent abstract
│       ├── refinement.py                ← RefinementAgent (llama-3.1-8b-instant, interactive Q&A loop)
│       ├── planner.py                   ← PlannerAgent (llama-3.3-70b-versatile, phase/ticket generation)
│       ├── coder.py                     ← CoderAgent (Claude Code CLI subprocess, workspace management)
│       └── ticket_spec.py               ← TicketSpecAgent (llama-3.3-70b, pre-ticket implementation spec)
│
├── api/                                 ← NestJS 11 + TypeORM + SQLite — data layer + WebSocket gateway
│   └── src/
│       ├── app.module.ts                ← root module, TypeOrm config (synchronize: true)
│       ├── projects/                    ← Project entity + CRUD
│       ├── features/                    ← Feature entity + CRUD (multi-feature scoping)
│       ├── phases/                      ← Phase entity (belongs to project + optional feature)
│       ├── tickets/                     ← Ticket entity (belongs to phase)
│       ├── notifications/               ← Notification entity (per project)
│       └── orchestrator/
│           ├── orchestrator.controller.ts  ← POST /internal/emit — routes Python events to WebSocket
│           ├── orchestrator.gateway.ts     ← socket.io gateway (join:project, refinement:answer)
│           └── orchestrator.module.ts
│
└── web/                                 ← React 19 + Vite + TypeScript + TailwindCSS 4
    └── src/
        ├── App.tsx                      ← router: / | /new | /projects/:id/board | /projects/:id/roadmap
        ├── lib/api.ts                   ← axios instance (http://localhost:48000) + typed API helpers
        ├── lib/socket.ts                ← socket.io-client singleton
        ├── hooks/                       ← useProjects, useBoard, useNotifications
        ├── components/
        │   ├── RefinementChat.tsx       ← live Q&A chat (socket events: refinement:question/answer)
        │   ├── PhaseColumn.tsx          ← Kanban column
        │   ├── TicketCard.tsx           ← ticket card with status + actions
        │   ├── AddFeatureModal.tsx      ← modal to queue a new feature
        │   └── NotificationBell.tsx     ← badge + dropdown
        └── pages/
            ├── Home.tsx                 ← project list
            ├── NewProject.tsx           ← brief input + workspace path + RefinementChat
            ├── ProjectBoard.tsx         ← Kanban board + feature tabs + live log panel
            ├── Roadmap.tsx              ← timeline view
            └── Notifications.tsx        ← full notification history
```

---

## Service Ports

| Service       | Port  | Runtime         | Notes                              |
|---------------|-------|-----------------|------------------------------------|
| NestJS API    | 48000 | Docker          | SQLite, WebSocket gateway          |
| Web (Vite)    | 48005 | Docker          | React dev server                   |
| Orchestrator  | 48001 | Host (Python)   | Must NOT use --reload              |

**Why orchestrator is on host:** Claude Code CLI must run in the host environment with access to
`~/.local/bin/claude` and the user's filesystem. Docker would break workspace path resolution.

---

## Data Model

### Project
```typescript
{ id, title, rawBrief, refinedSpec: JSON|null, workspacePath: string|null,
  status: 'draft'|'refining'|'planning'|'active'|'done', createdAt }
```
`refinedSpec` JSON shape: `{ title, goals[], tech_stack[], constraints[], success_criteria[] }`

### Feature
```typescript
{ id, projectId, name, rawBrief, refinedSpec: JSON|null,
  status: 'pending'|'refining'|'planning'|'active'|'done', order, createdAt }
```
Features belong to a project. Each feature goes through its own refinement → plan → execution cycle.
The first feature is always named "Initial Feature".

### Phase
```typescript
{ id, projectId, featureId: string|null, title, order,
  status: 'pending'|'in_progress'|'done' }
```

### Ticket
```typescript
{ id, phaseId, title, description, acceptanceCriteria,
  status: 'pending'|'in_progress'|'blocked'|'done',
  blockedReason: string|null, createdAt }
```

### Notification
```typescript
{ id, projectId, ticketId: string|null, message, read, createdAt }
```

---

## Event System (WebSocket)

All real-time events flow: **Python orchestrator → POST /internal/emit → NestJS → socket.io → React**

| Event                  | Direction         | Payload                                      |
|------------------------|-------------------|----------------------------------------------|
| `refinement:question`  | server → client   | `{ question, project_id, feature_id }`       |
| `refinement:complete`  | server → client   | `{ spec, project_id, feature_id }`           |
| `planning:complete`    | server → client   | `{ plan, project_id, feature_id }`           |
| `coding:started`       | server → client   | `{ ticket_id, ticket_title, workspace }`     |
| `coding:log`           | server → client   | `{ ticket_id, log }`                         |
| `coding:complete`      | server → client   | `{ ticket_id, workspace }`                   |
| `coding:error`         | server → client   | `{ ticket_id, error }`                       |
| `join:project`         | client → server   | `projectId`                                  |
| `refinement:answer`    | client → server   | `{ projectId, featureId, answer }`           |

Queue key for answers: `project_id:feature_id` when feature_id present, else `project_id`.

---

## Agent Models

| Agent             | Model                      | Purpose                                |
|-------------------|----------------------------|----------------------------------------|
| RefinementAgent   | llama-3.1-8b-instant       | Fast interactive Q&A, up to 10 turns   |
| PlannerAgent      | llama-3.3-70b-versatile    | Deep reasoning for phase/ticket design |
| TicketSpecAgent   | llama-3.3-70b-versatile    | Detailed pre-implementation specs      |
| CoderAgent        | Claude Code CLI (`claude`) | File writing and code execution        |

All Groq calls use `GROQ_API_KEY` from environment.

---

## Auto-Execution Chain

```
planning:complete
  → create phases + tickets in DB (scoped to feature)
  → mark feature status: active
  → triggerNextTicket(projectId, featureId)
      → find first pending ticket in feature's phases
      → POST /jobs/execute

coding:complete
  → mark ticket: done
  → create notification
  → triggerNextTicket(projectId, featureId)
      → if no more pending tickets:
          → mark feature: done
          → find next pending feature
          → mark it: refining
          → POST /jobs/refine (new refinement Q&A begins)
      → else:
          → POST /jobs/execute (next ticket)
```

---

## Workspace Resolution

When executing a ticket, the workspace directory is resolved as:
1. If `project.workspace_path` is set → use that path (existing codebase mode)
2. Otherwise → `~/auto-code-projects/<title-slug>-<project_id[:8]>/`

**AUTOCODE.md in workspace:** When auto-code initializes in an existing directory, it checks for
`AUTOCODE.md`. If found, it is injected into every agent prompt as project context.
If not found, auto-code scans the project and generates one (see: `agents/workspace_init.py`).

---

## Conventions for Generated Code

When coding into a workspace, agents should follow these rules unless AUTOCODE.md in the target
workspace specifies otherwise:

- **File creation**: prefer editing existing files over creating new ones
- **No speculative abstractions**: implement exactly what the ticket requires
- **No placeholder comments**: every TODO in a ticket must be implemented, not deferred
- **Test files**: create alongside the implementation file (e.g. `foo.test.ts` next to `foo.ts`)
- **Commit after each ticket**: `git add -A && git commit -m "feat: <ticket title>"`

---

## Adding a New Feature to an Existing Project

1. Click "**+ add feature**" on the project board (feature tabs row)
2. Enter feature name in the modal
3. Describe the feature in the refinement chat — agent will ask clarifying questions
4. Feature is queued; if a feature is currently active, the new one waits
5. When the active feature finishes, the queued feature auto-starts refinement

API: `POST /features { projectId, name, rawBrief }` — creates feature with status `pending`,
triggers `/jobs/refine` with `feature_id`.

---

## Starting the System

```bash
# Start API + Web (Docker)
docker compose up -d

# Start Orchestrator (host, must be outside Docker)
bash start-orchestrator.sh

# Rebuild after code changes
docker compose build api web && docker compose up -d
```

**Critical:** `start-orchestrator.sh` must NOT contain `--reload`. The flag kills background
async tasks on file changes, breaking refinement mid-conversation.

---

## Environment

```bash
GROQ_API_KEY=sk-...                        # Required: Groq API key
ORCHESTRATOR_URL=http://localhost:48001    # Default; Docker services use host.docker.internal:48001
WORKSPACE_ROOT=~/auto-code-projects        # Optional: override workspace root
```

---

## Out of Scope (Not Implemented)

- Parallel multi-agent ticket execution (LangGraph)
- GitHub Issues / PR sync
- Git branch per ticket
- External notifications (Slack, email)
- Multi-user / team support
- VPS / cloud deployment
- Native test runner integration
