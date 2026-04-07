import json
import pytest
from unittest.mock import MagicMock, patch
from agents.planner import PlannerAgent
from models.schemas import RefinedSpec, ProjectPlan


@pytest.mark.asyncio
async def test_planner_produces_phases_and_tickets():
    messages_sent = []

    async def fake_callback(event: str, data: dict):
        messages_sent.append({"event": event, "data": data})

    plan_json = {
        "phases": [
            {
                "title": "Phase 1: Setup",
                "order": 1,
                "tickets": [
                    {
                        "title": "Init repo",
                        "description": "Create monorepo structure",
                        "acceptance_criteria": "docker compose up works",
                        "complexity": "small"
                    }
                ]
            }
        ]
    }

    mock_message = MagicMock()
    mock_message.content = [MagicMock(type="text", text=f"<plan>{json.dumps(plan_json)}</plan>")]

    with patch("agents.planner.anthropic.Anthropic") as MockAnthropic:
        mock_client = MagicMock()
        MockAnthropic.return_value = mock_client
        mock_client.messages.create.return_value = mock_message

        agent = PlannerAgent()
        spec = RefinedSpec(
            title="Todo App",
            goals=["CRUD todos"],
            tech_stack=["React", "NestJS"],
            constraints=[],
            success_criteria=["User can add/remove todos"],
        )
        result = await agent.run(
            {"project_id": "proj-1", "refined_spec": spec},
            fake_callback,
        )

    assert isinstance(result, ProjectPlan)
    assert len(result.phases) == 1
    assert len(result.phases[0].tickets) == 1
    assert any(m["event"] == "planning:complete" for m in messages_sent)
