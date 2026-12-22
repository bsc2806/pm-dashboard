from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base


class Team(Base):
    __tablename__ = "teams"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    color = Column(String(20), nullable=False, default="#6366f1")  # hex color
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    agents = relationship("Agent", back_populates="team")
    tasks = relationship("Task", back_populates="team")


class Agent(Base):
    __tablename__ = "agents"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    avatar = Column(String(10), nullable=False, default="🤖")  # 이모지
    team_id = Column(Integer, ForeignKey("teams.id"), nullable=True)
    role = Column(String(100), nullable=False)           # 역할명 (예: 백엔드 개발자)
    ai_model = Column(String(50), nullable=False)        # claude-sonnet-4-5 / gpt-4o / gemini-pro 등
    skills = Column(Text, nullable=False, default="[]")  # JSON 배열
    instructions = Column(Text, nullable=False, default="")  # 시스템 프롬프트
    status = Column(String(20), nullable=False, default="active")  # active / inactive
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    team = relationship("Team", back_populates="agents")
    tasks = relationship("Task", back_populates="agent")


class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=False, default="")
    team_id = Column(Integer, ForeignKey("teams.id"), nullable=True)
    agent_id = Column(Integer, ForeignKey("agents.id"), nullable=True)
    status = Column(String(50), nullable=False, default="backlog")
    # backlog | in_progress | review | pending_approval | done
    priority = Column(String(20), nullable=False, default="medium")
    # low | medium | high | urgent
    approved_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    team = relationship("Team", back_populates="tasks")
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
