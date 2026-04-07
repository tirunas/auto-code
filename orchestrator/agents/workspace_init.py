"""
WorkspaceInitAgent — runs once when auto-code first touches a workspace.

If AUTOCODE.md exists: reads and returns it (no LLM call needed).
If AUTOCODE.md is missing: scans the project and generates one via Claude CLI,
then writes it to the workspace root.
"""

import asyncio
import shutil
import os
import concurrent.futures
from pathlib import Path
from typing import Optional

AUTOCODE_FILENAME = "AUTOCODE.md"

SCAN_IGNORE = {
    "node_modules", "__pycache__", ".git", "dist", "build", ".venv",
    "venv", ".next", ".nuxt", "coverage", ".pytest_cache", ".mypy_cache",
    "target",
}

SYSTEM_PROMPT = """You are a senior software architect. Given a snapshot of an existing codebase,
write an AUTOCODE.md file that will serve as a reference document for AI coding agents working in this project.

The file must include these sections:
1. **Project Identity** — name, purpose, current status, audience
2. **What This Project Does** — key features and user-facing capabilities
3. **Tech Stack** — languages, frameworks, key libraries with versions if detectable
4. **Directory Structure** — annotated file tree of the most important files/folders
5. **Architecture Overview** — how components connect, data flow, key patterns
6. **Conventions** — naming, file placement, testing approach, commit style (infer from existing code)
7. **Key Entry Points** — how to run, build, test the project
8. **Data Model** — core entities/schemas if applicable
9. **Out of Scope** — things intentionally NOT in this project

Be specific and concrete. Reference actual file paths and real code patterns you see.
Do NOT make up things that aren't in the codebase. Write in a terse, factual style for AI agents.
"""


class WorkspaceInitAgent:
    def __init__(self):
        self.claude_bin = shutil.which("claude") or os.path.expanduser("~/.local/bin/claude")

    def _read_autocode(self, workspace: Path) -> Optional[str]:
        path = workspace / AUTOCODE_FILENAME
        if path.exists():
            try:
                return path.read_text(encoding="utf-8")
            except Exception:
                return None
        return None

    def _collect_snapshot(self, workspace: Path, max_files: int = 80, max_content_files: int = 12) -> str:
        lines = ["## File Tree\n"]
        file_paths = []

        for p in sorted(workspace.rglob("*")):
            if any(part in SCAN_IGNORE or part.startswith(".") for part in p.parts[len(workspace.parts):]):
                continue
            rel = p.relative_to(workspace)
            indent = "  " * (len(rel.parts) - 1)
            lines.append(f"{indent}{rel.name}{'/' if p.is_dir() else ''}")
            if p.is_file():
                file_paths.append(p)
            if len(lines) >= max_files:
                lines.append("  ... (truncated)")
                break

        priority_names = {
            "package.json", "pyproject.toml", "setup.py", "Cargo.toml",
            "requirements.txt", "go.mod", "README.md", "README",
            "docker-compose.yml", "Dockerfile", ".env.example",
        }
        priority_exts = {".ts", ".tsx", ".py", ".go", ".rs", ".java", ".cs"}
        entry_keywords = {"main", "app", "index", "server", "mod"}

        selected = []
        for p in file_paths:
            if p.name in priority_names:
                selected.append(p)
        for p in file_paths:
            if p in selected:
                continue
            if p.suffix in priority_exts and any(kw in p.stem.lower() for kw in entry_keywords):
                selected.append(p)
            if len(selected) >= max_content_files:
                break

        lines.append("\n## Key File Contents\n")
        for p in selected[:max_content_files]:
            try:
                content = p.read_text(encoding="utf-8", errors="replace")
                if len(content) > 3000:
                    content = content[:3000] + "\n... (truncated)"
                rel = p.relative_to(workspace)
                lines.append(f"\n### {rel}\n```\n{content}\n```")
            except Exception:
                pass

        return "\n".join(lines)

    def ensure(self, workspace: Path, project_title: str = "") -> str:
        """Returns AUTOCODE.md content. Reads existing or generates via Claude CLI."""
        existing = self._read_autocode(workspace)
        if existing:
            return existing

        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            future = pool.submit(self._generate_sync, workspace, project_title)
            return future.result(timeout=120)

    def _generate_sync(self, workspace: Path, project_title: str) -> str:
        return asyncio.run(self._generate_async(workspace, project_title))

    async def _generate_async(self, workspace: Path, project_title: str) -> str:
        snapshot = self._collect_snapshot(workspace)
        hint = f"Project directory: {workspace}\n"
        if project_title:
            hint += f"Project name: {project_title}\n"

        prompt = f"{SYSTEM_PROMPT}\n\n{hint}\n{snapshot}"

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
        content = "\n".join(output_chunks).strip()

        if content:
            try:
                (workspace / AUTOCODE_FILENAME).write_text(content, encoding="utf-8")
            except Exception:
                pass

        return content
