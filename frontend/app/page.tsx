"use client";

import { useEffect, useState, useCallback } from "react";
import {
  API, Team, Agent, Task, Conversation,
  COLUMNS, PRIORITY_CONFIG, AI_MODELS,
  TaskStatus, Priority,
} from "./lib/api";

// ── 유틸 ─────────────────────────────────────────────────────────────
function parseUTC(iso: string) {
  if (!iso.endsWith("Z") && !iso.includes("+")) return new Date(iso + "Z");
  return new Date(iso);
}
function formatTime(iso: string) {
  return parseUTC(iso).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

// ── 모달 베이스 ───────────────────────────────────────────────────────
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-lg shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
          <h2 className="text-base font-semibold text-white">{title}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-200 text-xl leading-none">×</button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// ── 팀 폼 모달 ────────────────────────────────────────────────────────
function TeamModal({ team, onClose, onSaved }: { team?: Team; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(team?.name ?? "");
  const [desc, setDesc] = useState(team?.description ?? "");
  const [color, setColor] = useState(team?.color ?? "#6366f1");

  const COLORS = ["#6366f1","#3b82f6","#10b981","#f59e0b","#ef4444","#8b5cf6","#ec4899","#14b8a6"];

  const save = async () => {
    if (!name.trim()) return;
    const method = team ? "PATCH" : "POST";
    const url = team ? `${API}/api/teams/${team.id}` : `${API}/api/teams`;
    await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, description: desc, color }) });
    onSaved();
    onClose();
  };

  return (
    <Modal title={team ? "팀 수정" : "새 팀 만들기"} onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="text-xs text-gray-400 mb-1 block">팀 이름</label>
          <input value={name} onChange={e => setName(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500" />
        </div>
        <div>
          <label className="text-xs text-gray-400 mb-1 block">설명</label>
          <textarea value={desc} onChange={e => setDesc(e.target.value)} rows={2}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 resize-none" />
        </div>
        <div>
          <label className="text-xs text-gray-400 mb-2 block">색상</label>
          <div className="flex gap-2 flex-wrap">
            {COLORS.map(c => (
              <button key={c} onClick={() => setColor(c)}
                className={`w-7 h-7 rounded-full border-2 transition ${color === c ? "border-white scale-110" : "border-transparent"}`}
                style={{ background: c }} />
            ))}
          </div>
        </div>
        <button onClick={save}
          className="w-full bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg py-2 text-sm font-medium transition">
          {team ? "저장" : "생성"}
        </button>
      </div>
    </Modal>
  );
}

// ── 에이전트 폼 모달 ──────────────────────────────────────────────────
function AgentModal({ agent, teams, onClose, onSaved }: { agent?: Agent; teams: Team[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(agent?.name ?? "");
  const [avatar, setAvatar] = useState(agent?.avatar ?? "🤖");
  const [teamId, setTeamId] = useState<string>(agent?.team_id?.toString() ?? "");
  const [role, setRole] = useState(agent?.role ?? "");
  const [aiModel, setAiModel] = useState(agent?.ai_model ?? "claude-sonnet-4-5");
  const [skillInput, setSkillInput] = useState("");
  const [skills, setSkills] = useState<string[]>(agent?.skills ?? []);
  const [instructions, setInstructions] = useState(agent?.instructions ?? "");

  const AVATARS = ["🤖","👨‍💻","👩‍💻","🎨","🔍","📊","📝","⚡","🛠️","🧠","🎯","🚀"];

  const addSkill = () => {
    const s = skillInput.trim();
    if (s && !skills.includes(s)) setSkills([...skills, s]);
    setSkillInput("");
  };

  const save = async () => {
    if (!name.trim() || !role.trim()) return;
    const method = agent ? "PATCH" : "POST";
    const url = agent ? `${API}/api/agents/${agent.id}` : `${API}/api/agents`;
    await fetch(url, {
      method, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, avatar, team_id: teamId ? parseInt(teamId) : null, role, ai_model: aiModel, skills, instructions }),
    });
    onSaved();
    onClose();
  };

  return (
    <Modal title={agent ? "에이전트 수정" : "새 에이전트 고용"} onClose={onClose}>
      <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
        <div>
          <label className="text-xs text-gray-400 mb-2 block">아바타</label>
          <div className="flex gap-2 flex-wrap">
            {AVATARS.map(a => (
              <button key={a} onClick={() => setAvatar(a)}
                className={`text-xl w-9 h-9 rounded-lg border transition ${avatar === a ? "border-indigo-500 bg-indigo-900/40" : "border-gray-700 hover:border-gray-500"}`}>
                {a}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-gray-400 mb-1 block">이름</label>
            <input value={name} onChange={e => setName(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500" />
          </div>
          <div>
            <label className="text-xs text-gray-400 mb-1 block">역할</label>
            <input value={role} onChange={e => setRole(e.target.value)} placeholder="예: 백엔드 개발자"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-gray-400 mb-1 block">소속 팀</label>
            <select value={teamId} onChange={e => setTeamId(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500">
              <option value="">팀 없음</option>
              {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-400 mb-1 block">AI 모델</label>
            <select value={aiModel} onChange={e => setAiModel(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500">
              {AI_MODELS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="text-xs text-gray-400 mb-1 block">스킬</label>
          <div className="flex gap-2 mb-2">
            <input value={skillInput} onChange={e => setSkillInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && addSkill()}
              placeholder="스킬 입력 후 Enter"
              className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500" />
            <button onClick={addSkill} className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm transition">추가</button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {skills.map(s => (
              <span key={s} className="flex items-center gap-1 bg-indigo-900/50 text-indigo-300 border border-indigo-700/50 text-xs px-2 py-0.5 rounded-full">
                {s}
                <button onClick={() => setSkills(skills.filter(x => x !== s))} className="hover:text-red-400 leading-none">×</button>
              </span>
            ))}
          </div>
        </div>
        <div>
          <label className="text-xs text-gray-400 mb-1 block">시스템 지침 / 성격</label>
          <textarea value={instructions} onChange={e => setInstructions(e.target.value)} rows={4}
            placeholder="이 에이전트의 행동 방식, 말투, 전문성 등을 자유롭게 작성하세요."
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 resize-none" />
        </div>
        <button onClick={save}
          className="w-full bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg py-2 text-sm font-medium transition">
          {agent ? "저장" : "고용"}
        </button>
      </div>
    </Modal>
  );
}

// ── 태스크 폼 모달 ────────────────────────────────────────────────────
function TaskModal({ task, teams, agents, defaultStatus, onClose, onSaved }: {
  task?: Task; teams: Team[]; agents: Agent[]; defaultStatus?: TaskStatus; onClose: () => void; onSaved: () => void;
}) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [desc, setDesc] = useState(task?.description ?? "");
  const [teamId, setTeamId] = useState<string>(task?.team_id?.toString() ?? "");
  const [agentId, setAgentId] = useState<string>(task?.agent_id?.toString() ?? "");
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "medium");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? defaultStatus ?? "backlog");

  const filteredAgents = teamId ? agents.filter(a => a.team_id === parseInt(teamId)) : agents;

  const save = async () => {
    if (!title.trim()) return;
    const method = task ? "PATCH" : "POST";
    const url = task ? `${API}/api/tasks/${task.id}` : `${API}/api/tasks`;
    await fetch(url, {
      method, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title, description: desc,
        team_id: teamId ? parseInt(teamId) : null,
        agent_id: agentId ? parseInt(agentId) : null,
        priority, status,
      }),
    });
    onSaved();
    onClose();
  };

  return (
    <Modal title={task ? "태스크 수정" : "새 태스크"} onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="text-xs text-gray-400 mb-1 block">제목</label>
          <input value={title} onChange={e => setTitle(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500" />
        </div>
        <div>
          <label className="text-xs text-gray-400 mb-1 block">설명</label>
          <textarea value={desc} onChange={e => setDesc(e.target.value)} rows={3}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 resize-none" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-gray-400 mb-1 block">팀</label>
            <select value={teamId} onChange={e => { setTeamId(e.target.value); setAgentId(""); }}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500">
              <option value="">팀 없음</option>
              {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-400 mb-1 block">담당 에이전트</label>
            <select value={agentId} onChange={e => setAgentId(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500">
              <option value="">미배정</option>
              {filteredAgents.map(a => <option key={a.id} value={a.id}>{a.avatar} {a.name}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-gray-400 mb-1 block">우선순위</label>
            <select value={priority} onChange={e => setPriority(e.target.value as Priority)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500">
              <option value="low">낮음</option>
              <option value="medium">보통</option>
              <option value="high">높음</option>
              <option value="urgent">긴급</option>
            </select>
          </div>
          {task && (
            <div>
              <label className="text-xs text-gray-400 mb-1 block">상태</label>
              <select value={status} onChange={e => setStatus(e.target.value as TaskStatus)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500">
                <option value="backlog">백로그</option>
                <option value="in_progress">진행중</option>
                <option value="review">검토중</option>
                <option value="pending_approval">승인대기</option>
                <option value="done">완료</option>
              </select>
            </div>
          )}
        </div>
        <button onClick={save}
          className="w-full bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg py-2 text-sm font-medium transition">
          {task ? "저장" : "생성"}
        </button>
      </div>
    </Modal>
  );
}

// ── 태스크 상세 (대화 포함) ───────────────────────────────────────────
function TaskDetailModal({ task, onClose, onUpdated }: { task: Task; onClose: () => void; onUpdated: () => void }) {
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchConvs = useCallback(async () => {
    const res = await fetch(`${API}/api/tasks/${task.id}/conversations`);
    if (res.ok) setConvs(await res.json());
  }, [task.id]);

  useEffect(() => { fetchConvs(); }, [fetchConvs]);

  const execute = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/execute/${task.id}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.detail ?? "실행 실패");
        return;
      }
      setMessage("");
      await fetchConvs();
      onUpdated();
    } finally {
      setLoading(false);
    }
  };

  const approve = async () => {
    if (!confirm("최종 승인하고 완료 처리할까요?")) return;
    await fetch(`${API}/api/tasks/${task.id}/approve`, { method: "POST" });
    onUpdated();
    onClose();
  };

  const moveStatus = async (status: TaskStatus) => {
    await fetch(`${API}/api/tasks/${task.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    onUpdated();
  };

  const priConf = PRIORITY_CONFIG[task.priority];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[90vh]">
        {/* 헤더 */}
        <div className="flex items-start gap-3 px-6 py-4 border-b border-gray-800">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${priConf.color}`}>{priConf.label}</span>
              {task.team_name && (
                <span className="text-xs px-2 py-0.5 rounded-full font-medium text-white"
                  style={{ background: task.team_color ?? "#6366f1" }}>
                  {task.team_name}
                </span>
              )}
              {task.agent_name && (
                <span className="text-xs text-gray-400">{task.agent_avatar} {task.agent_name}</span>
              )}
            </div>
            <div className="text-base font-semibold text-white">{task.title}</div>
            {task.description && <div className="text-sm text-gray-400 mt-1">{task.description}</div>}
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-200 text-xl flex-shrink-0">×</button>
        </div>

        {/* 상태 이동 */}
        <div className="flex gap-2 px-6 py-3 border-b border-gray-800 overflow-x-auto">
          {COLUMNS.map(col => (
            <button key={col.key} onClick={() => moveStatus(col.key)}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium transition flex-shrink-0
                ${task.status === col.key
                  ? "bg-indigo-600 text-white"
                  : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>
              {col.label}
            </button>
          ))}
          {task.status === "pending_approval" && (
            <button onClick={approve}
              className="ml-auto text-xs px-3 py-1.5 rounded-lg font-medium bg-green-700 hover:bg-green-600 text-white transition flex-shrink-0">
              ✅ 최종 승인
            </button>
          )}
        </div>

        {/* 대화 */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {convs.length === 0 && (
            <div className="text-center py-8 text-gray-600 text-sm">에이전트에게 작업을 지시해보세요</div>
          )}
          {convs.map(conv => (
            <div key={conv.id} className={`flex gap-3 ${conv.role === "user" ? "flex-row-reverse" : ""}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0
                ${conv.role === "user" ? "bg-indigo-600" : "bg-gray-700"}`}>
                {conv.role === "user" ? "나" : task.agent_avatar ?? "🤖"}
              </div>
              <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm
                ${conv.role === "user"
                  ? "bg-indigo-900/60 border border-indigo-700/40 rounded-tr-sm"
                  : "bg-gray-800 border border-gray-700 rounded-tl-sm"}`}>
                <div className="text-xs mb-1 text-gray-500">
                  {conv.role === "user" ? "나" : `${task.agent_name ?? "에이전트"}${conv.ai_model ? ` · ${conv.ai_model}` : ""}`}
                  {" · "}{formatTime(conv.created_at)}
                </div>
                <div className="text-gray-100 leading-relaxed whitespace-pre-wrap break-words">{conv.content}</div>
              </div>
            </div>
          ))}
        </div>

        {/* 입력 */}
        <div className="flex-shrink-0 px-6 py-4 border-t border-gray-800">
          {task.agent_id ? (
            <div className="flex gap-3">
              <textarea value={message} onChange={e => setMessage(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) execute(); }}
                placeholder={`${task.agent_name ?? "에이전트"}에게 지시사항 입력... (⌘+Enter 전송)`}
                rows={2}
                className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 resize-none" />
              <button onClick={execute} disabled={loading}
                className="flex-shrink-0 px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl text-sm font-medium transition">
                {loading ? "..." : "전송"}
              </button>
            </div>
          ) : (
            <div className="text-center text-xs text-gray-600">에이전트를 배정해야 대화할 수 있습니다</div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── 태스크 카드 ───────────────────────────────────────────────────────
function TaskCard({ task, onClick, onEdit, onDelete }: {
  task: Task; onClick: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const priConf = PRIORITY_CONFIG[task.priority];
  return (
    <div onClick={onClick}
      className="group bg-gray-900 border border-gray-700/60 rounded-xl p-3.5 cursor-pointer hover:border-gray-500 transition-colors">
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${priConf.color}`}>
          {priConf.label}
        </span>
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
          <button onClick={onEdit} className="text-xs text-gray-500 hover:text-gray-200 px-1.5 py-0.5 rounded hover:bg-gray-700 transition">수정</button>
          <button onClick={onDelete} className="text-xs text-gray-500 hover:text-red-400 px-1.5 py-0.5 rounded hover:bg-gray-800 transition">삭제</button>
        </div>
      </div>
      <div className="text-sm font-medium text-gray-100 leading-snug mb-2">{task.title}</div>
      {task.description && <div className="text-xs text-gray-500 truncate mb-2">{task.description}</div>}
      <div className="flex items-center gap-2 flex-wrap">
        {task.team_name && (
          <span className="text-xs px-1.5 py-0.5 rounded font-medium text-white"
            style={{ background: (task.team_color ?? "#6366f1") + "55", border: `1px solid ${task.team_color ?? "#6366f1"}66` }}>
            {task.team_name}
          </span>
        )}
        {task.agent_name && (
          <span className="text-xs text-gray-500">{task.agent_avatar} {task.agent_name}</span>
        )}
        {task.conversation_count > 0 && (
          <span className="ml-auto text-xs text-gray-600">💬 {task.conversation_count}</span>
        )}
      </div>
    </div>
  );
}

// ── 칸반 컬럼 ─────────────────────────────────────────────────────────
function KanbanColumn({ status, label, color, tasks, onAddTask, onTaskClick, onTaskEdit, onTaskDelete }: {
  status: TaskStatus; label: string; color: string; tasks: Task[];
  onAddTask: () => void; onTaskClick: (t: Task) => void; onTaskEdit: (t: Task) => void; onTaskDelete: (id: number) => void;
}) {
  return (
    <div className="flex flex-col min-w-72 w-72 flex-shrink-0">
      <div className={`flex items-center justify-between mb-3 pb-2 border-b-2 ${color}`}>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-gray-200">{label}</span>
          <span className="text-xs bg-gray-800 text-gray-400 px-1.5 py-0.5 rounded-full">{tasks.length}</span>
        </div>
        <button onClick={onAddTask} className="text-gray-500 hover:text-gray-200 text-lg leading-none transition">+</button>
      </div>
      <div className="space-y-2.5">
        {tasks.map(t => (
          <TaskCard key={t.id} task={t}
            onClick={() => onTaskClick(t)}
            onEdit={() => onTaskEdit(t)}
            onDelete={() => onTaskDelete(t.id)} />
        ))}
      </div>
    </div>
  );
}

// ── 사이드바 ──────────────────────────────────────────────────────────
function Sidebar({ teams, agents, onNewTeam, onEditTeam, onNewAgent, onEditAgent, onRefresh }: {
  teams: Team[]; agents: Agent[];
  onNewTeam: () => void; onEditTeam: (t: Team) => void;
  onNewAgent: () => void; onEditAgent: (a: Agent) => void;
  onRefresh: () => void;
}) {
  const [openTeams, setOpenTeams] = useState<Set<number>>(new Set());

  const toggle = (id: number) => setOpenTeams(prev => {
    const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s;
  });

  const deleteTeam = async (id: number) => {
    if (!confirm("팀을 삭제할까요?")) return;
    await fetch(`${API}/api/teams/${id}`, { method: "DELETE" });
    onRefresh();
  };

  const deleteAgent = async (id: number) => {
    if (!confirm("에이전트를 해고할까요?")) return;
    await fetch(`${API}/api/agents/${id}`, { method: "DELETE" });
    onRefresh();
  };

  const unassigned = agents.filter(a => !a.team_id);

  return (
    <aside className="w-60 flex-shrink-0 flex flex-col border-r border-gray-800 bg-gray-900/50">
      <div className="px-4 py-4 border-b border-gray-800">
        <div className="text-base font-bold text-white">PM Dashboard</div>
        <div className="text-xs text-gray-600 mt-0.5">에이전트 팀 관리</div>
      </div>

      <div className="flex-1 overflow-y-auto py-3">
        <div className="flex items-center justify-between px-4 mb-2">
          <span className="text-xs text-gray-600 font-semibold uppercase tracking-widest">팀</span>
          <button onClick={onNewTeam} className="text-gray-500 hover:text-gray-200 text-base leading-none">+</button>
        </div>

        {teams.map(team => (
          <div key={team.id}>
            <div className="group flex items-center gap-2 px-4 py-2 hover:bg-gray-800/50 transition cursor-pointer"
              onClick={() => toggle(team.id)}>
              <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: team.color }} />
              <span className="text-sm text-gray-300 flex-1 truncate">{team.name}</span>
              <span className="text-xs text-gray-600">{team.agent_count}</span>
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition" onClick={e => e.stopPropagation()}>
                <button onClick={() => onEditTeam(team)} className="text-gray-600 hover:text-gray-300 text-xs px-1">✏</button>
                <button onClick={() => deleteTeam(team.id)} className="text-gray-600 hover:text-red-400 text-xs px-1">✕</button>
              </div>
              <span className="text-gray-600 text-xs">{openTeams.has(team.id) ? "▲" : "▼"}</span>
            </div>
            {openTeams.has(team.id) && (
              <div className="ml-6 mb-1">
                {agents.filter(a => a.team_id === team.id).map(agent => (
                  <div key={agent.id} className="group flex items-center gap-2 px-3 py-1.5 rounded-lg mx-2 hover:bg-gray-800 transition">
                    <span className="text-sm">{agent.avatar}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-gray-300 truncate">{agent.name}</div>
                      <div className="text-xs text-gray-600 truncate">{agent.role}</div>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition">
                      <button onClick={() => onEditAgent(agent)} className="text-gray-600 hover:text-gray-300 text-xs">✏</button>
                      <button onClick={() => deleteAgent(agent.id)} className="text-gray-600 hover:text-red-400 text-xs">✕</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}

        <div className="flex items-center justify-between px-4 mt-4 mb-2">
          <span className="text-xs text-gray-600 font-semibold uppercase tracking-widest">에이전트</span>
          <button onClick={onNewAgent} className="text-gray-500 hover:text-gray-200 text-base leading-none">+</button>
        </div>

        {unassigned.map(agent => (
          <div key={agent.id} className="group flex items-center gap-2 px-3 py-1.5 mx-2 rounded-lg hover:bg-gray-800 transition">
            <span className="text-sm">{agent.avatar}</span>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-gray-300 truncate">{agent.name}</div>
              <div className="text-xs text-gray-600 truncate">{agent.role}</div>
            </div>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition">
              <button onClick={() => onEditAgent(agent)} className="text-gray-600 hover:text-gray-300 text-xs">✏</button>
              <button onClick={() => deleteAgent(agent.id)} className="text-gray-600 hover:text-red-400 text-xs">✕</button>
            </div>
          </div>
        ))}

        {teams.length === 0 && agents.length === 0 && (
          <div className="text-center py-8 text-xs text-gray-700 px-4">
            + 버튼으로 팀과 에이전트를 추가해보세요
          </div>
        )}
      </div>
    </aside>
  );
}

// ── 메인 ─────────────────────────────────────────────────────────────
export default function HomePage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);

  const [teamModal, setTeamModal] = useState<{ open: boolean; team?: Team }>({ open: false });
  const [agentModal, setAgentModal] = useState<{ open: boolean; agent?: Agent }>({ open: false });
  const [taskModal, setTaskModal] = useState<{ open: boolean; task?: Task; defaultStatus?: TaskStatus }>({ open: false });
  const [detailTask, setDetailTask] = useState<Task | null>(null);

  const fetchAll = useCallback(async () => {
    const [t, a, tk] = await Promise.all([
      fetch(`${API}/api/teams`).then(r => r.json()).catch(() => []),
      fetch(`${API}/api/agents`).then(r => r.json()).catch(() => []),
      fetch(`${API}/api/tasks`).then(r => r.json()).catch(() => []),
    ]);
    setTeams(t);
    setAgents(a);
    setTasks(tk);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const deleteTask = async (id: number) => {
    if (!confirm("태스크를 삭제할까요?")) return;
    await fetch(`${API}/api/tasks/${id}`, { method: "DELETE" });
    fetchAll();
  };

  const refreshDetail = async () => {
    if (!detailTask) return;
    const res = await fetch(`${API}/api/tasks/${detailTask.id}`);
    if (res.ok) setDetailTask(await res.json());
    fetchAll();
  };

  return (
    <div className="h-screen flex overflow-hidden bg-gray-950 text-gray-100">
      <Sidebar
        teams={teams} agents={agents}
        onNewTeam={() => setTeamModal({ open: true })}
        onEditTeam={t => setTeamModal({ open: true, team: t })}
        onNewAgent={() => setAgentModal({ open: true })}
        onEditAgent={a => setAgentModal({ open: true, agent: a })}
        onRefresh={fetchAll}
      />

      <main className="flex-1 overflow-hidden flex flex-col">
        <div className="flex-shrink-0 px-6 py-4 border-b border-gray-800 flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold text-white">칸반 보드</h1>
            <p className="text-xs text-gray-600 mt-0.5">태스크 {tasks.length}개</p>
          </div>
          <button onClick={() => setTaskModal({ open: true })}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition">
            + 새 태스크
          </button>
        </div>

        <div className="flex-1 overflow-x-auto p-6">
          <div className="flex gap-5 min-h-full">
            {COLUMNS.map(col => (
              <KanbanColumn
                key={col.key}
                status={col.key} label={col.label} color={col.color}
                tasks={tasks.filter(t => t.status === col.key)}
                onAddTask={() => setTaskModal({ open: true, defaultStatus: col.key })}
                onTaskClick={t => setDetailTask(t)}
                onTaskEdit={t => setTaskModal({ open: true, task: t })}
                onTaskDelete={deleteTask}
              />
            ))}
          </div>
        </div>
      </main>

      {teamModal.open && (
        <TeamModal team={teamModal.team} onClose={() => setTeamModal({ open: false })} onSaved={fetchAll} />
      )}
      {agentModal.open && (
        <AgentModal agent={agentModal.agent} teams={teams} onClose={() => setAgentModal({ open: false })} onSaved={fetchAll} />
      )}
      {taskModal.open && (
        <TaskModal task={taskModal.task} teams={teams} agents={agents} defaultStatus={taskModal.defaultStatus}
          onClose={() => setTaskModal({ open: false })} onSaved={fetchAll} />
      )}
      {detailTask && (
        <TaskDetailModal task={detailTask} onClose={() => setDetailTask(null)} onUpdated={refreshDetail} />
      )}
    </div>
  );
}
