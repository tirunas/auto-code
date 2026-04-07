import asyncio
import httpx
import os
import traceback
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

from fastapi import APIRouter, BackgroundTasks
from models.schemas import RefineJobRequest, PlanJobRequest, RefinedSpec
from agents.refinement import RefinementAgent
from agents.planner import PlannerAgent
from agents.coder import CoderAgent, WORKSPACE_ROOT
from agents.workspace_init import WorkspaceInitAgent
from pydantic import BaseModel
from typing import Optional

router = APIRouter(prefix="/jobs", tags=["jobs"])

NESTJS_URL = os.environ.get("NESTJS_URL", "http://localhost:48000")

# Maps project_id → asyncio.Queue for pending user answers
_answer_queues: dict[str, asyncio.Queue] = {}


async def emit_to_nestjs(event: str, data: dict):
    """Send event to NestJS which forwards it to the React client via WebSocket."""
    async with httpx.AsyncClient() as client:
        try:
            await client.post(
                f"{NESTJS_URL}/internal/emit",
                json={"event": event, "data": data},
                timeout=5.0,
            )
        except Exception as e:
            print(f"Failed to emit {event} to NestJS: {e}")


class AnswerRequest(BaseModel):
    project_id: str
    feature_id: Optional[str] = None
    answer: str


@router.post("/refine")
async def start_refinement(body: RefineJobRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(_run_refinement, body)
    return {"status": "started", "project_id": body.project_id}


@router.post("/answer")
async def submit_answer(body: AnswerRequest):
    # Try feature-scoped queue first, then fall back to project-scoped
    feature_key = f"{body.project_id}:{body.feature_id}" if body.feature_id else None
    q = (feature_key and _answer_queues.get(feature_key)) or _answer_queues.get(body.project_id)
    if q:
        await q.put(body.answer)
        return {"ok": True}
    return {"ok": False, "error": "No active refinement for this project"}


async def _run_refinement(body: RefineJobRequest):
    project_id = body.project_id
    feature_id = body.feature_id
    answer_queue: asyncio.Queue = asyncio.Queue()
    queue_key = f"{project_id}:{feature_id}" if feature_id else project_id
    _answer_queues[queue_key] = answer_queue

    agent = RefinementAgent()
    try:
        logger.info(f"Starting refinement for {project_id} feature={feature_id}")
        spec = await agent.run(
            {"project_id": project_id, "feature_id": feature_id, "raw_brief": body.raw_brief},
            emit_to_nestjs,
            answer_queue,
        )
        logger.info(f"Refinement complete for {project_id}, starting planning")
        # Read AUTOCODE.md from workspace if it exists (don't generate here — no workspace yet for new projects)
        autocode_md = ""
        if body.workspace_path:
            from pathlib import Path
            autocode_md = WorkspaceInitAgent()._read_autocode(Path(body.workspace_path).expanduser()) or ""
        await _run_planning(PlanJobRequest(project_id=project_id, feature_id=feature_id, refined_spec=spec), autocode_md=autocode_md)
    except Exception as e:
        logger.error(f"Refinement failed for {project_id}: {e}\n{traceback.format_exc()}")
        await emit_to_nestjs("refinement:error", {
            "project_id": project_id,
            "feature_id": feature_id,
            "error": str(e),
        })
    finally:
        _answer_queues.pop(queue_key, None)


@router.post("/plan")
async def start_planning(body: PlanJobRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(_run_planning, body)
    return {"status": "started", "project_id": body.project_id}


async def _run_planning(body: PlanJobRequest, autocode_md: str = ""):
    agent = PlannerAgent()
    try:
        await agent.run(
            {"project_id": body.project_id, "feature_id": body.feature_id, "refined_spec": body.refined_spec, "autocode_md": autocode_md},
            emit_to_nestjs,
        )
    except Exception as e:
        await emit_to_nestjs("planning:error", {
            "project_id": body.project_id,
            "feature_id": body.feature_id,
            "error": str(e),
        })


class ExecuteTicketRequest(BaseModel):
    project_id: str
    feature_id: Optional[str] = None
    ticket: dict   # { id, title, description, acceptanceCriteria }
    project: dict  # { title, tech_stack, workspace_path? }


@router.post("/execute")
async def execute_ticket(body: ExecuteTicketRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(_run_coding, body)
    return {"status": "started", "ticket_id": body.ticket.get("id")}


async def _run_coding(body: ExecuteTicketRequest):
    agent = CoderAgent()
    try:
        await agent.run(
            {
                "project_id": body.project_id,
                "feature_id": body.feature_id,
                "ticket": body.ticket,
                "project": body.project,
            },
            emit_to_nestjs,
        )
    except Exception as e:
        await emit_to_nestjs("coding:error", {
            "project_id": body.project_id,
            "feature_id": body.feature_id,
            "ticket_id": body.ticket.get("id"),
            "error": str(e),
        })
