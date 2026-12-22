"""
에이전트 AI 실행 엔드포인트
- 태스크에 할당된 에이전트의 AI 모델 호출
- 대화 내용 저장 + claude-logs 로깅
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
import json
import os
import httpx

import models
from database import get_db

router = APIRouter(prefix="/api/execute", tags=["execute"])

CLAUDE_LOGS_URL = os.getenv("CLAUDE_LOGS_URL", "http://localhost:8000/api/logs")


def log_to_claude_logs(project: str, title: str, content: str, role: str, model: str):
    """claude-logs 서비스에 비동기 로깅 (실패해도 무시)"""
    try:
        with httpx.Client(timeout=2) as client:
            client.post(CLAUDE_LOGS_URL, json={
                "category": "CONVERSATION",
                "project": f"pm-dashboard:{project}",
                "title": title[:500],
                "content": content[:5000],
                "extra": json.dumps({"role": role, "ai_model": model}),
            })
    except Exception:
        pass


class ExecuteRequest(BaseModel):
    message: str  # 사용자 추가 지시 (빈 문자열 가능)


class ExecuteResponse(BaseModel):
    conversation_id: int
    content: str
    ai_model: str
    task_status: str


def call_claude(system_prompt: str, messages: list[dict], model: str) -> str:
    import anthropic
    client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
    response = client.messages.create(
        model=model,
        max_tokens=4096,
        system=system_prompt,
        messages=messages,
    )
    return response.content[0].text


def call_openai(system_prompt: str, messages: list[dict], model: str) -> str:
    from openai import OpenAI
    client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
    openai_messages = [{"role": "system", "content": system_prompt}] + messages
    response = client.chat.completions.create(
        model=model,
        messages=openai_messages,
        max_tokens=4096,
    )
    return response.choices[0].message.content


def call_gemini(system_prompt: str, messages: list[dict], model: str) -> str:
    import google.generativeai as genai
    genai.configure(api_key=os.getenv("GEMINI_API_KEY"))
    gmodel = genai.GenerativeModel(
        model_name=model,
        system_instruction=system_prompt,
    )
    # Gemini는 user/model 역할
    history = []
    for m in messages[:-1]:
        history.append({
            "role": "user" if m["role"] == "user" else "model",
            "parts": [m["content"]],
        })
    chat = gmodel.start_chat(history=history)
    response = chat.send_message(messages[-1]["content"])
    return response.text


def call_ai(ai_model: str, system_prompt: str, messages: list[dict]) -> str:
    model_lower = ai_model.lower()
    if "claude" in model_lower:
        return call_claude(system_prompt, messages, ai_model)
    elif "gpt" in model_lower or "o1" in model_lower or "o3" in model_lower:
        return call_openai(system_prompt, messages, ai_model)
    elif "gemini" in model_lower:
        return call_gemini(system_prompt, messages, ai_model)
    else:
        raise ValueError(f"지원하지 않는 모델: {ai_model}")


@router.post("/{task_id}", response_model=ExecuteResponse)
def execute_task(task_id: int, payload: ExecuteRequest, db: Session = Depends(get_db)):
    # 태스크 & 에이전트 로드
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if not task.agent_id:
        raise HTTPException(status_code=400, detail="태스크에 에이전트가 할당되지 않았습니다")

    agent = task.agent
    import json as _json
    skills = _json.loads(agent.skills or "[]")

    # 시스템 프롬프트 구성
    system_prompt = f"""당신은 {agent.name}입니다.
역할: {agent.role}
스킬: {', '.join(skills) if skills else '없음'}

{agent.instructions}

---
태스크 정보:
제목: {task.title}
설명: {task.description}

응답은 명확하고 실행 가능한 형태로 작성하세요."""

    # 기존 대화 이력 구성
    history = [
        {"role": conv.role, "content": conv.content}
        for conv in task.conversations
    ]

    # 사용자 메시지 추가
    user_message = payload.message if payload.message.strip() else "태스크를 시작해주세요."
    history.append({"role": "user", "content": user_message})

    # 사용자 메시지 저장
    user_conv = models.TaskConversation(
        task_id=task_id,
        role="user",
        content=user_message,
    )
    db.add(user_conv)

    # AI 호출
    try:
        ai_response = call_ai(agent.ai_model, system_prompt, history)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI 호출 실패: {str(e)}")

    # AI 응답 저장
    ai_conv = models.TaskConversation(
        task_id=task_id,
        role="assistant",
        content=ai_response,
        ai_model=agent.ai_model,
    )
    db.add(ai_conv)

    # 태스크 상태 업데이트 (백로그 → 진행중)
    if task.status == "backlog":
        task.status = "in_progress"

    db.commit()
    db.refresh(ai_conv)
    db.refresh(task)

    # claude-logs 로깅
    log_to_claude_logs(
        project=f"task-{task_id}",
        title=f"[{agent.name}] {task.title[:80]}",
        content=f"[사용자]\n{user_message}\n\n[{agent.name}]\n{ai_response}",
        role="assistant",
        model=agent.ai_model,
    )

    return ExecuteResponse(
        conversation_id=ai_conv.id,
        content=ai_response,
        ai_model=agent.ai_model,
        task_status=task.status,
    )
