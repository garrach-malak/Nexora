import { ARENA_QUESTIONS, getQuestionById, selectQuestions } from '../data/questionsBank';
import type {
  AchievementBadge,
  ActivityEvent,
  ArenaCategory,
  ArenaDifficulty,
  ArenaQuestion,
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

const STORAGE_KEY = 'nexora_browser_state_v1';

interface LocalAttempt {
  id: string;
  mode: string;
  category: string;
  difficulty: string;
  score: number;
  correct_count: number;
  total_questions: number;
  created_at: string;
}

interface StoredBrowserState {
  user: UserProfile;
  tasks: StudentTask[];
  notes: StudentNote[];
  timetable: TimetableEntry[];
  exams: ExamItem[];
  securityProgress: SecurityActivityCompletion[];
  achievements: Record<string, string>; // badgeKey -> unlockedAt
  activityLog: ActivityEvent[];
  dailyByDate: Record<
    string,
    { questionId: string; selectedIndex: number; isCorrect: boolean; pointsEarned: number }
  >;
  attempts: LocalAttempt[];
}

const BADGE_DEFS = [
  {
    badgeKey: 'first_defense',
    title: 'First Defense',
    description: 'Completed your first CyberShield security awareness module.',
    points: 25,
  },
  {
    badgeKey: 'cyber_sentinel',
    title: 'Cyber Sentinel',
    description: 'Completed 4 or more CyberShield security labs.',
    points: 60,
  },
  {
    badgeKey: 'task_starter',
    title: 'Task Organizer',
    description: 'Completed your first study task in StudentHub.',
    points: 20,
  },
  {
    badgeKey: 'scholar_focus',
    title: 'Scholar Focus',
    description: 'Completed 5 StudentHub tasks and maintained active notes.',
    points: 50,
  },
  {
    badgeKey: 'arena_contender',
    title: 'Arena Contender',
    description: 'Finished your first Challenge Arena quiz match.',
    points: 25,
  },
  {
    badgeKey: 'perfect_round',
    title: 'Precision Scholar',
    description: 'Achieved 100% accuracy in a Challenge Arena session.',
    points: 55,
  },
  {
    badgeKey: 'classroom_host',
    title: 'Classroom Host',
    description: 'Hosted a live multiplayer Challenge Arena room.',
    points: 35,
  },
  {
    badgeKey: 'daily_habit',
    title: 'Daily Intelligence',
    description: 'Solved a Daily Challenge correctly.',
    points: 30,
  },
];

const CYBER_LABS: Record<string, { title: string; points: number }> = {
  password_lab: { title: 'Password Entropy & Strength Lab', points: 25 },
  phishing_lab: { title: 'Phishing Signal Inspection Drill', points: 30 },
  url_lab: { title: 'URL Structure & Spoof Audit', points: 30 },
  mfa_checklist: { title: 'Account Hardening & MFA Checklist', points: 25 },
  social_engineering: { title: 'Social Engineering Defense Guide', points: 25 },
};

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `nx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function loadState(): StoredBrowserState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as StoredBrowserState;
    }
  } catch {
    // ignore parse error
  }
  const id = uid();
  const initial: StoredBrowserState = {
    user: {
      id,
      nickname: `Scholar-${id.slice(0, 4).toUpperCase()}`,
      role: 'student',
      avatarSeed: `nx-${id.slice(0, 6)}`,
      createdAt: new Date().toISOString(),
    },
    tasks: [],
    notes: [],
    timetable: [],
    exams: [],
    securityProgress: [],
    achievements: {},
    activityLog: [],
    dailyByDate: {},
    attempts: [],
  };
  saveState(initial);
  return initial;
}

function saveState(state: StoredBrowserState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota error
  }
}

function addActivity(
  state: StoredBrowserState,
  module: ActivityEvent['module'],
  action: string,
  points: number
): void {
  state.activityLog.unshift({
    id: uid(),
    module,
    action,
    points,
    isEarned: true,
    createdAt: new Date().toISOString(),
  });
  state.activityLog = state.activityLog.slice(0, 20);
}

function unlockBadge(state: StoredBrowserState, badgeKey: string): void {
  if (state.achievements[badgeKey]) return;
  const def = BADGE_DEFS.find((b) => b.badgeKey === badgeKey);
  if (!def) return;
  state.achievements[badgeKey] = new Date().toISOString();
  addActivity(state, 'arena', `Unlocked badge: ${def.title}`, def.points);
}

export function getLocalIntelligence(state = loadState()): DigitalIntelligenceSummary {
  const cybershield = state.securityProgress.reduce((s, p) => s + p.pointsEarned, 0);
  const studenthub = state.activityLog
    .filter((a) => a.module === 'studenthub')
    .reduce((s, a) => s + a.points, 0);
  const arena = state.activityLog
    .filter((a) => a.module === 'arena' && !a.action.startsWith('Unlocked badge:'))
    .reduce((s, a) => s + a.points, 0);
  const daily = Object.values(state.dailyByDate).reduce((s, d) => s + d.pointsEarned, 0);
  const achievementsList: AchievementBadge[] = BADGE_DEFS.map((b) => ({
    ...b,
    unlockedAt: state.achievements[b.badgeKey] || null,
  }));
  const achievements = achievementsList
    .filter((a) => Boolean(a.unlockedAt))
    .reduce((s, a) => s + a.points, 0);

  const earnedPoints = cybershield + studenthub + arena + daily + achievements;
  const levels = [
    { level: 1, title: 'Observer', min: 0, max: 100 },
    { level: 2, title: 'Analyst', min: 100, max: 250 },
    { level: 3, title: 'Practitioner', min: 250, max: 500 },
    { level: 4, title: 'Sentinel', min: 500, max: 900 },
    { level: 5, title: 'Architect', min: 900, max: 1500 },
  ];
  let current = levels[0];
  for (const lvl of levels) {
    if (earnedPoints >= lvl.min) current = lvl;
  }

  return {
    totalScore: earnedPoints,
    earnedPoints,
    baselinePoints: 0,
    level: current.level,
    levelTitle: current.title,
    currentLevelThreshold: current.min,
    nextLevelThreshold: current.max,
    breakdown: { cybershield, studenthub, arena, daily, achievements },
    achievements: achievementsList,
    recentActivity: state.activityLog,
  };
}

function getDailyQuestion(dateStr: string): ArenaQuestion {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return ARENA_QUESTIONS[hash % ARENA_QUESTIONS.length];
}

export function getLocalDailyChallenge(state = loadState()): DailyChallengeState {
  const today = new Date().toISOString().slice(0, 10);
  const q = getDailyQuestion(today);
  const record = state.dailyByDate[today];
  return {
    date: today,
    question: {
      id: q.id,
      category: q.category,
      difficulty: q.difficulty,
      prompt: q.prompt,
      options: q.options,
    },
    completed: Boolean(record),
    isCorrect: record ? record.isCorrect : null,
    selectedIndex: record ? record.selectedIndex : null,
    correctIndex: record ? q.correctIndex : null,
    explanation: record ? q.explanation : null,
    pointsEarned: record ? record.pointsEarned : 0,
  };
}

export const localStore = {
  restoreOrCreateSession(): { user: UserProfile; sessionToken: string } {
    const st = loadState();
    return { user: st.user, sessionToken: 'browser-local' };
  },
  updateProfile(nickname: string, role?: UserRole): { user: UserProfile } {
    const st = loadState();
    st.user = {
      ...st.user,
      nickname: nickname.trim().slice(0, 28),
      role: role || st.user.role,
    };
    saveState(st);
    return { user: st.user };
  },
  fetchDashboard() {
    const st = loadState();
    return {
      user: st.user,
      intelligence: getLocalIntelligence(st),
      tasks: st.tasks,
      exams: st.exams,
      securityProgress: st.securityProgress,
      dailyChallenge: getLocalDailyChallenge(st),
    };
  },
  submitDailyAnswer(selectedIndex: number) {
    const st = loadState();
    const today = new Date().toISOString().slice(0, 10);
    if (!st.dailyByDate[today]) {
      const q = getDailyQuestion(today);
      const isCorrect = selectedIndex === q.correctIndex;
      const points = isCorrect ? 30 : 10;
      st.dailyByDate[today] = { questionId: q.id, selectedIndex, isCorrect, pointsEarned: points };
      addActivity(
        st,
        'daily',
        isCorrect ? 'Solved Daily Challenge correctly' : 'Participated in Daily Challenge',
        points
      );
      if (isCorrect) unlockBadge(st, 'daily_habit');
      saveState(st);
    }
    return {
      dailyChallenge: getLocalDailyChallenge(st),
      intelligence: getLocalIntelligence(st),
    };
  },
  completeCyberActivity(activityKey: string) {
    const st = loadState();
    const def = CYBER_LABS[activityKey];
    if (def && !st.securityProgress.some((p) => p.activityKey === activityKey)) {
      st.securityProgress.unshift({
        activityKey,
        title: def.title,
        pointsEarned: def.points,
        completedAt: new Date().toISOString(),
      });
      addActivity(st, 'cybershield', `Completed ${def.title}`, def.points);
      if (st.securityProgress.length >= 1) unlockBadge(st, 'first_defense');
      if (st.securityProgress.length >= 4) unlockBadge(st, 'cyber_sentinel');
      saveState(st);
    }
    return {
      progress: st.securityProgress,
      intelligence: getLocalIntelligence(st),
    };
  },
  fetchStudentHub() {
    const st = loadState();
    return {
      tasks: st.tasks,
      notes: st.notes,
      timetable: st.timetable,
      exams: st.exams,
    };
  },
  createTask(payload: {
    title: string;
    category: TaskCategory;
    priority: TaskPriority;
    dueDate: string | null;
  }) {
    const st = loadState();
    st.tasks.unshift({
      id: uid(),
      userId: st.user.id,
      title: payload.title.trim(),
      category: payload.category,
      priority: payload.priority,
      dueDate: payload.dueDate,
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString(),
    });
    saveState(st);
    return { tasks: st.tasks };
  },
  updateTask(
    id: string,
    payload: Partial<{
      title: string;
      category: TaskCategory;
      priority: TaskPriority;
      dueDate: string | null;
      completed: boolean;
    }>
  ) {
    const st = loadState();
    const target = st.tasks.find((t) => t.id === id);
    if (target) {
      const wasCompleted = target.completed;
      if (payload.title !== undefined) target.title = payload.title;
      if (payload.category !== undefined) target.category = payload.category;
      if (payload.priority !== undefined) target.priority = payload.priority;
      if (payload.dueDate !== undefined) target.dueDate = payload.dueDate;
      if (payload.completed !== undefined) target.completed = payload.completed;
      if (!wasCompleted && target.completed && !target.completedAt) {
        target.completedAt = new Date().toISOString();
        addActivity(st, 'studenthub', `Completed task: ${target.title}`, 15);
        const doneCount = st.tasks.filter((t) => t.completed).length;
        if (doneCount >= 1) unlockBadge(st, 'task_starter');
        if (doneCount >= 5) unlockBadge(st, 'scholar_focus');
      }
      saveState(st);
    }
    return { tasks: st.tasks, intelligence: getLocalIntelligence(st) };
  },
  deleteTask(id: string) {
    const st = loadState();
    st.tasks = st.tasks.filter((t) => t.id !== id);
    saveState(st);
    return { tasks: st.tasks };
  },
  createNote(payload: { title: string; subject: string; content: string }) {
    const st = loadState();
    const createdId = uid();
    const now = new Date().toISOString();
    st.notes.unshift({
      id: createdId,
      userId: st.user.id,
      title: payload.title,
      subject: payload.subject || 'General',
      content: payload.content,
      updatedAt: now,
      createdAt: now,
    });
    saveState(st);
    return { notes: st.notes, createdId };
  },
  updateNote(id: string, payload: Partial<{ title: string; subject: string; content: string }>) {
    const st = loadState();
    const note = st.notes.find((n) => n.id === id);
    if (note) {
      if (payload.title !== undefined) note.title = payload.title;
      if (payload.subject !== undefined) note.subject = payload.subject;
      if (payload.content !== undefined) note.content = payload.content;
      note.updatedAt = new Date().toISOString();
      saveState(st);
    }
    return { notes: st.notes };
  },
  deleteNote(id: string) {
    const st = loadState();
    st.notes = st.notes.filter((n) => n.id !== id);
    saveState(st);
    return { notes: st.notes };
  },
  createTimetableEntry(payload: {
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    courseName: string;
    location: string;
  }) {
    const st = loadState();
    st.timetable.push({
      id: uid(),
      userId: st.user.id,
      ...payload,
      createdAt: new Date().toISOString(),
    });
    saveState(st);
    return { timetable: st.timetable };
  },
  deleteTimetableEntry(id: string) {
    const st = loadState();
    st.timetable = st.timetable.filter((t) => t.id !== id);
    saveState(st);
    return { timetable: st.timetable };
  },
  createExam(payload: { title: string; course: string; examDate: string; notes: string }) {
    const st = loadState();
    st.exams.push({
      id: uid(),
      userId: st.user.id,
      ...payload,
      createdAt: new Date().toISOString(),
    });
    saveState(st);
    return { exams: st.exams };
  },
  deleteExam(id: string) {
    const st = loadState();
    st.exams = st.exams.filter((e) => e.id !== id);
    saveState(st);
    return { exams: st.exams };
  },
};

// Local Solo & Multi-tab Multiplayer fallback for standalone browser mode
const soloSessions = new Map<
  string,
  {
    category: ArenaCategory;
    difficulty: ArenaDifficulty;
    questions: ArenaQuestion[];
    score: number;
    streak: number;
    correctCount: number;
    answered: Set<number>;
  }
>();

export const localArena = {
  startSoloMatch(payload: { category: ArenaCategory; difficulty: ArenaDifficulty; count: number }) {
    const questions = selectQuestions(payload.category, payload.difficulty, payload.count);
    const sessionId = uid();
    soloSessions.set(sessionId, {
      category: payload.category,
      difficulty: payload.difficulty,
      questions,
      score: 0,
      streak: 0,
      correctCount: 0,
      answered: new Set(),
    });
    return {
      sessionId,
      category: payload.category,
      difficulty: payload.difficulty,
      durationPerQuestionSec:
        payload.difficulty === 'Advanced' ? 15 : payload.difficulty === 'Intermediate' ? 18 : 22,
      questions: questions.map(
        (q): PublicArenaQuestion => ({
          id: q.id,
          category: q.category,
          difficulty: q.difficulty,
          prompt: q.prompt,
          options: q.options,
        })
      ),
    };
  },
  submitSoloAnswer(payload: {
    sessionId: string;
    questionIndex: number;
    selectedIndex: number;
    remainingSec: number;
  }) {
    const s = soloSessions.get(payload.sessionId);
    if (!s) throw new Error('Solo session not found');
    const q = s.questions[payload.questionIndex];
    const isCorrect = payload.selectedIndex === q.correctIndex;
    s.streak = isCorrect ? s.streak + 1 : 0;
    const mult = s.difficulty === 'Advanced' ? 1.4 : s.difficulty === 'Intermediate' ? 1.2 : 1;
    const pointsAwarded = isCorrect
      ? Math.round((100 + payload.remainingSec * 3 + (s.streak > 1 ? s.streak * 10 : 0)) * mult)
      : 0;
    if (!s.answered.has(payload.questionIndex)) {
      s.answered.add(payload.questionIndex);
      s.score += pointsAwarded;
      if (isCorrect) s.correctCount += 1;
    }
    return {
      isCorrect,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
      pointsAwarded,
      totalScore: s.score,
      streak: s.streak,
    };
  },
  completeSoloMatch(sessionId: string) {
    const s = soloSessions.get(sessionId);
    if (!s) throw new Error('Solo session not found');
    const st = loadState();
    st.attempts.unshift({
      id: uid(),
      mode: 'solo',
      category: s.category,
      difficulty: s.difficulty,
      score: s.score,
      correct_count: s.correctCount,
      total_questions: s.questions.length,
      created_at: new Date().toISOString(),
    });
    const earned = Math.max(10, s.correctCount * 12);
    addActivity(
      st,
      'arena',
      `Solo ${s.category} (${s.difficulty}): ${s.correctCount}/${s.questions.length} correct`,
      earned
    );
    unlockBadge(st, 'arena_contender');
    if (s.correctCount === s.questions.length && s.questions.length > 0) {
      unlockBadge(st, 'perfect_round');
    }
    saveState(st);
    return {
      score: s.score,
      correctCount: s.correctCount,
      totalQuestions: s.questions.length,
      intelligence: getLocalIntelligence(st),
    };
  },
  fetchHistory() {
    return { attempts: loadState().attempts.slice(0, 12) };
  },
};

// Local multi-tab BroadcastChannel room sync for standalone browser preview
const ROOMS_STORAGE_KEY = 'nexora_local_rooms_v1';

interface StoredLocalRoom {
  state: MultiplayerRoomState;
  questionIds: string[];
  answersByQ: Record<number, Record<string, { selectedIndex: number; isCorrect: boolean; points: number }>>;
}

function readLocalRooms(): Record<string, StoredLocalRoom> {
  try {
    return JSON.parse(localStorage.getItem(ROOMS_STORAGE_KEY) || '{}') as Record<
      string,
      StoredLocalRoom
    >;
  } catch {
    return {};
  }
}

function writeLocalRooms(rooms: Record<string, StoredLocalRoom>): void {
  try {
    localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(rooms));
  } catch {
    // ignore
  }
}

const channel =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('nexora_arena_sync') : null;

export function createLocalBrowserRoom(params: {
  userId: string;
  nickname: string;
  category: ArenaCategory;
  difficulty: ArenaDifficulty;
  questionCount: number;
  maxPlayers: number;
}): { state: MultiplayerRoomState; intelligence: DigitalIntelligenceSummary } {
  const rooms = readLocalRooms();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  const roomId = uid();
  const questions = selectQuestions(params.category, params.difficulty, params.questionCount);
  const state: MultiplayerRoomState = {
    roomId,
    code,
    hostUserId: params.userId,
    category: params.category,
    difficulty: params.difficulty,
    status: 'waiting',
    phase: 'lobby',
    maxPlayers: params.maxPlayers,
    questionCount: questions.length,
    currentQuestionIndex: -1,
    questionStartedAt: null,
    questionDurationSec: 20,
    serverNow: Date.now(),
    participants: [
      {
        userId: params.userId,
        nickname: params.nickname,
        isHost: true,
        isReady: true,
        isConnected: true,
        score: 0,
        correctCount: 0,
        hasAnsweredCurrent: false,
      },
    ],
    currentQuestion: null,
    revealData: null,
  };
  rooms[roomId] = { state, questionIds: questions.map((q) => q.id), answersByQ: {} };
  writeLocalRooms(rooms);
  channel?.postMessage({ type: 'room:state', roomId, state });

  const st = loadState();
  unlockBadge(st, 'classroom_host');
  saveState(st);
  return { state, intelligence: getLocalIntelligence(st) };
}

export function joinLocalBrowserRoom(params: {
  code: string;
  userId: string;
  nickname: string;
}): { state: MultiplayerRoomState } {
  const rooms = readLocalRooms();
  const found = Object.values(rooms).find(
    (r) => r.state.code === params.code.trim().toUpperCase() && r.state.status === 'waiting'
  );
  if (!found) {
    throw new Error('Room code not found in this browser. Create a room or check the code.');
  }
  const existing = found.state.participants.find((p) => p.userId === params.userId);
  if (!existing) {
    found.state.participants.push({
      userId: params.userId,
      nickname: params.nickname,
      isHost: false,
      isReady: false,
      isConnected: true,
      score: 0,
      correctCount: 0,
      hasAnsweredCurrent: false,
    });
  }
  found.state.serverNow = Date.now();
  writeLocalRooms(rooms);
  channel?.postMessage({ type: 'room:state', roomId: found.state.roomId, state: found.state });
  return { state: found.state };
}

export function listLocalBrowserRooms() {
  return {
    rooms: Object.values(readLocalRooms())
      .filter((r) => r.state.status === 'waiting')
      .map((r) => ({
        id: r.state.roomId,
        code: r.state.code,
        category: r.state.category,
        difficulty: r.state.difficulty,
        max_players: r.state.maxPlayers,
        question_count: r.state.questionCount,
        player_count: r.state.participants.length,
        host_nickname: r.state.participants.find((p) => p.isHost)?.nickname || 'Host',
        created_at: new Date().toISOString(),
      })),
  };
}

export function handleLocalRoomMessage(
  userId: string,
  msg: Record<string, unknown>,
  onState: (state: MultiplayerRoomState) => void,
  onLeft: () => void
): void {
  const roomId = typeof msg.roomId === 'string' ? msg.roomId : '';
  const rooms = readLocalRooms();
  const rec = rooms[roomId];
  if (!rec) return;

  const publish = () => {
    rec.state.serverNow = Date.now();
    writeLocalRooms(rooms);
    channel?.postMessage({ type: 'room:state', roomId, state: rec.state });
    onState(rec.state);
  };

  if (msg.type === 'room:subscribe') {
    onState(rec.state);
    return;
  }
  if (msg.type === 'player:ready') {
    const p = rec.state.participants.find((x) => x.userId === userId);
    if (p) p.isReady = Boolean(msg.ready);
    publish();
    return;
  }
  if (msg.type === 'player:leave') {
    rec.state.participants = rec.state.participants.filter((x) => x.userId !== userId);
    writeLocalRooms(rooms);
    channel?.postMessage({ type: 'room:state', roomId, state: rec.state });
    onLeft();
    return;
  }
  if (msg.type === 'game:start' || msg.type === 'game:next') {
    const nextIndex = msg.type === 'game:start' ? 0 : rec.state.currentQuestionIndex + 1;
    if (nextIndex >= rec.questionIds.length) {
      rec.state.status = 'finished';
      rec.state.phase = 'results';
      rec.state.currentQuestion = null;
      rec.state.revealData = null;
      publish();
      return;
    }
    const q = getQuestionById(rec.questionIds[nextIndex]);
    if (!q) return;
    rec.state.status = 'in_progress';
    rec.state.phase = 'question';
    rec.state.currentQuestionIndex = nextIndex;
    rec.state.questionStartedAt = Date.now();
    rec.state.revealData = null;
    rec.state.currentQuestion = {
      id: q.id,
      category: q.category,
      difficulty: q.difficulty,
      prompt: q.prompt,
      options: q.options,
    };
    rec.state.participants.forEach((p) => {
      p.hasAnsweredCurrent = false;
      p.lastAnswerCorrect = undefined;
      p.lastPointsAwarded = undefined;
    });
    publish();
    return;
  }
  if (msg.type === 'answer:submit') {
    const qIdx = rec.state.currentQuestionIndex;
    const q = getQuestionById(rec.questionIds[qIdx]);
    if (!q || rec.state.phase !== 'question') return;
    const selectedIndex = Number(msg.selectedIndex);
    rec.answersByQ[qIdx] = rec.answersByQ[qIdx] || {};
    if (rec.answersByQ[qIdx][userId]) return;
    const isCorrect = selectedIndex === q.correctIndex;
    const points = isCorrect ? 120 : 0;
    rec.answersByQ[qIdx][userId] = { selectedIndex, isCorrect, points };
    const p = rec.state.participants.find((x) => x.userId === userId);
    if (p) {
      p.hasAnsweredCurrent = true;
      p.score += points;
      if (isCorrect) p.correctCount += 1;
    }
    if (rec.state.participants.every((x) => x.hasAnsweredCurrent)) {
      rec.state.phase = 'reveal';
      rec.state.revealData = {
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        answeredCount: rec.state.participants.length,
      };
      rec.state.participants.forEach((x) => {
        const ans = rec.answersByQ[qIdx][x.userId];
        x.lastAnswerCorrect = ans ? ans.isCorrect : null;
        x.lastPointsAwarded = ans ? ans.points : 0;
      });
    }
    publish();
    return;
  }
  if (msg.type === 'game:rematch') {
    const qs = selectQuestions(rec.state.category, rec.state.difficulty, rec.state.questionCount);
    rec.questionIds = qs.map((q) => q.id);
    rec.answersByQ = {};
    rec.state.status = 'waiting';
    rec.state.phase = 'lobby';
    rec.state.currentQuestionIndex = -1;
    rec.state.currentQuestion = null;
    rec.state.revealData = null;
    rec.state.participants.forEach((p) => {
      p.score = 0;
      p.correctCount = 0;
      p.hasAnsweredCurrent = false;
      p.isReady = p.isHost;
    });
    publish();
  }
}

export function subscribeLocalRoomsChannel(
  roomId: string,
  onState: (state: MultiplayerRoomState) => void
): () => void {
  if (!channel) return () => {};
  const handler = (ev: MessageEvent) => {
    if (ev.data?.type === 'room:state' && ev.data?.roomId === roomId && ev.data?.state) {
      onState(ev.data.state as MultiplayerRoomState);
    }
  };
  channel.addEventListener('message', handler);
  return () => channel.removeEventListener('message', handler);
}
