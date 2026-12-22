"use client";

import { useEffect, useState, useCallback } from "react";
import {
  API, Project, Agent, Task, Conversation, AgentFile, ViewType,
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
function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className={`bg-gray-900 border border-gray-700 rounded-2xl w-full shadow-2xl ${wide ? "max-w-2xl" : "max-w-lg"}`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
          <h2 className="text-base font-semibold text-white">{title}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-200 text-xl leading-none">×</button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// ── 프로젝트 폼 모달 ──────────────────────────────────────────────────
function ProjectModal({ project, onClose, onSaved }: { project?: Project; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(project?.name ?? "");
  const [desc, setDesc] = useState(project?.description ?? "");
  const [color, setColor] = useState(project?.color ?? "#6366f1");
  const COLORS = ["#6366f1","#3b82f6","#10b981","#f59e0b","#ef4444","#8b5cf6","#ec4899","#14b8a6"];

  const save = async () => {
    if (!name.trim()) return;
    const method = project ? "PATCH" : "POST";
    const url = project ? `${API}/api/projects/${project.id}` : `${API}/api/projects`;
    await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, description: desc, color }) });
    onSaved(); onClose();
  };

  return (
    <Modal title={project ? "프로젝트 수정" : "새 프로젝트 만들기"} onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="text-xs text-gray-400 mb-1 block">프로젝트 이름</label>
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
        <button onClick={save} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg py-2 text-sm font-medium transition">
          {project ? "저장" : "생성"}
        </button>
      </div>
    </Modal>
  );
}

