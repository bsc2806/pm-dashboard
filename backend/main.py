import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from dotenv import load_dotenv
import models
from database import engine
from routes.projects import router as projects_router
from routes.agents import router as agents_router
from routes.tasks import router as tasks_router
from routes.execute import router as execute_router
from routes.files import router as files_router

load_dotenv()


def run_migrations():
    """기존 DB 스키마를 새 구조로 마이그레이션 (teams → projects, agent N:N)"""
    with engine.connect() as conn:
        tables = {r[0] for r in conn.execute(text("SELECT name FROM sqlite_master WHERE type='table'")).fetchall()}

        # 1. teams → projects 테이블 rename
        if "teams" in tables and "projects" not in tables:
            conn.execute(text("ALTER TABLE teams RENAME TO projects"))
            conn.commit()
            tables.add("projects")
            tables.discard("teams")
            print("[migration] teams → projects 테이블 rename 완료")

        # 2. tasks.team_id → tasks.project_id 컬럼 rename
        if "tasks" in tables:
            task_cols = {r[1] for r in conn.execute(text("PRAGMA table_info(tasks)")).fetchall()}
            if "team_id" in task_cols and "project_id" not in task_cols:
                conn.execute(text("ALTER TABLE tasks RENAME COLUMN team_id TO project_id"))
                conn.commit()
                print("[migration] tasks.team_id → project_id rename 완료")

        # 3. agent_projects 중간 테이블 생성 (없을 경우)
        if "agent_projects" not in tables:
            conn.execute(text("""
                CREATE TABLE agent_projects (
                    agent_id  INTEGER NOT NULL,
                    project_id INTEGER NOT NULL,
                    PRIMARY KEY (agent_id, project_id),
                    FOREIGN KEY (agent_id)   REFERENCES agents(id)   ON DELETE CASCADE,
                    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
                )
            """))
            conn.commit()
            print("[migration] agent_projects 테이블 생성 완료")

            # 기존 agents.team_id 데이터를 agent_projects 로 이전
            if "agents" in tables:
                agent_cols = {r[1] for r in conn.execute(text("PRAGMA table_info(agents)")).fetchall()}
                if "team_id" in agent_cols:
                    conn.execute(text("""
                        INSERT OR IGNORE INTO agent_projects (agent_id, project_id)
                        SELECT id, team_id FROM agents WHERE team_id IS NOT NULL
                    """))
                    conn.commit()
                    print("[migration] agents.team_id → agent_projects 데이터 이전 완료")


run_migrations()
models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="PM Dashboard API",
    description="에이전트 프로젝트 관리 + 칸반 태스크 보드",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(projects_router)
app.include_router(agents_router)
app.include_router(tasks_router)
app.include_router(execute_router)
app.include_router(files_router)


@app.get("/")
def root():
    return {"status": "ok", "service": "pm-dashboard"}


@app.get("/health")
def health():
    return {"status": "healthy"}
