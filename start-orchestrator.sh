#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ORCHESTRATOR_DIR="$SCRIPT_DIR/orchestrator"

# Load .env if present
if [ -f "$SCRIPT_DIR/.env" ]; then
  export $(grep -v '^#' "$SCRIPT_DIR/.env" | xargs)
fi

# Use venv if it exists, otherwise create one
VENV="$ORCHESTRATOR_DIR/.venv"
if [ ! -d "$VENV" ]; then
  echo "→ Creating virtual environment..."
  python3 -m venv "$VENV"
fi

source "$VENV/bin/activate"

echo "→ Installing dependencies..."
pip install -q -r "$ORCHESTRATOR_DIR/requirements.txt"

echo "→ Starting orchestrator on http://localhost:48001"
cd "$ORCHESTRATOR_DIR"
exec uvicorn main:app --host 0.0.0.0 --port 48001
