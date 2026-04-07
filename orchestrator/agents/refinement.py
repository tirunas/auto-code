import asyncio
import json
import shutil
import os
from typing import Callable, Awaitable
from agents.base import BaseAgent
from models.schemas import RefinedSpec

SYSTEM_PROMPT = """You are a senior software architect helping refine project briefs.
Given a rough project brief, extract and structure all information needed to build the project.
If anything is unclear, make reasonable assumptions based on industry best practices.

Respond ONLY with a JSON object wrapped in <spec> tags:
<spec>
{
  "title": "string",
  "goals": ["string"],
  "tech_stack": ["string"],
  "constraints": ["string"],
  "success_criteria": ["string"]
}
</spec>

Be thorough and specific. Never respond with a question — always produce the spec directly.
"""


class RefinementAgent(BaseAgent):
    def __init__(self):
        self.claude_bin = shutil.which("claude") or os.path.expanduser("~/.local/bin/claude")

    async def run(
        self,
        input: dict,
        ws_callback: Callable[[str, dict], Awaitable[None]],
        answer_queue: asyncio.Queue,
    ) -> RefinedSpec:
        project_id = input["project_id"]
        feature_id = input.get("feature_id")
        raw_brief = input["raw_brief"]

        await ws_callback("refinement:started", {"project_id": project_id, "feature_id": feature_id})

        prompt = f"{SYSTEM_PROMPT}\n\nProject brief:\n\n{raw_brief}"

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

        if "<spec>" not in full_output:
            raise RuntimeError(f"RefinementAgent: claude did not return a <spec> block. Output: {full_output[:500]}")

        spec_json = full_output.split("<spec>")[1].split("</spec>")[0].strip()
        spec_data = json.loads(spec_json)
        spec = RefinedSpec(**spec_data)

        await ws_callback("refinement:complete", {
            "project_id": project_id,
            "feature_id": feature_id,
            "spec": spec.model_dump(),
        })
        return spec
