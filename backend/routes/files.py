"""
에이전트 파일 첨부 관리
- 업로드: POST /api/agents/{id}/files
- 목록: GET /api/agents/{id}/files
- 삭제: DELETE /api/agents/{id}/files/{filename}
- 다운로드: GET /api/agents/{id}/files/{filename}/download
"""
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
import os, shutil, json
import models
from database import get_db

router = APIRouter()

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "..", "uploads", "agents")


def agent_dir(agent_id: int) -> str:
    path = os.path.join(UPLOAD_DIR, str(agent_id))
    os.makedirs(path, exist_ok=True)
    return path


@router.get("/api/agents/{agent_id}/files")
def list_files(agent_id: int, db: Session = Depends(get_db)):
    db.query(models.Agent).filter(models.Agent.id == agent_id).first() or (_ for _ in ()).throw(HTTPException(404, "Agent not found"))
    path = agent_dir(agent_id)
    files = []
    for f in sorted(os.listdir(path)):
        fp = os.path.join(path, f)
        files.append({
            "filename": f,
            "size": os.path.getsize(fp),
            "size_display": _fmt(os.path.getsize(fp)),
        })
    return files


@router.post("/api/agents/{agent_id}/files")
async def upload_file(agent_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    agent = db.query(models.Agent).filter(models.Agent.id == agent_id).first()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")

    path = os.path.join(agent_dir(agent_id), file.filename)
    with open(path, "wb") as f:
        shutil.copyfileobj(file.file, f)

    return {"filename": file.filename, "size": os.path.getsize(path), "size_display": _fmt(os.path.getsize(path))}


@router.delete("/api/agents/{agent_id}/files/{filename}", status_code=204)
def delete_file(agent_id: int, filename: str, db: Session = Depends(get_db)):
    path = os.path.join(agent_dir(agent_id), filename)
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="File not found")
    os.remove(path)


@router.get("/api/agents/{agent_id}/files/{filename}/download")
def download_file(agent_id: int, filename: str):
    path = os.path.join(agent_dir(agent_id), filename)
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(path, filename=filename)


def _fmt(b: int) -> str:
    if b < 1024: return f"{b} B"
    if b < 1024 * 1024: return f"{b/1024:.1f} KB"
    return f"{b/(1024*1024):.2f} MB"
