# Explicit import ensures Celery task registry is populated when this package is loaded.
from workers import tasks as _tasks  # noqa: F401
