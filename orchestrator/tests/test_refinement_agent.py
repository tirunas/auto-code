import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from agents.refinement import RefinementAgent
from models.schemas import RefinedSpec


@pytest.mark.asyncio
async def test_refinement_agent_produces_refined_spec():
    """Agent returns a RefinedSpec when given a raw brief."""
    messages_sent = []

    async def fake_callback(event: str, data: dict):
        messages_sent.append({"event": event, "data": data})

    mock_message = MagicMock()
    mock_message.content = [
        MagicMock(
            type="text",
            text='<spec>{"title":"Todo App","goals":["CRUD todos"],"tech_stack":["React","NestJS"],"constraints":[],"success_criteria":["User can add/remove todos"]}</spec>'
        )
    ]

    with patch("agents.refinement.anthropic.Anthropic") as MockAnthropic:
        mock_client = MagicMock()
        MockAnthropic.return_value = mock_client
        mock_client.messages.create.return_value = mock_message

        agent = RefinementAgent()
        result = await agent.run(
            {"project_id": "proj-1", "raw_brief": "Build a todo app"},
            fake_callback,
        )

    assert isinstance(result, RefinedSpec)
    assert result.title == "Todo App"
    assert len(messages_sent) >= 1
    assert any(m["event"] == "refinement:complete" for m in messages_sent)
