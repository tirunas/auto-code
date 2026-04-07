from abc import ABC, abstractmethod
from typing import Callable, Awaitable, Any


class BaseAgent(ABC):
    @abstractmethod
    async def run(
        self,
        input: dict,
        ws_callback: Callable[[str, dict], Awaitable[None]],
    ) -> Any:
        """
        Run the agent.

        Args:
            input: Job input data
            ws_callback: async fn(event, data) to stream messages back to NestJS
        Returns:
            Agent result (Pydantic model)
        """
        ...
