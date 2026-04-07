import json
import os
import anthropic
from typing import Callable, Awaitable
from agents.base import BaseAgent
from models.schemas import RefinedSpec, ProjectPlan

SYSTEM_PROMPT = """You are a senior software architect creating a development plan.
Given a validated project spec, break the project into phases, then break each phase into tickets.

Each ticket must have:
- title: short imperative title
- description: what needs to be done
- acceptance_criteria: how to verify it is done
- complexity: one of 'small', 'medium', 'large'

Return ONLY a JSON object wrapped in <plan> tags:
<plan>
{
  "phases": [
    {
      "title": "Phase N: Name",
      "order": N,
      "tickets": [...]
    }
  ]
}
</plan>

Rules:
- Phases should be logical milestones (e.g., Setup, Auth, Core Features, Testing)
- Tickets should be small enough to complete in 1-4 hours
- Order phases from foundation to features
"""


class PlannerAgent(BaseAgent):
    def __init__(self):
        self.client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))

    async def run(
        self,
        input: dict,
        ws_callback: Callable[[str, dict], Awaitable[None]],
    ) -> ProjectPlan:
        project_id = input["project_id"]
        spec: RefinedSpec = input["refined_spec"]

        await ws_callback("planning:started", {"project_id": project_id})

        spec_text = json.dumps(spec.model_dump(), indent=2)

        response = self.client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=4096,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": f"Project spec:\n\n{spec_text}"}],
        )

        text = response.content[0].text

        if "<plan>" not in text:
            raise RuntimeError("PlannerAgent: model did not return a <plan> block")

        plan_json = text.split("<plan>")[1].split("</plan>")[0].strip()
        plan_data = json.loads(plan_json)
        plan = ProjectPlan(**plan_data)

        await ws_callback("planning:complete", {
            "project_id": project_id,
            "plan": plan.model_dump(),
        })

        return plan
