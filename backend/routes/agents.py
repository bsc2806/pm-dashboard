from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
import json
import models
from database import get_db

router = APIRouter(prefix="/api/agents", tags=["agents"])


class AgentCreate(BaseModel):
    name: str
    avatar: str = "🤖"
    team_id: Optional[int] = None
    role: str
    ai_model: str = "claude-sonnet-4-5"
    skills: list[str] = []
    instructions: str = ""


class AgentUpdate(BaseModel):
    name: Optional[str] = None
    avatar: Optional[str] = None
    team_id: Optional[int] = None
    role: Optional[str] = None
    ai_model: Optional[str] = None
    skills: Optional[list[str]] = None
    instructions: Optional[str] = None
    status: Optional[str] = None


class AgentResponse(BaseModel):
    id: int
    name: str
    avatar: str
    team_id: Optional[int]
    team_name: Optional[str]
    team_color: Optional[str]
    role: str
    ai_model: str
    skills: list[str]
    instructions: str
    status: str

    class Config:
        from_attributes = True


def to_response(agent: models.Agent) -> AgentResponse:
    return AgentResponse(
        id=agent.id,
        name=agent.name,
        avatar=agent.avatar,
        team_id=agent.team_id,
        team_name=agent.team.name if agent.team else None,
        team_color=agent.team.color if agent.team else None,
        role=agent.role,
        ai_model=agent.ai_model,
        skills=json.loads(agent.skills or "[]"),
        instructions=agent.instructions or "",
        status=agent.status,
    )


@router.get("", response_model=list[AgentResponse])
def list_agents(team_id: Optional[int] = None, db: Session = Depends(get_db)):
    q = db.query(models.Agent)
    if team_id:
        q = q.filter(models.Agent.team_id == team_id)
    return [to_response(a) for a in q.order_by(models.Agent.created_at).all()]


@router.post("", response_model=AgentResponse, status_code=201)
def create_agent(payload: AgentCreate, db: Session = Depends(get_db)):
    agent = models.Agent(
        name=payload.name,
        avatar=payload.avatar,
        team_id=payload.team_id,
        role=payload.role,
        ai_model=payload.ai_model,
        skills=json.dumps(payload.skills, ensure_ascii=False),
        instructions=payload.instructions,
    )
    db.add(agent)
    db.commit()
    db.refresh(agent)
    return to_response(agent)


@router.get("/{agent_id}", response_model=AgentResponse)
def get_agent(agent_id: int, db: Session = Depends(get_db)):
    agent = db.query(models.Agent).filter(models.Agent.id == agent_id).first()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    return to_response(agent)


@router.patch("/{agent_id}", response_model=AgentResponse)
def update_agent(agent_id: int, payload: AgentUpdate, db: Session = Depends(get_db)):
    agent = db.query(models.Agent).filter(models.Agent.id == agent_id).first()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    data = payload.model_dump(exclude_none=True)
    if "skills" in data:
        data["skills"] = json.dumps(data["skills"], ensure_ascii=False)
    for k, v in data.items():
        setattr(agent, k, v)
    db.commit()
    db.refresh(agent)
    return to_response(agent)


@router.delete("/{agent_id}", status_code=204)
def delete_agent(agent_id: int, db: Session = Depends(get_db)):
    agent = db.query(models.Agent).filter(models.Agent.id == agent_id).first()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    db.delete(agent)
    db.commit()