// ── 에이전트 폼 모달 ──────────────────────────────────────────────────
function AgentModal({ agent, projects, onClose, onSaved }: { agent?: Agent; projects: Project[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(agent?.name ?? "");
  const [avatar, setAvatar] = useState(agent?.avatar ?? "🤖");
  const [projectIds, setProjectIds] = useState<number[]>(agent?.projects.map(p => p.id) ?? []);
  const [role, setRole] = useState(agent?.role ?? "");
  const [aiModel, setAiModel] = useState(agent?.ai_model ?? "claude-sonnet-4-5");
  const [skillInput, setSkillInput] = useState("");
  const [skills, setSkills] = useState<string[]>(agent?.skills ?? []);
  const [instructions, setInstructions] = useState(agent?.instructions ?? "");
  const [savedId, setSavedId] = useState<number | null>(agent?.id ?? null);
  const [files, setFiles] = useState<AgentFile[]>([]);
  const [uploading, setUploading] = useState(false);

  const AVATARS = ["🤖","👨‍💻","👩‍💻","🎨","🔍","📊","📝","⚡","🛠️","🧠","🎯","🚀"];

  const fetchFiles = useCallback(async (id: number) => {
    const res = await fetch(`${API}/api/agents/${id}/files`);
    if (res.ok) setFiles(await res.json());
  }, []);

  useEffect(() => { if (savedId) fetchFiles(savedId); }, [savedId, fetchFiles]);

  const addSkill = () => {
    const s = skillInput.trim();
    if (s && !skills.includes(s)) setSkills([...skills, s]);
    setSkillInput("");
  };

  const toggleProject = (id: number) => {
    setProjectIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const save = async () => {
    if (!name.trim() || !role.trim()) return;
    const method = agent ? "PATCH" : "POST";
    const url = agent ? `${API}/api/agents/${agent.id}` : `${API}/api/agents`;
    const res = await fetch(url, {
      method, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, avatar, project_ids: projectIds, role, ai_model: aiModel, skills, instructions }),
    });
    if (res.ok) {
      const data = await res.json();
      setSavedId(data.id);
      onSaved();
    }
  };

  const uploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!savedId) { alert("먼저 에이전트를 저장해주세요."); return; }
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    await fetch(`${API}/api/agents/${savedId}/files`, { method: "POST", body: form });
    await fetchFiles(savedId);
    setUploading(false);
    e.target.value = "";
  };

  const deleteFile = async (filename: string) => {
    if (!savedId) return;
    await fetch(`${API}/api/agents/${savedId}/files/${filename}`, { method: "DELETE" });
    fetchFiles(savedId);
  };

  return (
    <Modal title={agent ? "에이전트 수정" : "새 에이전트 고용"} onClose={onClose} wide>
      <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {/* 아바타 */}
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

        {/* 프로젝트 (다중 선택) */}
        <div>
          <label className="text-xs text-gray-400 mb-2 block">투입 프로젝트 (복수 선택 가능)</label>
          {projects.length === 0 ? (
            <div className="text-xs text-gray-600 py-2">생성된 프로젝트가 없습니다</div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {projects.map(p => (
                <button key={p.id} onClick={() => toggleProject(p.id)}
                  className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border transition font-medium
                    ${projectIds.includes(p.id)
                      ? "text-white border-transparent"
                      : "text-gray-400 border-gray-700 hover:border-gray-500"}`}
                  style={projectIds.includes(p.id) ? { background: p.color } : {}}>
                  <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
                  {p.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* AI 모델 */}
        <div>
          <label className="text-xs text-gray-400 mb-1 block">AI 모델</label>
          <select value={aiModel} onChange={e => setAiModel(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500">
            {AI_MODELS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>

        {/* 스킬 */}
        <div>
          <label className="text-xs text-gray-400 mb-1 block">스킬</label>
          <div className="flex gap-2 mb-2">
            <input value={skillInput} onChange={e => setSkillInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && addSkill()} placeholder="스킬 입력 후 Enter"
              className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500" />
            <button onClick={addSkill} className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm transition">추가</button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {skills.map(s => (
              <span key={s} className="flex items-center gap-1 bg-indigo-900/50 text-indigo-300 border border-indigo-700/50 text-xs px-2 py-0.5 rounded-full">
                {s}
                <button onClick={() => setSkills(skills.filter(x => x !== s))} className="hover:text-red-400">×</button>
              </span>
            ))}
          </div>
        </div>

        {/* 지침 */}
        <div>
          <label className="text-xs text-gray-400 mb-1 block">시스템 지침 / 성격</label>
          <textarea value={instructions} onChange={e => setInstructions(e.target.value)} rows={4}
            placeholder="이 에이전트의 행동 방식, 말투, 전문성 등을 자유롭게 작성하세요."
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 resize-none" />
        </div>

        {/* 저장 버튼 */}
        <button onClick={save}
          className="w-full bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg py-2 text-sm font-medium transition">
          {agent ? "저장" : (savedId ? "저장됨 ✓" : "고용")}
        </button>

        {/* 파일 첨부 (저장 후 활성화) */}
        <div className={`border-t border-gray-800 pt-4 ${!savedId ? "opacity-40 pointer-events-none" : ""}`}>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs text-gray-400 font-semibold">첨부 파일 {!savedId && <span className="text-gray-600">(먼저 저장 필요)</span>}</label>
            <label className={`text-xs px-3 py-1.5 rounded-lg cursor-pointer transition font-medium
              ${uploading ? "bg-gray-700 text-gray-500" : "bg-gray-700 hover:bg-gray-600 text-gray-200"}`}>
              {uploading ? "업로드 중..." : "+ 파일 추가"}
              <input type="file" className="hidden" onChange={uploadFile} disabled={uploading} />
            </label>
          </div>
          {files.length === 0 ? (
            <div className="text-xs text-gray-600 py-3 text-center border border-dashed border-gray-700 rounded-lg">
              첨부된 파일이 없습니다
            </div>
          ) : (
            <div className="space-y-1.5">
              {files.map(f => (
                <div key={f.filename} className="flex items-center gap-2 bg-gray-800 rounded-lg px-3 py-2">
                  <span className="text-sm">📄</span>
                  <span className="text-xs text-gray-300 flex-1 truncate">{f.filename}</span>
                  <span className="text-xs text-gray-600 font-mono">{f.size_display}</span>
                  <a href={`${API}/api/agents/${savedId}/files/${f.filename}/download`}
                    className="text-xs text-gray-500 hover:text-gray-200 transition" title="다운로드">↓</a>
                  <button onClick={() => deleteFile(f.filename)} className="text-xs text-gray-600 hover:text-red-400 transition">×</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ── 태스크 폼 모달 ────────────────────────────────────────────────────
function TaskModal({ task, projects, agents, defaultStatus, onClose, onSaved }: {
  task?: Task; projects: Project[]; agents: Agent[]; defaultStatus?: TaskStatus; onClose: () => void; onSaved: () => void;
}) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [desc, setDesc] = useState(task?.description ?? "");
  const [projectId, setProjectId] = useState<string>(task?.project_id?.toString() ?? "");
  const [agentId, setAgentId] = useState<string>(task?.agent_id?.toString() ?? "");
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "medium");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? defaultStatus ?? "backlog");

  const filteredAgents = projectId
    ? agents.filter(a => a.projects.some(p => p.id === parseInt(projectId)))
    : agents;

  const save = async () => {
    if (!title.trim()) return;
    const method = task ? "PATCH" : "POST";
    const url = task ? `${API}/api/tasks/${task.id}` : `${API}/api/tasks`;
    await fetch(url, {
      method, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title, description: desc,
        project_id: projectId ? parseInt(projectId) : null,
        agent_id: agentId ? parseInt(agentId) : null,
        priority, status,
      }),
    });
    onSaved(); onClose();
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
            <label className="text-xs text-gray-400 mb-1 block">프로젝트</label>
            <select value={projectId} onChange={e => { setProjectId(e.target.value); setAgentId(""); }}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500">
              <option value="">없음</option>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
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
        <button onClick={save} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg py-2 text-sm font-medium transition">
          {task ? "저장" : "생성"}
        </button>
      </div>
    </Modal>
  );
}

// ── 태스크 상세 (대화) ────────────────────────────────────────────────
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
      if (!res.ok) { alert((await res.json()).detail ?? "실행 실패"); return; }
      setMessage(""); await fetchConvs(); onUpdated();
    } finally { setLoading(false); }
  };

  const approve = async () => {
    if (!confirm("최종 승인하고 완료 처리할까요?")) return;
    await fetch(`${API}/api/tasks/${task.id}/approve`, { method: "POST" });
    onUpdated(); onClose();
  };

  const moveStatus = async (s: TaskStatus) => {
    await fetch(`${API}/api/tasks/${task.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: s }),
    });
    onUpdated();
  };

  const priConf = PRIORITY_CONFIG[task.priority];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[90vh]">
        <div className="flex items-start gap-3 px-6 py-4 border-b border-gray-800">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${priConf.color}`}>{priConf.label}</span>
              {task.project_name && (
                <span className="text-xs px-2 py-0.5 rounded-full font-medium text-white" style={{ background: task.project_color ?? "#6366f1" }}>
                  {task.project_name}
                </span>
              )}
              {task.agent_name && <span className="text-xs text-gray-400">{task.agent_avatar} {task.agent_name}</span>}
            </div>
            <div className="text-base font-semibold text-white">{task.title}</div>
            {task.description && <div className="text-sm text-gray-400 mt-1">{task.description}</div>}
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-200 text-xl flex-shrink-0">×</button>
        </div>

        <div className="flex gap-2 px-6 py-3 border-b border-gray-800 overflow-x-auto">
          {COLUMNS.map(col => (
            <button key={col.key} onClick={() => moveStatus(col.key)}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium transition flex-shrink-0
                ${task.status === col.key ? "bg-indigo-600 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>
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
                ${conv.role === "user" ? "bg-indigo-900/60 border border-indigo-700/40 rounded-tr-sm" : "bg-gray-800 border border-gray-700 rounded-tl-sm"}`}>
                <div className="text-xs mb-1 text-gray-500">
                  {conv.role === "user" ? "나" : `${task.agent_name ?? "에이전트"}${conv.ai_model ? ` · ${conv.ai_model}` : ""}`}
                  {" · "}{formatTime(conv.created_at)}
                </div>
                <div className="text-gray-100 leading-relaxed whitespace-pre-wrap break-words">{conv.content}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex-shrink-0 px-6 py-4 border-t border-gray-800">
          {task.agent_id ? (
            <div className="flex gap-3">
              <textarea value={message} onChange={e => setMessage(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) execute(); }}
                placeholder={`${task.agent_name ?? "에이전트"}에게 지시사항 입력... (⌘+Enter 전송)`} rows={2}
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
    <div onClick={onClick} className="group bg-gray-900 border border-gray-700/60 rounded-xl p-3.5 cursor-pointer hover:border-gray-500 transition-colors">
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${priConf.color}`}>{priConf.label}</span>
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
          <button onClick={onEdit} className="text-xs text-gray-500 hover:text-gray-200 px-1.5 py-0.5 rounded hover:bg-gray-700 transition">수정</button>
          <button onClick={onDelete} className="text-xs text-gray-500 hover:text-red-400 px-1.5 py-0.5 rounded hover:bg-gray-800 transition">삭제</button>
        </div>
      </div>
      <div className="text-sm font-medium text-gray-100 leading-snug mb-2">{task.title}</div>
      {task.description && <div className="text-xs text-gray-500 truncate mb-2">{task.description}</div>}
      <div className="flex items-center gap-2 flex-wrap">
        {task.project_name && (
          <span className="text-xs px-1.5 py-0.5 rounded font-medium text-white"
            style={{ background: (task.project_color ?? "#6366f1") + "55", border: `1px solid ${task.project_color ?? "#6366f1"}66` }}>
            {task.project_name}
          </span>
        )}
        {task.agent_name && <span className="text-xs text-gray-500">{task.agent_avatar} {task.agent_name}</span>}
        {task.conversation_count > 0 && <span className="ml-auto text-xs text-gray-600">💬 {task.conversation_count}</span>}
      </div>
    </div>
  );
}

// ── 칸반 뷰 ──────────────────────────────────────────────────────────
function KanbanView({ tasks, projects, agents, onRefresh }: {
  tasks: Task[]; projects: Project[]; agents: Agent[]; onRefresh: () => void;
}) {
  const [taskModal, setTaskModal] = useState<{ open: boolean; task?: Task; defaultStatus?: TaskStatus }>({ open: false });
  const [detailTask, setDetailTask] = useState<Task | null>(null);

  const deleteTask = async (id: number) => {
    if (!confirm("태스크를 삭제할까요?")) return;
    await fetch(`${API}/api/tasks/${id}`, { method: "DELETE" });
    onRefresh();
  };

  const refreshDetail = async () => {
    if (!detailTask) return;
    const res = await fetch(`${API}/api/tasks/${detailTask.id}`);
    if (res.ok) setDetailTask(await res.json());
    onRefresh();
  };

  return (
    <>
      <div className="flex-shrink-0 px-6 py-4 border-b border-gray-800 flex items-center justify-between">
        <div>
          <h1 className="text-base font-bold text-white">칸반 보드</h1>
          <p className="text-xs text-gray-600 mt-0.5">전체 태스크 {tasks.length}개</p>
        </div>
        <button onClick={() => setTaskModal({ open: true })}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition">
          + 새 태스크
        </button>
      </div>
      <div className="flex-1 overflow-x-auto p-6">
        <div className="flex gap-5 min-h-full">
          {COLUMNS.map(col => (
            <div key={col.key} className="flex flex-col min-w-72 w-72 flex-shrink-0">
              <div className={`flex items-center justify-between mb-3 pb-2 border-b-2 ${col.color}`}>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-gray-200">{col.label}</span>
                  <span className="text-xs bg-gray-800 text-gray-400 px-1.5 py-0.5 rounded-full">
                    {tasks.filter(t => t.status === col.key).length}
                  </span>
                </div>
                <button onClick={() => setTaskModal({ open: true, defaultStatus: col.key })}
                  className="text-gray-500 hover:text-gray-200 text-lg leading-none transition">+</button>
              </div>
              <div className="space-y-2.5">
                {tasks.filter(t => t.status === col.key).map(t => (
                  <TaskCard key={t.id} task={t}
                    onClick={() => setDetailTask(t)}
                    onEdit={() => setTaskModal({ open: true, task: t })}
                    onDelete={() => deleteTask(t.id)} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {taskModal.open && (
        <TaskModal task={taskModal.task} projects={projects} agents={agents} defaultStatus={taskModal.defaultStatus}
          onClose={() => setTaskModal({ open: false })} onSaved={onRefresh} />
      )}
      {detailTask && (
        <TaskDetailModal task={detailTask} onClose={() => setDetailTask(null)} onUpdated={refreshDetail} />
      )}
    </>
  );
}

// ── 프로젝트 상세 뷰 ──────────────────────────────────────────────────
function ProjectDetailView({ project, agents, tasks, onEditProject, onViewAgent, onRefresh }: {
  project: Project; agents: Agent[]; tasks: Task[];
  onEditProject: () => void; onViewAgent: (a: Agent) => void; onRefresh: () => void;
}) {
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [taskModal, setTaskModal] = useState<{ open: boolean; task?: Task }>({ open: false });
  const projectAgents = agents.filter(a => a.projects.some(p => p.id === project.id));
  const projectTasks = tasks.filter(t => t.project_id === project.id);

  const refreshDetail = async () => {
    if (!detailTask) return;
    const res = await fetch(`${API}/api/tasks/${detailTask.id}`);
    if (res.ok) setDetailTask(await res.json());
    onRefresh();
  };

  return (
    <>
      <div className="flex-shrink-0 px-6 py-4 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="w-4 h-4 rounded-full" style={{ background: project.color }} />
          <div>
            <h1 className="text-base font-bold text-white">{project.name}</h1>
            {project.description && <p className="text-xs text-gray-500 mt-0.5">{project.description}</p>}
          </div>
        </div>
        <button onClick={onEditProject} className="text-xs px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg transition">
          프로젝트 수정
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* 투입 에이전트 */}
        <div>
          <div className="text-xs text-gray-500 font-semibold uppercase tracking-widest mb-3">
            투입 에이전트 {projectAgents.length}명
          </div>
          {projectAgents.length === 0 ? (
            <div className="text-sm text-gray-700 py-4 text-center border border-dashed border-gray-800 rounded-xl">
              투입된 에이전트가 없습니다
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {projectAgents.map(agent => (
                <button key={agent.id} onClick={() => onViewAgent(agent)}
                  className="text-left bg-gray-900 border border-gray-700/60 rounded-xl p-4 hover:border-gray-500 transition">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-2xl">{agent.avatar}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{agent.name}</div>
                      <div className="text-xs text-gray-500 truncate">{agent.role}</div>
                    </div>
                  </div>
                  <div className="text-xs text-gray-600 mb-2">{agent.ai_model}</div>
                  {agent.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {agent.skills.slice(0, 3).map(s => (
                        <span key={s} className="text-xs bg-indigo-900/40 text-indigo-400 border border-indigo-700/40 px-1.5 py-0.5 rounded-full">{s}</span>
                      ))}
                      {agent.skills.length > 3 && <span className="text-xs text-gray-600">+{agent.skills.length - 3}</span>}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 프로젝트 태스크 */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="text-xs text-gray-500 font-semibold uppercase tracking-widest">
              태스크 {projectTasks.length}개
            </div>
            <button onClick={() => setTaskModal({ open: true })}
              className="text-xs px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition">
              + 태스크 추가
            </button>
          </div>
          {projectTasks.length === 0 ? (
            <div className="text-sm text-gray-700 py-4 text-center border border-dashed border-gray-800 rounded-xl">
              태스크가 없습니다
            </div>
          ) : (
            <div className="space-y-2">
              {projectTasks.map(t => {
                const priConf = PRIORITY_CONFIG[t.priority];
                const col = COLUMNS.find(c => c.key === t.status);
                return (
                  <button key={t.id} onClick={() => setDetailTask(t)}
                    className="w-full text-left bg-gray-900 border border-gray-700/60 rounded-xl px-4 py-3 hover:border-gray-500 transition flex items-center gap-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${priConf.color}`}>{priConf.label}</span>
                    <span className="text-sm text-gray-200 flex-1 truncate">{t.title}</span>
                    {t.agent_name && <span className="text-xs text-gray-600 flex-shrink-0">{t.agent_avatar} {t.agent_name}</span>}
                    <span className="text-xs text-gray-600 flex-shrink-0">{col?.label}</span>
                    {t.conversation_count > 0 && <span className="text-xs text-gray-600 flex-shrink-0">💬 {t.conversation_count}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {taskModal.open && (
        <TaskModal projects={[project]} agents={projectAgents} defaultStatus="backlog"
          onClose={() => setTaskModal({ open: false })} onSaved={onRefresh} />
      )}
      {detailTask && (
        <TaskDetailModal task={detailTask} onClose={() => setDetailTask(null)} onUpdated={refreshDetail} />
      )}
    </>
  );
}

