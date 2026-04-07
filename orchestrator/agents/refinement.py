import json
import os
import anthropic
from typing import Callable, Awaitable
from agents.base import BaseAgent
from models.schemas import RefinedSpec

SYSTEM_PROMPT = """You are a senior software architect helping refine project briefs.
Given a rough project brief, ask clarifying questions one at a time to understand:
- The core goals
- Target users
- Tech stack preferences
- Constraints (timeline, budget, complexity)
- Success criteria

Once you have enough information, respond with ONLY a JSON object matching this schema:
{
  "title": "string",
  "goals": ["string"],
  "tech_stack": ["string"],
  "constraints": ["string"],
  "success_criteria": ["string"]
}

If the brief is already detailed enough, skip questions and return the JSON immediately.
Always end your response with the JSON object wrapped in <spec> tags like: <spec>{...}</spec>
"""


class RefinementAgent(BaseAgent):
    def __init__(self):
        self.client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))

    async def run(
        self,
        input: dict,
        ws_callback: Callable[[str, dict], Awaitable[None]],
    ) -> RefinedSpec:
        project_id = input["project_id"]
        raw_brief = input["raw_brief"]

        await ws_callback("refinement:started", {"project_id": project_id})

        messages = [{"role": "user", "content": f"Project brief:\n\n{raw_brief}"}]

        max_turns = 10
        for turn in range(max_turns):
            response = self.client.messages.create(
                model="claude-sonnet-4-6",
                max_tokens=1024,
                system=SYSTEM_PROMPT,
                messages=messages,
            )

            assistant_text = response.content[0].text

            # Check if spec is ready
            if "<spec>" in assistant_text:
                spec_json = assistant_text.split("<spec>")[1].split("</spec>")[0].strip()
                spec_data = json.loads(spec_json)
                spec = RefinedSpec(**spec_data)
                await ws_callback("refinement:complete", {
                    "project_id": project_id,
                    "spec": spec.model_dump(),
                })
                return spec

            # Agent has a question — stream it to frontend
            await ws_callback("refinement:question", {
                "project_id": project_id,
                "question": assistant_text,
                "turn": turn,
            })

            # Wait for answer (in real flow, NestJS receives the answer via WS and calls back)
            # For now: raise to indicate the job needs user input
            raise NeedsUserInputError(question=assistant_text, project_id=project_id)

        raise RuntimeError("Refinement agent exceeded max turns without producing a spec")


class NeedsUserInputError(Exception):
    def __init__(self, question: str, project_id: str):
        self.question = question
        self.project_id = project_id
        super().__init__(f"Agent needs input for project {project_id}: {question}")
