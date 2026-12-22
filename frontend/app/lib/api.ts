export const API = "http://localhost:8001";

export type TaskStatus = "backlog" | "in_progress" | "review" | "pending_approval" | "done";
export type Priority = "low" | "medium" | "high" | "urgent";

export interface Project {
  id: number;
  name: string;
  description: string | null;
  color: string;
  agent_count: number;
  task_count: number;
}

export interface ProjectRef {
  id: number;
  name: string;
  color: string;
}

export interface Agent {
  id: number;
  name: string;
  avatar: string;
  projects: ProjectRef[];  // 여러 프로젝트에 투입 가능 (1:N)
  role: string;
  ai_model: string;
  skills: string[];
  instructions: string;
  status: string;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  project_id: number | null;
  project_name: string | null;
  project_color: string | null;
  agent_id: number | null;
  agent_name: string | null;
  agent_avatar: string | null;
  status: TaskStatus;
  priority: Priority;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
  conversation_count: number;
}

export interface Conversation {
  id: number;
  role: "user" | "assistant";
  content: string;
  ai_model: string | null;
  created_at: string;
}

export interface AgentFile {
  filename: string;
  size: number;
  size_display: string;
}

export type ViewType =
  | { type: "kanban" }
  | { type: "project"; id: number }
  | { type: "agent"; id: number };

export const COLUMNS: { key: TaskStatus; label: string; color: string }[] = [
  { key: "backlog",          label: "백로그",    color: "border-gray-600" },
  { key: "in_progress",     label: "진행중",    color: "border-blue-500" },
  { key: "review",          label: "검토중",    color: "border-yellow-500" },
  { key: "pending_approval", label: "승인대기",  color: "border-orange-500" },
  { key: "done",            label: "완료",      color: "border-green-500" },
];

export const PRIORITY_CONFIG = {
  low:    { label: "낮음",   color: "text-gray-400 bg-gray-800" },
  medium: { label: "보통",   color: "text-blue-400 bg-blue-900/40" },
  high:   { label: "높음",   color: "text-orange-400 bg-orange-900/40" },
  urgent: { label: "긴급",   color: "text-red-400 bg-red-900/40" },
};

export const AI_MODELS = [
  { value: "claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
  { value: "claude-opus-4-5",   label: "Claude Opus 4.5" },
  { value: "gpt-4o",            label: "GPT-4o" },
  { value: "gpt-4o-mini",       label: "GPT-4o mini" },
  { value: "gemini-2.0-flash",  label: "Gemini 2.0 Flash" },
  { value: "gemini-1.5-pro",    label: "Gemini 1.5 Pro" },
];