// ── 에이전트 상세 뷰 ──────────────────────────────────────────────────
function AgentDetailView({ agent, tasks, onEdit, onRefresh }: {
  agent: Agent; tasks: Task[]; onEdit: () => void; onRefresh: () => void;
}) {
  const [files, setFiles] = useState<AgentFile[]>([]);
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const agentTasks = tasks.filter(t => t.agent_id === agent.id);

  const fetchFiles = useCallback(async () => {
    const res = await fetch(`${API}/api/agents/${agent.id}/files`);
    if (res.ok) setFiles(await res.json());
  }, [agent.id]);

  useEffect(() => { fetchFiles(); }, [fetchFiles]);

  const refreshDetail = async () => {
    if (!detailTask) return;
    const res = await fetch(`${API}/api/tasks/${detailTask.id}`);
    if (res.ok) setDetailTask(await res.json());
    onRefresh();
  };

  const statusCount = COLUMNS.map(col => ({
    ...col,
    count: agentTasks.filter(t => t.status === col.key).length,
  }));

  return (
    <>
      <div className="flex-shrink-0 px-6 py-4 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-3xl">{agent.avatar}</span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-white">{agent.name}</h1>
              <span className={`text-xs px-2 py-0.5 rounded-full ${agent.status === "active" ? "bg-green-900/50 text-green-400" : "bg-gray-800 text-gray-500"}`}>
                {agent.status === "active" ? "활성" : "비활성"}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="text-xs text-gray-500">{agent.role}</span>
              {agent.projects.map(p => (
                <span key={p.id} className="text-xs px-2 py-0.5 rounded-full text-white font-medium" style={{ background: p.color }}>
                  {p.name}
                </span>
              ))}
            </div>
          </div>
        </div>
        <button onClick={onEdit} className="text-xs px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg transition">
          수정
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* AI 모델 & 스킬 */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gray-900 border border-gray-700/60 rounded-xl p-4">
            <div className="text-xs text-gray-500 mb-1">AI 모델</div>
            <div className="text-sm font-semibold text-white">{agent.ai_model}</div>
          </div>
          <div className="bg-gray-900 border border-gray-700/60 rounded-xl p-4">
            <div className="text-xs text-gray-500 mb-2">스킬</div>
            {agent.skills.length === 0 ? (
              <div className="text-xs text-gray-700">없음</div>
            ) : (
              <div className="flex flex-wrap gap-1">
                {agent.skills.map(s => (
                  <span key={s} className="text-xs bg-indigo-900/40 text-indigo-400 border border-indigo-700/40 px-1.5 py-0.5 rounded-full">{s}</span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 시스템 지침 */}
        {agent.instructions && (
          <div>
            <div className="text-xs text-gray-500 font-semibold uppercase tracking-widest mb-2">시스템 지침</div>
            <div className="bg-gray-900 border border-gray-700/60 rounded-xl p-4 text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">
              {agent.instructions}
            </div>
          </div>
        )}

        {/* 태스크 현황 */}
        <div>
          <div className="text-xs text-gray-500 font-semibold uppercase tracking-widest mb-3">
            담당 태스크 현황
          </div>
          <div className="flex gap-2 mb-4">
            {statusCount.map(col => (
              <div key={col.key} className={`flex-1 bg-gray-900 border rounded-lg p-3 text-center border-t-2 ${col.color} border-x-gray-700/60 border-b-gray-700/60`}>
                <div className="text-lg font-bold text-white">{col.count}</div>
                <div className="text-xs text-gray-600">{col.label}</div>
              </div>
            ))}
          </div>
          {agentTasks.length > 0 && (
            <div className="space-y-2">
              {agentTasks.map(t => {
                const priConf = PRIORITY_CONFIG[t.priority];
                const col = COLUMNS.find(c => c.key === t.status);
                return (
                  <button key={t.id} onClick={() => setDetailTask(t)}
                    className="w-full text-left bg-gray-900 border border-gray-700/60 rounded-xl px-4 py-3 hover:border-gray-500 transition flex items-center gap-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${priConf.color}`}>{priConf.label}</span>
                    <span className="text-sm text-gray-200 flex-1 truncate">{t.title}</span>
                    {t.project_name && (
                      <span className="text-xs px-1.5 py-0.5 rounded font-medium text-white flex-shrink-0"
                        style={{ background: (t.project_color ?? "#6366f1") + "66" }}>
                        {t.project_name}
                      </span>
                    )}
                    <span className="text-xs text-gray-600 flex-shrink-0">{col?.label}</span>
                    {t.conversation_count > 0 && <span className="text-xs text-gray-600 flex-shrink-0">💬 {t.conversation_count}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 첨부 파일 */}
        <div>
          <div className="text-xs text-gray-500 font-semibold uppercase tracking-widest mb-2">첨부 파일</div>
          {files.length === 0 ? (
            <div className="text-xs text-gray-700 py-3 text-center border border-dashed border-gray-800 rounded-xl">없음</div>
          ) : (
            <div className="space-y-1.5">
              {files.map(f => (
                <div key={f.filename} className="flex items-center gap-2 bg-gray-900 border border-gray-700/60 rounded-lg px-3 py-2">
                  <span>📄</span>
                  <span className="text-xs text-gray-300 flex-1 truncate">{f.filename}</span>
                  <span className="text-xs text-gray-600 font-mono">{f.size_display}</span>
                  <a href={`${API}/api/agents/${agent.id}/files/${f.filename}/download`}
                    className="text-xs text-gray-500 hover:text-gray-200 transition">↓</a>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {detailTask && (
        <TaskDetailModal task={detailTask} onClose={() => setDetailTask(null)} onUpdated={refreshDetail} />
      )}
    </>
  );
}

// ── 사이드바 ──────────────────────────────────────────────────────────
function Sidebar({ projects, agents, view, onView, onNewProject, onNewAgent, onRefresh }: {
  projects: Project[]; agents: Agent[];
  view: ViewType;
  onView: (v: ViewType) => void;
  onNewProject: () => void;
  onNewAgent: () => void;
  onRefresh: () => void;
}) {
  const isKanban = view.type === "kanban";
  const activeProjectId = view.type === "project" ? view.id : null;
  const activeAgentId = view.type === "agent" ? view.id : null;

  const deleteProject = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    if (!confirm("프로젝트를 삭제할까요?")) return;
    await fetch(`${API}/api/projects/${id}`, { method: "DELETE" });
    if (activeProjectId === id) onView({ type: "kanban" });
    onRefresh();
  };

  const deleteAgent = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    if (!confirm("에이전트를 해고할까요?")) return;
    await fetch(`${API}/api/agents/${id}`, { method: "DELETE" });
    if (activeAgentId === id) onView({ type: "kanban" });
    onRefresh();
  };

  return (
    <aside className="w-60 flex-shrink-0 flex flex-col border-r border-gray-800 bg-gray-900/50">
      <div className="px-4 py-4 border-b border-gray-800">
        <div className="text-base font-bold text-white">PM Dashboard</div>
        <div className="text-xs text-gray-600 mt-0.5">멀티 프로젝트 에이전트 관리</div>
      </div>

      <div className="flex-1 overflow-y-auto py-3">
        {/* 칸반 보드 */}
        <button onClick={() => onView({ type: "kanban" })}
          className={`w-full flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition mb-1
            ${isKanban ? "bg-indigo-600/20 text-indigo-300" : "text-gray-400 hover:bg-gray-800 hover:text-gray-200"}`}>
          <span>📋</span> 칸반 보드
        </button>

        {/* 프로젝트 섹션 */}
        <div className="flex items-center justify-between px-4 mt-3 mb-1">
          <span className="text-xs text-gray-600 font-semibold uppercase tracking-widest">프로젝트</span>
          <button onClick={onNewProject} className="text-gray-500 hover:text-gray-200 text-base leading-none">+</button>
        </div>

        {projects.map(project => (
          <div key={project.id} className="group flex items-center gap-2 px-3 py-2 mx-1 rounded-lg cursor-pointer transition"
            style={activeProjectId === project.id ? { background: project.color + "20" } : {}}
            onClick={() => onView({ type: "project", id: project.id })}>
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: project.color }} />
            <span className={`text-sm flex-1 truncate ${activeProjectId === project.id ? "text-white font-medium" : "text-gray-400 hover:text-gray-200"}`}>
              {project.name}
            </span>
            <span className="text-xs text-gray-600 flex-shrink-0">{project.agent_count}</span>
            <button onClick={e => deleteProject(e, project.id)}
              className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 text-xs transition">✕</button>
          </div>
        ))}

        {/* 에이전트 섹션 */}
        <div className="flex items-center justify-between px-4 mt-4 mb-1">
          <span className="text-xs text-gray-600 font-semibold uppercase tracking-widest">에이전트</span>
          <button onClick={onNewAgent} className="text-gray-500 hover:text-gray-200 text-base leading-none">+</button>
        </div>

        {agents.map(agent => (
          <div key={agent.id}
            className={`group flex items-center gap-2 px-3 py-2 mx-1 rounded-lg cursor-pointer transition
              ${activeAgentId === agent.id ? "bg-indigo-600/20" : "hover:bg-gray-800"}`}
            onClick={() => onView({ type: "agent", id: agent.id })}>
            <span className="text-base flex-shrink-0">{agent.avatar}</span>
            <div className="flex-1 min-w-0">
              <div className={`text-xs truncate ${activeAgentId === agent.id ? "text-white font-medium" : "text-gray-300"}`}>
                {agent.name}
              </div>
              {agent.projects.length > 0 ? (
                <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                  {agent.projects.slice(0, 2).map(p => (
                    <span key={p.id} className="flex items-center gap-0.5">
                      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: p.color }} />
                      <span className="text-xs text-gray-600 truncate">{p.name}</span>
                    </span>
                  ))}
                  {agent.projects.length > 2 && <span className="text-xs text-gray-700">+{agent.projects.length - 2}</span>}
                </div>
              ) : (
                <div className="text-xs text-gray-700 mt-0.5">미배정</div>
              )}
            </div>
            <button onClick={e => deleteAgent(e, agent.id)}
              className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 text-xs transition flex-shrink-0">✕</button>
          </div>
        ))}

        {projects.length === 0 && agents.length === 0 && (
          <div className="text-center py-6 text-xs text-gray-700 px-4">+ 버튼으로 프로젝트와 에이전트를 추가해보세요</div>
        )}
      </div>
    </aside>
  );
}

// ── 메인 ─────────────────────────────────────────────────────────────
export default function HomePage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [view, setView] = useState<ViewType>({ type: "kanban" });

  const [projectModal, setProjectModal] = useState<{ open: boolean; project?: Project }>({ open: false });
  const [agentModal, setAgentModal] = useState<{ open: boolean; agent?: Agent }>({ open: false });

  const fetchAll = useCallback(async () => {
    const [p, a, tk] = await Promise.all([
      fetch(`${API}/api/projects`).then(r => r.json()).catch(() => []),
      fetch(`${API}/api/agents`).then(r => r.json()).catch(() => []),
      fetch(`${API}/api/tasks`).then(r => r.json()).catch(() => []),
    ]);
    setProjects(p); setAgents(a); setTasks(tk);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const currentProject = view.type === "project" ? projects.find(p => p.id === view.id) : null;
  const currentAgent = view.type === "agent" ? agents.find(a => a.id === view.id) : null;

  return (
    <div className="h-screen flex overflow-hidden bg-gray-950 text-gray-100">
      <Sidebar
        projects={projects} agents={agents} view={view} onView={setView}
        onNewProject={() => setProjectModal({ open: true })}
        onNewAgent={() => setAgentModal({ open: true })}
        onRefresh={fetchAll}
      />

      <main className="flex-1 overflow-hidden flex flex-col">
        {view.type === "kanban" && (
          <KanbanView tasks={tasks} projects={projects} agents={agents} onRefresh={fetchAll} />
        )}
        {view.type === "project" && currentProject && (
          <ProjectDetailView
            project={currentProject} agents={agents} tasks={tasks}
            onEditProject={() => setProjectModal({ open: true, project: currentProject })}
            onViewAgent={a => setView({ type: "agent", id: a.id })}
            onRefresh={fetchAll}
          />
        )}
        {view.type === "agent" && currentAgent && (
          <AgentDetailView
            agent={currentAgent} tasks={tasks}
            onEdit={() => setAgentModal({ open: true, agent: currentAgent })}
            onRefresh={fetchAll}
          />
        )}
      </main>

      {projectModal.open && (
        <ProjectModal project={projectModal.project} onClose={() => setProjectModal({ open: false })} onSaved={fetchAll} />
      )}
      {agentModal.open && (
        <AgentModal agent={agentModal.agent} projects={projects}
          onClose={() => setAgentModal({ open: false })} onSaved={fetchAll} />
      )}
    </div>
  );
}
