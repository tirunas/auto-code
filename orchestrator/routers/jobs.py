import httpx
import os
from fastapi import APIRouter, BackgroundTasks, HTTPException
from models.schemas import RefineJobRequest, PlanJobRequest, RefinedSpec
from agents.refinement import RefinementAgent, NeedsUserInputError
from agents.planner import PlannerAgent

router = APIRouter(prefix="/jobs", tags=["jobs"])

NESTJS_URL = os.environ.get("NESTJS_URL", "http://api:3000")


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


@router.post("/refine")
async def start_refinement(body: RefineJobRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(_run_refinement, body)
    return {"status": "started", "project_id": body.project_id}


async def _run_refinement(body: RefineJobRequest):
    agent = RefinementAgent()
    try:
        spec = await agent.run(
            {"project_id": body.project_id, "raw_brief": body.raw_brief},
            emit_to_nestjs,
        )
        # Automatically start planning after refinement
        await _run_planning(PlanJobRequest(project_id=body.project_id, refined_spec=spec))
    except NeedsUserInputError as e:
        await emit_to_nestjs("refinement:question", {
            "project_id": e.project_id,
            "question": e.question,
        })


@router.post("/plan")
async def start_planning(body: PlanJobRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(_run_planning, body)
    return {"status": "started", "project_id": body.project_id}


async def _run_planning(body: PlanJobRequest):
    agent = PlannerAgent()
    try:
        await agent.run(
            {"project_id": body.project_id, "refined_spec": body.refined_spec},
            emit_to_nestjs,
        )
    except Exception as e:
        await emit_to_nestjs("planning:error", {
            "project_id": body.project_id,
            "error": str(e),
        })
