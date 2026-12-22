from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
import models
from database import get_db

router = APIRouter(prefix="/api/teams", tags=["teams"])


class TeamCreate(BaseModel):
    name: str
    description: Optional[str] = None
    color: str = "#6366f1"


class TeamUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    color: Optional[str] = None


class TeamResponse(BaseModel):
    id: int
    name: str
    description: Optional[str]
    color: str
    agent_count: int = 0
    task_count: int = 0

    class Config:
        from_attributes = True


@router.get("", response_model=list[TeamResponse])
def list_teams(db: Session = Depends(get_db)):
    teams = db.query(models.Team).order_by(models.Team.created_at).all()
    result = []
    for t in teams:
        result.append(TeamResponse(
            id=t.id,
            name=t.name,
            description=t.description,
            color=t.color,
            agent_count=len(t.agents),
            task_count=len(t.tasks),
        ))
    return result


@router.post("", response_model=TeamResponse, status_code=201)
def create_team(payload: TeamCreate, db: Session = Depends(get_db)):
    team = models.Team(**payload.model_dump())
    db.add(team)
    db.commit()
    db.refresh(team)
    return TeamResponse(id=team.id, name=team.name, description=team.description, color=team.color)


@router.patch("/{team_id}", response_model=TeamResponse)
def update_team(team_id: int, payload: TeamUpdate, db: Session = Depends(get_db)):
    team = db.query(models.Team).filter(models.Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    for k, v in payload.model_dump(exclude_none=True).items():
        setattr(team, k, v)
    db.commit()
    db.refresh(team)
    return TeamResponse(id=team.id, name=team.name, description=team.description, color=team.color,
                        agent_count=len(team.agents), task_count=len(team.tasks))


@router.delete("/{team_id}", status_code=204)
def delete_team(team_id: int, db: Session = Depends(get_db)):
    team = db.query(models.Team).filter(models.Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    db.delete(team)
    db.commit()
