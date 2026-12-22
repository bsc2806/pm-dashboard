from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Table
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base

# 에이전트 ↔ 프로젝트 중간 테이블 (N:N)
agent_projects = Table(
    "agent_projects", Base.metadata,
    Column("agent_id", Integer, ForeignKey("agents.id", ondelete="CASCADE"), primary_key=True),
    Column("project_id", Integer, ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True),
)


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    color = Column(String(20), nullable=False, default="#6366f1")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    agents = relationship("Agent", secondary=agent_projects, back_populates="projects")
    tasks = relationship("Task", back_populates="project")


class Agent(Base):
    __tablename__ = "agents"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    avatar = Column(String(10), nullable=False, default="🤖")
    role = Column(String(100), nullable=False)
    ai_model = Column(String(50), nullable=False)
    skills = Column(Text, nullable=False, default="[]")
    instructions = Column(Text, nullable=False, default="")
    status = Column(String(20), nullable=False, default="active")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    projects = relationship("Project", secondary=agent_projects, back_populates="agents")
    tasks = relationship("Task", back_populates="agent")


class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=False, default="")
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=True)
    agent_id = Column(Integer, ForeignKey("agents.id"), nullable=True)
    status = Column(String(50), nullable=False, default="backlog")
    # backlog | in_progress | review | pending_approval | done
    priority = Column(String(20), nullable=False, default="medium")
    # low | medium | high | urgent
    approved_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    project = relationship("Project", back_populates="tasks")
    agent = relationship("Agent", back_populates="tasks")
    conversations = relationship("TaskConversation", back_populates="task", cascade="all, delete-orphan")


class TaskConversation(Base):
    __tablename__ = "task_conversations"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=False)
    role = Column(String(20), nullable=False)       # user | assistant
    content = Column(Text, nullable=False)
    ai_model = Column(String(50), nullable=True)    # 실제 사용된 모델 (assistant일 때)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    task = relationship("Task", back_populates="conversations")
