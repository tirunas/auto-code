import asyncio
import shutil
import os
from pathlib import Path
from agents.base import BaseAgent

SYSTEM_PROMPT = """You are a senior software engineer writing a detailed implementation spec for a single development ticket.

Given a ticket and project context, produce a precise technical spec that tells a coding agent EXACTLY what to do.

Your spec must include:
1. **Summary**: One sentence of what this ticket accomplishes
2. **Files to create/modify**: Exact paths with brief description of each change
3. **Implementation steps**: Numbered, concrete steps (include function signatures, data shapes, API contracts)
4. **Acceptance criteria**: Specific, testable conditions
5. **Dependencies**: Any packages to install or existing code to import

Target enterprise-grade, production-quality, performant and secure code.
Return ONLY the spec as plain text. No JSON. No tags.
"""


class TicketSpecAgent(BaseAgent):
    def __init__(self):
        self.claude_bin = shutil.which("claude") or os.path.expanduser("~/.local/bin/claude")

    def _get_workspace_tree(self, workspace: Path, max_files: int = 60) -> str:
        lines = []
        try:
            for p in sorted(workspace.rglob("*")):
                if any(part.startswith('.') or part in ('node_modules', '__pycache__', 'dist', 'build', '.venv')
                       for part in p.parts):
                    continue
                rel = p.relative_to(workspace)
                indent = "  " * (len(rel.parts) - 1)
                lines.append(f"{indent}{rel.name}{'/' if p.is_dir() else ''}")
                if len(lines) >= max_files:
                    lines.append("  ... (truncated)")
                    break
        except Exception:
            pass
        return "\n".join(lines) if lines else "(empty workspace)"

    def run(self, ticket: dict, project: dict, workspace: Path) -> str:
        """Synchronous wrapper that runs async subprocess in thread pool to avoid event loop conflict."""
        import concurrent.futures
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            future = pool.submit(self._run_sync, ticket, project, workspace)
            return future.result(timeout=120)

    def _run_sync(self, ticket: dict, project: dict, workspace: Path) -> str:
        return asyncio.run(self._run_async(ticket, project, workspace))

    async def _run_async(self, ticket: dict, project: dict, workspace: Path) -> str:
        tree = self._get_workspace_tree(workspace)
        tech_stack = ", ".join(project.get("tech_stack", [])) or "as appropriate"

        autocode_section = ""
        if project.get("autocode_md"):
            autocode_section = f"\nProject context (AUTOCODE.md):\n{project['autocode_md']}\n"

        prompt = f"""{SYSTEM_PROMPT}

Project: {project.get('title', 'Unknown')}
Tech Stack: {tech_stack}
{autocode_section}
Current workspace file tree:
{tree}

Ticket to implement:
Title: {ticket['title']}
Description: {ticket.get('description', '')}
Acceptance Criteria: {ticket.get('acceptanceCriteria', '')}

Write the detailed implementation spec for this ticket."""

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
        return "\n".join(output_chunks).strip() or f"Implement: {ticket['title']}\n{ticket.get('description', '')}"
