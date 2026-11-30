import type {
  ArenaCategory,
  ArenaDifficulty,
  DailyChallengeState,
  DigitalIntelligenceSummary,
  ExamItem,
  MultiplayerRoomState,
  PublicArenaQuestion,
  SecurityActivityCompletion,
  StudentNote,
  StudentTask,
  TaskCategory,
  TaskPriority,
  TimetableEntry,
  UserProfile,
  UserRole,
} from '../types/nexora';
import {
  createLocalBrowserRoom,
  joinLocalBrowserRoom,
  listLocalBrowserRooms,
  localArena,
  localStore,
} from './localBrowserStore';

export function isStandaloneBrowser(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.location.protocol === 'file:' || Boolean(window.__NEXORA_STANDALONE__))
  );
}

// In-memory session token (never stored in localStorage/sessionStorage for XSS resilience)
let inMemoryToken: string | null = null;

export function setSessionToken(token: string | null): void {
  inMemoryToken = token;
}

export function getSessionToken(): string | null {
  return inMemoryToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (inMemoryToken) {
    headers['Authorization'] = `Bearer ${inMemoryToken}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export async function restoreOrCreateSession(
  nickname?: string,
  role: UserRole = 'student'
): Promise<{ user: UserProfile; sessionToken: string }> {
  if (isStandaloneBrowser()) {
    return localStore.restoreOrCreateSession();
  }
  const existing = await apiFetch<{ user: UserProfile | null; sessionToken: string | null }>(
    '/api/auth/session'
  );
  if (existing.user && existing.sessionToken) {
    setSessionToken(existing.sessionToken);
    return { user: existing.user, sessionToken: existing.sessionToken };
  }

  const created = await apiFetch<{ user: UserProfile; sessionToken: string }>(
    '/api/auth/anonymous',
    {
      method: 'POST',
      body: JSON.stringify({ nickname, role }),
    }
  );
  setSessionToken(created.sessionToken);
  return created;
}

export async function updateProfile(
  nickname: string,
  role?: UserRole
): Promise<{ user: UserProfile }> {
  if (isStandaloneBrowser()) {
    return localStore.updateProfile(nickname, role);
  }
  return apiFetch('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify({ nickname, role }),
  });
}

export interface DashboardPayload {
  user: UserProfile;
  intelligence: DigitalIntelligenceSummary;
  tasks: StudentTask[];
  exams: ExamItem[];
  securityProgress: SecurityActivityCompletion[];
  dailyChallenge: DailyChallengeState;
}

export async function fetchDashboard(): Promise<DashboardPayload> {
  if (isStandaloneBrowser()) {
    return localStore.fetchDashboard();
  }
  return apiFetch('/api/dashboard');
}

export async function submitDailyAnswer(selectedIndex: number): Promise<{
  dailyChallenge: DailyChallengeState;
  intelligence?: DigitalIntelligenceSummary;
}> {
  if (isStandaloneBrowser()) {
    return localStore.submitDailyAnswer(selectedIndex);
  }
  return apiFetch('/api/daily/answer', {
    method: 'POST',
    body: JSON.stringify({ selectedIndex }),
  });
}

// CyberShield
export async function completeCyberActivity(activityKey: string): Promise<{
  progress: SecurityActivityCompletion[];
  intelligence: DigitalIntelligenceSummary;
}> {
  if (isStandaloneBrowser()) {
    return localStore.completeCyberActivity(activityKey);
  }
  return apiFetch('/api/cybershield/complete', {
    method: 'POST',
    body: JSON.stringify({ activityKey }),
  });
}

// StudentHub
export async function fetchStudentHub(): Promise<{
  tasks: StudentTask[];
  notes: StudentNote[];
  timetable: TimetableEntry[];
  exams: ExamItem[];
}> {
  if (isStandaloneBrowser()) {
    return localStore.fetchStudentHub();
  }
  return apiFetch('/api/studenthub');
}

export async function createTask(payload: {
  title: string;
  category: TaskCategory;
  priority: TaskPriority;
  dueDate: string | null;
}): Promise<{ tasks: StudentTask[] }> {
  if (isStandaloneBrowser()) {
    return localStore.createTask(payload);
  }
  return apiFetch('/api/studenthub/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateTask(
  id: string,
  payload: Partial<{
    title: string;
    category: TaskCategory;
    priority: TaskPriority;
    dueDate: string | null;
    completed: boolean;
  }>
): Promise<{ tasks: StudentTask[]; intelligence?: DigitalIntelligenceSummary }> {
  if (isStandaloneBrowser()) {
    return localStore.updateTask(id, payload);
  }
  return apiFetch(`/api/studenthub/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteTask(id: string): Promise<{ tasks: StudentTask[] }> {
  if (isStandaloneBrowser()) {
    return localStore.deleteTask(id);
  }
  return apiFetch(`/api/studenthub/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function createNote(payload: {
  title: string;
  subject: string;
  content: string;
}): Promise<{ notes: StudentNote[]; createdId: string }> {
  if (isStandaloneBrowser()) {
    return localStore.createNote(payload);
  }
  return apiFetch('/api/studenthub/notes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateNote(
  id: string,
  payload: Partial<{ title: string; subject: string; content: string }>
): Promise<{ notes: StudentNote[] }> {
  if (isStandaloneBrowser()) {
    return localStore.updateNote(id, payload);
  }
  return apiFetch(`/api/studenthub/notes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteNote(id: string): Promise<{ notes: StudentNote[] }> {
  if (isStandaloneBrowser()) {
    return localStore.deleteNote(id);
  }
  return apiFetch(`/api/studenthub/notes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function createTimetableEntry(payload: {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  courseName: string;
  location: string;
}): Promise<{ timetable: TimetableEntry[] }> {
  if (isStandaloneBrowser()) {
    return localStore.createTimetableEntry(payload);
  }
  return apiFetch('/api/studenthub/timetable', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteTimetableEntry(id: string): Promise<{ timetable: TimetableEntry[] }> {
  if (isStandaloneBrowser()) {
    return localStore.deleteTimetableEntry(id);
  }
  return apiFetch(`/api/studenthub/timetable/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function createExam(payload: {
  title: string;
  course: string;
  examDate: string;
  notes: string;
}): Promise<{ exams: ExamItem[] }> {
  if (isStandaloneBrowser()) {
    return localStore.createExam(payload);
  }
  return apiFetch('/api/studenthub/exams', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteExam(id: string): Promise<{ exams: ExamItem[] }> {
  if (isStandaloneBrowser()) {
    return localStore.deleteExam(id);
  }
  return apiFetch(`/api/studenthub/exams/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// Challenge Arena: Solo
export async function startSoloMatch(payload: {
  category: ArenaCategory;
  difficulty: ArenaDifficulty;
  count: number;
}): Promise<{
  sessionId: string;
  category: ArenaCategory;
  difficulty: ArenaDifficulty;
  durationPerQuestionSec: number;
  questions: PublicArenaQuestion[];
}> {
  if (isStandaloneBrowser()) {
    return localArena.startSoloMatch(payload);
  }
  return apiFetch('/api/arena/solo/start', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function submitSoloAnswer(payload: {
  sessionId: string;
  questionIndex: number;
  selectedIndex: number;
  remainingSec: number;
}): Promise<{
  isCorrect: boolean;
  correctIndex: number;
  explanation: string;
  pointsAwarded: number;
  totalScore: number;
  streak: number;
}> {
  if (isStandaloneBrowser()) {
    return localArena.submitSoloAnswer(payload);
  }
  return apiFetch('/api/arena/solo/answer', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function completeSoloMatch(sessionId: string): Promise<{
  score: number;
  correctCount: number;
  totalQuestions: number;
  intelligence: DigitalIntelligenceSummary;
}> {
  if (isStandaloneBrowser()) {
    return localArena.completeSoloMatch(sessionId);
  }
  return apiFetch('/api/arena/solo/complete', {
    method: 'POST',
    body: JSON.stringify({ sessionId }),
  });
}

export async function fetchArenaHistory(): Promise<{
  attempts: Array<{
    id: string;
    mode: string;
    category: string;
    difficulty: string;
    score: number;
    correct_count: number;
    total_questions: number;
    created_at: string;
  }>;
}> {
  if (isStandaloneBrowser()) {
    return localArena.fetchHistory();
  }
  return apiFetch('/api/arena/history');
}

// Challenge Arena: Multiplayer
export interface ActiveRoomListing {
  id: string;
  code: string;
  category: ArenaCategory;
  difficulty: ArenaDifficulty;
  max_players: number;
  question_count: number;
  player_count: number;
  host_nickname: string;
  created_at: string;
}

export async function fetchActiveRooms(): Promise<{ rooms: ActiveRoomListing[] }> {
  if (isStandaloneBrowser()) {
    return listLocalBrowserRooms();
  }
  return apiFetch('/api/arena/rooms/active');
}

export async function createRoom(payload: {
  nickname: string;
  category: ArenaCategory;
  difficulty: ArenaDifficulty;
  questionCount: number;
  maxPlayers: number;
}): Promise<{ state: MultiplayerRoomState; intelligence: DigitalIntelligenceSummary }> {
  if (isStandaloneBrowser()) {
    const user = localStore.restoreOrCreateSession().user;
    return createLocalBrowserRoom({ userId: user.id, ...payload });
  }
  return apiFetch('/api/arena/rooms', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function joinRoom(payload: {
  code: string;
  nickname: string;
}): Promise<{ state: MultiplayerRoomState }> {
  if (isStandaloneBrowser()) {
    const user = localStore.restoreOrCreateSession().user;
    return joinLocalBrowserRoom({ userId: user.id, ...payload });
  }
  return apiFetch('/api/arena/rooms/join', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function buildArenaWebSocketUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const tokenParam = inMemoryToken ? `?token=${encodeURIComponent(inMemoryToken)}` : '';
  return `${proto}//${window.location.host}/ws/arena${tokenParam}`;
}
