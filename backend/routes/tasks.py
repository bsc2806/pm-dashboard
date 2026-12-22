from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timezone
import models
from database import get_db

router = APIRouter(prefix="/api/tasks", tags=["tasks"])

VALID_STATUSES = ["backlog", "in_progress", "review", "pending_approval", "done"]
VALID_PRIORITIES = ["low", "medium", "high", "urgent"]


class TaskCreate(BaseModel):
    title: str
    description: str = ""
    project_id: Optional[int] = None
    agent_id: Optional[int] = None
    priority: str = "medium"
    status: str = "backlog"


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    project_id: Optional[int] = None
    agent_id: Optional[int] = None
    status: Optional[str] = None
    priority: Optional[str] = None


class ConversationResponse(BaseModel):
    id: int
    role: str
    content: str
    ai_model: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class TaskResponse(BaseModel):
    id: int
    title: str
    description: str
    project_id: Optional[int]
    project_name: Optional[str]
    project_color: Optional[str]
    agent_id: Optional[int]
    agent_name: Optional[str]
    agent_avatar: Optional[str]
    status: str
    priority: str
    approved_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime
    conversation_count: int = 0

    class Config:
        from_attributes = True


def to_response(task: models.Task) -> TaskResponse:
    return TaskResponse(
        id=task.id,
        title=task.title,
        description=task.description,
        project_id=task.project_id,
        project_name=task.project.name if task.project else None,
        project_color=task.project.color if task.project else None,
        agent_id=task.agent_id,
        agent_name=task.agent.name if task.agent else None,
        agent_avatar=task.agent.avatar if task.agent else None,
        status=task.status,
        priority=task.priority,
        approved_at=task.approved_at,
        created_at=task.created_at,
        updated_at=task.updated_at,
        conversation_count=len(task.conversations),
    )


@router.get("", response_model=list[TaskResponse])
def list_tasks(
    project_id: Optional[int] = None,
    agent_id: Optional[int] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(models.Task)
    if project_id:
        q = q.filter(models.Task.project_id == project_id)
    if agent_id:
        q = q.filter(models.Task.agent_id == agent_id)
    if status:
        q = q.filter(models.Task.status == status)
    return [to_response(t) for t in q.order_by(models.Task.created_at.desc()).all()]


@router.post("", response_model=TaskResponse, status_code=201)
def create_task(payload: TaskCreate, db: Session = Depends(get_db)):
    task = models.Task(**payload.model_dump())
    db.add(task)
    db.commit()
    db.refresh(task)
    return to_response(task)


@router.get("/{task_id}", response_model=TaskResponse)
def get_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return to_response(task)


@router.patch("/{task_id}", response_model=TaskResponse)
def update_task(task_id: int, payload: TaskUpdate, db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    for k, v in payload.model_dump(exclude_none=True).items():
        setattr(task, k, v)
    db.commit()
    db.refresh(task)
    return to_response(task)


@router.post("/{task_id}/approve", response_model=TaskResponse)
def approve_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    task.status = "done"
    task.approved_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(task)
    return to_response(task)


@router.get("/{task_id}/conversations", response_model=list[ConversationResponse])
def get_conversations(task_id: int, db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task.conversations


@router.delete("/{task_id}", status_code=204)
def delete_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()
