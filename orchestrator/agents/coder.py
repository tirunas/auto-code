import asyncio
import os
import shutil
from pathlib import Path
from typing import Callable, Awaitable
from agents.base import BaseAgent
from agents.ticket_spec import TicketSpecAgent
from agents.workspace_init import WorkspaceInitAgent

# All generated projects land here: ~/auto-code-projects/<project_id>/
WORKSPACE_ROOT = Path(os.environ.get("WORKSPACE_ROOT", Path.home() / "auto-code-projects"))

CODER_PROMPT_TEMPLATE = """You are an expert software engineer implementing a specific development ticket.

Project: {project_title}
Tech Stack: {tech_stack}
Working directory: {workspace}

=== PROJECT CONTEXT (AUTOCODE.md) ===
{autocode_md}
=====================================

=== IMPLEMENTATION SPEC ===
{spec}
===========================

Implement this ticket fully according to the spec above.
Follow the conventions and architecture described in AUTOCODE.md.
Create or edit files in the working directory as needed.
Write clean, production-quality code.
"""


class CoderAgent(BaseAgent):
    def __init__(self):
        self.claude_bin = shutil.which("claude") or os.path.expanduser("~/.local/bin/claude")
        self.spec_agent = TicketSpecAgent()
        self.workspace_init = WorkspaceInitAgent()

    def get_workspace(self, project_id: str, project_title: str) -> Path:
        slug = "".join(c if c.isalnum() or c in "-_" else "-" for c in project_title.lower()).strip("-")
        workspace = WORKSPACE_ROOT / f"{slug}-{project_id[:8]}"
        workspace.mkdir(parents=True, exist_ok=True)
        return workspace

    async def run(
        self,
        input: dict,
        ws_callback: Callable[[str, dict], Awaitable[None]],
    ) -> dict:
        project_id = input["project_id"]
        feature_id = input.get("feature_id")
        ticket = input["ticket"]
        project = input.get("project", {})

        ticket_id = ticket["id"]
        ticket_title = ticket["title"]
        project_title = project.get("title", "project")

        custom_path = project.get("workspace_path")
        if custom_path:
            workspace = Path(custom_path).expanduser()
            workspace.mkdir(parents=True, exist_ok=True)
        else:
            workspace = self.get_workspace(project_id, project_title)

        await ws_callback("coding:started", {
            "project_id": project_id,
            "feature_id": feature_id,
            "ticket_id": ticket_id,
            "ticket_title": ticket_title,
            "workspace": str(workspace),
        })

        # Ensure AUTOCODE.md exists in workspace (reads or generates)
        await ws_callback("coding:log", {
            "project_id": project_id,
            "ticket_id": ticket_id,
            "ticket_title": ticket_title,
            "log": "⟳ reading project context (AUTOCODE.md)...",
        })
        autocode_md = self.workspace_init.ensure(workspace, project_title)
        project["autocode_md"] = autocode_md

        # Generate detailed implementation spec before coding
        await ws_callback("coding:log", {
            "project_id": project_id,
            "ticket_id": ticket_id,
            "ticket_title": ticket_title,
            "log": "⟳ generating implementation spec...",
        })
        try:
            spec = self.spec_agent.run(ticket, project, workspace)
        except Exception as e:
            # Fallback to raw ticket description if spec generation fails
            spec = f"Title: {ticket_title}\nDescription: {ticket.get('description', '')}\nAcceptance Criteria: {ticket.get('acceptanceCriteria', '')}"

        await ws_callback("coding:log", {
            "project_id": project_id,
            "ticket_id": ticket_id,
            "ticket_title": ticket_title,
            "log": "✓ spec ready — starting implementation",
        })

        prompt = CODER_PROMPT_TEMPLATE.format(
            project_title=project_title,
            tech_stack=", ".join(project.get("tech_stack", [])) or "as appropriate",
            workspace=str(workspace),
            autocode_md=project.get("autocode_md", "(not available)"),
            spec=spec,
        )

        try:
            proc = await asyncio.create_subprocess_exec(
                self.claude_bin, "-p", prompt,
                "--allowedTools", "Write,Edit,Bash,Read,Glob,Grep",
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
                cwd=str(workspace),
            )

            output_lines = []
            async for line in proc.stdout:
                decoded = line.decode("utf-8", errors="replace").rstrip()
                if decoded:
                    output_lines.append(decoded)
                    await ws_callback("coding:log", {
                        "project_id": project_id,
                        "feature_id": feature_id,
                        "ticket_id": ticket_id,
                        "ticket_title": ticket_title,
                        "log": decoded,
                    })

            await proc.wait()

            if proc.returncode != 0:
                raise RuntimeError(f"claude exited with code {proc.returncode}")

            full_output = "\n".join(output_lines)
            await ws_callback("coding:complete", {
                "project_id": project_id,
                "feature_id": feature_id,
                "ticket_id": ticket_id,
                "ticket_title": ticket_title,
                "workspace": str(workspace),
                "output": full_output,
            })
            return {"ticket_id": ticket_id, "workspace": str(workspace), "output": full_output}

        except FileNotFoundError:
            raise RuntimeError(
                f"claude CLI not found at {self.claude_bin}. "
                "Please ensure Claude Code CLI is installed and in PATH."
            )
