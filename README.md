# PM Dashboard

에이전트 팀 관리 + 칸반 태스크 보드

AI 에이전트(Claude / GPT / Gemini)를 팀원으로 고용하고, 태스크를 할당해 실제 AI API를 호출하는 PM 도구입니다.  
모든 대화 로그는 [claude-logs](https://github.com/bsc2806/claude-logs)로 연동됩니다.

---

## 주요 기능

- **팀 관리** — 팀 생성/수정/삭제, 색상 지정
- **에이전트 고용** — 이름, 역할, AI 모델, 스킬, 시스템 지침 설정
- **칸반 보드** — 백로그 → 진행중 → 검토중 → 승인대기 → 완료
- **AI 대화** — 태스크 내에서 에이전트와 직접 대화 (Claude / GPT / Gemini)
- **최종 승인** — 사용자(PM)가 승인대기 태스크를 직접 승인
- **로그 연동** — 모든 에이전트 대화를 claude-logs로 자동 로깅

---

## 스택

| 구분 | 기술 |
|------|------|
| Backend | FastAPI + SQLite |
| Frontend | Next.js 16 + Tailwind CSS |
| AI | Anthropic / OpenAI / Google Gemini SDK |

---

## 시작하기

### 백엔드

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install fastapi uvicorn sqlalchemy python-dotenv anthropic openai google-generativeai httpx

# .env 설정
cp .env.example .env
# ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY 입력

uvicorn main:app --reload --port 8001
```

### 프론트엔드

```bash
cd frontend
npm install
npm run dev -- --port 3001
```

http://localhost:3001 접속

---

## 환경변수 (.env)

```
DATABASE_URL=sqlite:///./pm.db
ANTHROPIC_API_KEY=
OPENAI_API_KEY=
GEMINI_API_KEY=
CLAUDE_LOGS_URL=http://localhost:8000/api/logs
```

---

## 지원 AI 모델

| 모델 | 제공사 |
|------|--------|
| claude-sonnet-4-5 | Anthropic |
| claude-opus-4-5 | Anthropic |
| gpt-4o | OpenAI |
| gpt-4o-mini | OpenAI |
| gemini-2.0-flash | Google |
| gemini-1.5-pro | Google |

---

## 프로젝트 구조

```
pm-dashboard/
├── backend/
│   ├── main.py
│   ├── models.py          # Team / Agent / Task / TaskConversation
│   ├── database.py
│   └── routes/
│       ├── teams.py
│       ├── agents.py
│       ├── tasks.py
│       └── execute.py     # AI API 호출
└── frontend/
    └── app/
        ├── page.tsx       # 칸반 보드 메인
        └── lib/api.ts     # 타입 정의 & 상수
```
