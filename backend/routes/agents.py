from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
import json
import models
from database import get_db

router = APIRouter(prefix="/api/agents", tags=["agents"])


class ProjectRef(BaseModel):
    id: int
    name: str
    color: str


class AgentCreate(BaseModel):
    name: str
    avatar: str = "🤖"
    project_ids: list[int] = []
    role: str
    ai_model: str = "claude-sonnet-4-5"
    skills: list[str] = []
    instructions: str = ""


class AgentUpdate(BaseModel):
    name: Optional[str] = None
    avatar: Optional[str] = None
    project_ids: Optional[list[int]] = None
    role: Optional[str] = None
    ai_model: Optional[str] = None
    skills: Optional[list[str]] = None
    instructions: Optional[str] = None
    status: Optional[str] = None


class AgentResponse(BaseModel):
    id: int
    name: str
    avatar: str
    projects: list[ProjectRef]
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
        projects=[ProjectRef(id=p.id, name=p.name, color=p.color) for p in agent.projects],
        role=agent.role,
        ai_model=agent.ai_model,
        skills=json.loads(agent.skills or "[]"),
        instructions=agent.instructions or "",
        status=agent.status,
    )


@router.get("", response_model=list[AgentResponse])
def list_agents(project_id: Optional[int] = None, db: Session = Depends(get_db)):
    q = db.query(models.Agent)
    if project_id:
        q = q.filter(models.Agent.projects.any(models.Project.id == project_id))
    return [to_response(a) for a in q.order_by(models.Agent.created_at).all()]


@router.post("", response_model=AgentResponse, status_code=201)
def create_agent(payload: AgentCreate, db: Session = Depends(get_db)):
    agent = models.Agent(
        name=payload.name,
        avatar=payload.avatar,
        role=payload.role,
        ai_model=payload.ai_model,
        skills=json.dumps(payload.skills, ensure_ascii=False),
        instructions=payload.instructions,
    )
    if payload.project_ids:
        projects = db.query(models.Project).filter(models.Project.id.in_(payload.project_ids)).all()
        agent.projects = projects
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

    if "project_ids" in data:
        project_ids = data.pop("project_ids")
        projects = db.query(models.Project).filter(models.Project.id.in_(project_ids)).all()
        agent.projects = projects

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
