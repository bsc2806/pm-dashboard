import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import models
from database import engine
from routes.teams import router as teams_router
from routes.agents import router as agents_router
from routes.tasks import router as tasks_router
from routes.execute import router as execute_router
from routes.files import router as files_router

load_dotenv()

models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="PM Dashboard API",
    description="에이전트 팀 관리 + 칸반 태스크 보드",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(teams_router)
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
