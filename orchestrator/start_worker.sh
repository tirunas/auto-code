#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

if [ -f ../.env ]; then
  export $(grep -v '^#' ../.env | xargs)
fi

exec .venv/bin/celery -A celery_app worker \
  --loglevel=info \
  --concurrency=2 \
  --queues=default \
  --hostname=auto-code-worker@%h
