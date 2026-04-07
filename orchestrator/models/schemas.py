from pydantic import BaseModel
from typing import Optional, List


class RefineJobRequest(BaseModel):
    project_id: str
    feature_id: Optional[str] = None
    raw_brief: str
    workspace_path: Optional[str] = None


class RefinedSpec(BaseModel):
    title: str
    goals: List[str]
    tech_stack: List[str]
    constraints: List[str]
    success_criteria: List[str]


class PlanJobRequest(BaseModel):
    project_id: str
    feature_id: Optional[str] = None
    refined_spec: RefinedSpec


class TicketSchema(BaseModel):
    title: str
    description: str
    acceptance_criteria: str
    complexity: str  # 'small' | 'medium' | 'large'


class PhaseSchema(BaseModel):
    title: str
    order: int
    tickets: List[TicketSchema]


class ProjectPlan(BaseModel):
    phases: List[PhaseSchema]


class WsMessage(BaseModel):
    event: str
    data: dict
