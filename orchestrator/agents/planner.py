import asyncio
import json
import shutil
import os
from typing import Callable, Awaitable
from agents.base import BaseAgent
from models.schemas import RefinedSpec, ProjectPlan

SYSTEM_PROMPT = """You are a senior software architect creating a detailed, granular development plan.
Given a validated project spec, break the project into phases, then break each phase into small, focused tickets.

Each ticket must have:
- title: short imperative title (e.g. "Add POST /api/users endpoint")
- description: detailed technical description including exact files, functions, data models, API contracts, libraries
- acceptance_criteria: specific, testable criteria
- complexity: one of 'small', 'medium', 'large'

Rules:
- Phases = logical milestones (Setup, DB/Models, Auth, API, UI, Integration, Tests)
- Each ticket = ONE focused unit of work
- Descriptions must be specific enough for zero-context implementation
- Target enterprise-grade, production-quality, performant and secure code in every ticket
- Scale tickets to actual scope (small feature: 3-5, full SaaS: 30-50+)

Return ONLY a JSON object wrapped in <plan> tags:
<plan>
{
  "phases": [
    {
      "title": "Phase N: Name",
      "order": N,
      "tickets": [
        {
          "title": "...",
          "description": "...",
          "acceptance_criteria": "...",
          "complexity": "small|medium|large"
        }
      ]
    }
  ]
}
</plan>
"""


class PlannerAgent(BaseAgent):
    def __init__(self):
        self.claude_bin = shutil.which("claude") or os.path.expanduser("~/.local/bin/claude")

    async def run(
        self,
        input: dict,
        ws_callback: Callable[[str, dict], Awaitable[None]],
    ) -> ProjectPlan:
        project_id = input["project_id"]
        feature_id = input.get("feature_id")
        spec: RefinedSpec = input["refined_spec"]

        await ws_callback("planning:started", {"project_id": project_id, "feature_id": feature_id})

        spec_text = json.dumps(spec.model_dump(), indent=2)
        autocode_md = input.get("autocode_md", "")
        context_section = f"\nProject context (AUTOCODE.md):\n{autocode_md}\n\n" if autocode_md else ""

        prompt = f"{SYSTEM_PROMPT}\n\n{context_section}Project spec:\n\n{spec_text}"

        proc = await asyncio.create_subprocess_exec(
            self.claude_bin, "-p", prompt,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
        )

        output_chunks = []
        async for line in proc.stdout:
            decoded = line.decode("utf-8", errors="replace").rstrip()
            if decoded:
                output_chunks.append(decoded)

        await proc.wait()
        full_output = "\n".join(output_chunks)

        if "<plan>" not in full_output:
            raise RuntimeError(f"PlannerAgent: claude did not return a <plan> block. Output: {full_output[:500]}")

        plan_json = full_output.split("<plan>")[1].split("</plan>")[0].strip()
        plan_data = json.loads(plan_json)
        plan = ProjectPlan(**plan_data)

        await ws_callback("planning:complete", {
            "project_id": project_id,
            "feature_id": feature_id,
            "plan": plan.model_dump(),
        })

        return plan
