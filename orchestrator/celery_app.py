import os
from celery import Celery

_redis_url = os.getenv("REDIS_URL", "redis://localhost:6379/0")
BROKER_URL = os.getenv("CELERY_BROKER_URL", _redis_url)
RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND", _redis_url)

celery_app = Celery(
    "auto_code",
    broker=BROKER_URL,
    backend=RESULT_BACKEND,
    include=[
        "workers.tasks",
    ],
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    task_reject_on_worker_lost=True,
    task_track_started=True,
    result_expires=86400,        # results expire after 24 h
    broker_connection_retry_on_startup=True,
)
