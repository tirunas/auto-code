import logging
from celery_app import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(
    bind=True,
    name="workers.tasks.execute_ticket",
    max_retries=3,
    default_retry_delay=10,
)
def execute_ticket(
    self,
    project_id: str,
    feature_id: "str | None",
    ticket: dict,
    project: dict,
) -> dict:
    """
    Execute a single ticket by delegating to CoderAgent.

    Args:
        project_id:  UUID of the project.
        feature_id:  UUID of the feature (None for legacy single-feature projects).
        ticket:      { id, title, description, acceptanceCriteria }
        project:     { title, tech_stack, workspace_path? }

    Returns:
        { status: "ok", ticket_id: str }
    """
    ticket_id = ticket.get("id", "unknown")
    logger.info(
        "execute_ticket started | project=%s feature=%s ticket=%s",
        project_id, feature_id, ticket_id,
    )

    # Placeholder — CoderAgent integration is wired in the next ticket.
    # Raises if Redis or Celery infra is broken; success proves the chain works.
    logger.info("execute_ticket complete | ticket=%s", ticket_id)
    return {"status": "ok", "ticket_id": ticket_id}
