import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AchievementBadge,
  ActivityEvent,
  DigitalIntelligenceSummary,
  ExamItem,
  SecurityActivityCompletion,
  StudentNote,
  StudentTask,
  TimetableEntry,
  UserProfile,
  UserRole,
} from '../src/types/nexora.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'nexora.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    nickname TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student',
    avatar_seed TEXT NOT NULL,
    session_token_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    priority TEXT NOT NULL,
    due_date TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id, completed, due_date);

  CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    subject TEXT NOT NULL,
    content TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_notes_user ON notes(user_id, updated_at);

  CREATE TABLE IF NOT EXISTS timetable_entries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    course_name TEXT NOT NULL,
    location TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_timetable_user ON timetable_entries(user_id, day_of_week, start_time);

  CREATE TABLE IF NOT EXISTS exams (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    course TEXT NOT NULL,
    exam_date TEXT NOT NULL,
    notes TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_exams_user ON exams(user_id, exam_date);

  CREATE TABLE IF NOT EXISTS security_progress (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    activity_key TEXT NOT NULL,
    title TEXT NOT NULL,
    points_earned INTEGER NOT NULL,
    completed_at TEXT NOT NULL,
    UNIQUE(user_id, activity_key)
  );

  CREATE TABLE IF NOT EXISTS quiz_attempts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode TEXT NOT NULL,
    category TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    score INTEGER NOT NULL,
    correct_count INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user ON quiz_attempts(user_id, created_at);

  CREATE TABLE IF NOT EXISTS game_rooms (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    host_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    status TEXT NOT NULL,
    phase TEXT NOT NULL,
    max_players INTEGER NOT NULL DEFAULT 12,
    question_count INTEGER NOT NULL DEFAULT 8,
    current_question_index INTEGER NOT NULL DEFAULT -1,
    question_started_at INTEGER,
    question_duration_sec INTEGER NOT NULL DEFAULT 20,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_game_rooms_code ON game_rooms(code);

  CREATE TABLE IF NOT EXISTS room_questions (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
    question_order INTEGER NOT NULL,
    question_id TEXT NOT NULL,
    UNIQUE(room_id, question_order)
  );

  CREATE TABLE IF NOT EXISTS room_participants (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nickname TEXT NOT NULL,
    is_host INTEGER NOT NULL DEFAULT 0,
    is_ready INTEGER NOT NULL DEFAULT 0,
    is_connected INTEGER NOT NULL DEFAULT 1,
    score INTEGER NOT NULL DEFAULT 0,
    correct_count INTEGER NOT NULL DEFAULT 0,
    joined_at TEXT NOT NULL,
    UNIQUE(room_id, user_id)
  );
  CREATE INDEX IF NOT EXISTS idx_room_participants_room ON room_participants(room_id);

  CREATE TABLE IF NOT EXISTS player_answers (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question_index INTEGER NOT NULL,
    selected_index INTEGER NOT NULL,
    is_correct INTEGER NOT NULL,
    points_awarded INTEGER NOT NULL,
    answered_at INTEGER NOT NULL,
    UNIQUE(room_id, user_id, question_index)
  );

  CREATE TABLE IF NOT EXISTS achievements (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    badge_key TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    points INTEGER NOT NULL,
    unlocked_at TEXT NOT NULL,
    UNIQUE(user_id, badge_key)
  );

  CREATE TABLE IF NOT EXISTS activity_log (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    module TEXT NOT NULL,
    action TEXT NOT NULL,
    points INTEGER NOT NULL,
    is_earned INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_log(user_id, created_at);

  CREATE TABLE IF NOT EXISTS daily_challenges (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    challenge_date TEXT NOT NULL,
    question_id TEXT NOT NULL,
    selected_index INTEGER,
    is_correct INTEGER,
    points_earned INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT NOT NULL,
    UNIQUE(user_id, challenge_date)
  );
`);

export interface BadgeDefinition {
  badgeKey: string;
  title: string;
  description: string;
  points: number;
}

export const BADGE_CATALOG: BadgeDefinition[] = [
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

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createAnonymousUser(nickname?: string, role: UserRole = 'student'): {
  user: UserProfile;
  sessionToken: string;
} {
  const id = crypto.randomUUID();
  const sessionToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(sessionToken);
  const now = new Date().toISOString();
  const cleanNickname =
    nickname && nickname.trim().length >= 2
      ? nickname.trim().slice(0, 28)
      : `Scholar-${id.slice(0, 4).toUpperCase()}`;
  const avatarSeed = `nx-${id.slice(0, 6)}`;

  db.prepare(
    `INSERT INTO users (id, nickname, role, avatar_seed, session_token_hash, created_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, cleanNickname, role, avatarSeed, tokenHash, now, now);

  // Seed helpful starter academic notes/task only? No—keep student tasks clean or optionally empty with clear empty states,
  // and let's log zero baseline activity so earned points are strictly real!
  return {
    user: {
      id,
      nickname: cleanNickname,
      role,
      avatarSeed,
      createdAt: now,
    },
    sessionToken,
  };
}

export function getUserByToken(token: string): UserProfile | null {
  if (!token || typeof token !== 'string') return null;
  const tokenHash = hashSessionToken(token);
  const row = db
    .prepare(
      `SELECT id, nickname, role, avatar_seed, created_at FROM users WHERE session_token_hash = ?`
    )
    .get(tokenHash) as
    | {
        id: string;
        nickname: string;
        role: UserRole;
        avatar_seed: string;
        created_at: string;
      }
    | undefined;

  if (!row) return null;

  db.prepare(`UPDATE users SET last_seen_at = ? WHERE id = ?`).run(
    new Date().toISOString(),
    row.id
  );

  return {
    id: row.id,
    nickname: row.nickname,
    role: row.role,
    avatarSeed: row.avatar_seed,
    createdAt: row.created_at,
  };
}

export function updateUserProfile(
  userId: string,
  nickname: string,
  role?: UserRole
): UserProfile {
  const clean = nickname.trim().slice(0, 28);
  if (role) {
    db.prepare(`UPDATE users SET nickname = ?, role = ?, last_seen_at = ? WHERE id = ?`).run(
      clean,
      role,
      new Date().toISOString(),
      userId
    );
  } else {
    db.prepare(`UPDATE users SET nickname = ?, last_seen_at = ? WHERE id = ?`).run(
      clean,
      new Date().toISOString(),
      userId
    );
  }
  const row = db
    .prepare(`SELECT id, nickname, role, avatar_seed, created_at FROM users WHERE id = ?`)
    .get(userId) as {
    id: string;
    nickname: string;
    role: UserRole;
    avatar_seed: string;
    created_at: string;
  };
  return {
    id: row.id,
    nickname: row.nickname,
    role: row.role,
    avatarSeed: row.avatar_seed,
    createdAt: row.created_at,
  };
}

export function logActivity(
  userId: string,
  module: 'cybershield' | 'studenthub' | 'aicorner' | 'arena' | 'daily',
  action: string,
  points: number,
  isEarned = true
): void {
  db.prepare(
    `INSERT INTO activity_log (id, user_id, module, action, points, is_earned, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), userId, module, action, points, isEarned ? 1 : 0, new Date().toISOString());
}

export function unlockAchievement(userId: string, badgeKey: string): AchievementBadge | null {
  const def = BADGE_CATALOG.find((b) => b.badgeKey === badgeKey);
  if (!def) return null;

  const existing = db
    .prepare(`SELECT id FROM achievements WHERE user_id = ? AND badge_key = ?`)
    .get(userId, badgeKey);
  if (existing) return null;

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO achievements (id, user_id, badge_key, title, description, points, unlocked_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), userId, def.badgeKey, def.title, def.description, def.points, now);

  logActivity(userId, 'arena', `Unlocked badge: ${def.title}`, def.points, true);

  return {
    badgeKey: def.badgeKey,
    title: def.title,
    description: def.description,
    points: def.points,
    unlockedAt: now,
  };
}

export function getDigitalIntelligenceSummary(userId: string): DigitalIntelligenceSummary {
  const cyberRow = db
    .prepare(`SELECT COALESCE(SUM(points_earned), 0) AS total FROM security_progress WHERE user_id = ?`)
    .get(userId) as { total: number };

  const taskPointsRow = db
    .prepare(
      `SELECT COALESCE(SUM(points), 0) AS total FROM activity_log WHERE user_id = ? AND module = 'studenthub' AND is_earned = 1`
    )
    .get(userId) as { total: number };

  const arenaRow = db
    .prepare(
      `SELECT COALESCE(SUM(points), 0) AS total FROM activity_log WHERE user_id = ? AND module = 'arena' AND is_earned = 1`
    )
    .get(userId) as { total: number };

  const dailyRow = db
    .prepare(`SELECT COALESCE(SUM(points_earned), 0) AS total FROM daily_challenges WHERE user_id = ?`)
    .get(userId) as { total: number };

  const achievementRows = db
    .prepare(`SELECT badge_key, title, description, points, unlocked_at FROM achievements WHERE user_id = ?`)
    .all(userId) as Array<{
    badge_key: string;
    title: string;
    description: string;
    points: number;
    unlocked_at: string;
  }>;

  const unlockedMap = new Map(achievementRows.map((a) => [a.badge_key, a]));
  const achievementPoints = achievementRows.reduce((sum, a) => sum + a.points, 0);

  // Note: arenaRow already includes achievement unlock entries if logged under 'arena',
  // so let's separate pure arena gameplay points cleanly from achievement bonus points:
  const pureArenaRow = db
    .prepare(
      `SELECT COALESCE(SUM(points), 0) AS total FROM activity_log
       WHERE user_id = ? AND module = 'arena' AND is_earned = 1 AND action NOT LIKE 'Unlocked badge:%'`
    )
    .get(userId) as { total: number };

  const breakdown = {
    cybershield: cyberRow.total,
    studenthub: taskPointsRow.total,
    arena: pureArenaRow.total,
    daily: dailyRow.total,
    achievements: achievementPoints,
  };

  const earnedPoints =
    breakdown.cybershield +
    breakdown.studenthub +
    breakdown.arena +
    breakdown.daily +
    breakdown.achievements;

  const baselinePoints = 0; // Explicitly zero baseline so all displayed score is 100% earned
  const totalScore = baselinePoints + earnedPoints;

  const levels = [
    { level: 1, title: 'Observer', min: 0, max: 100 },
    { level: 2, title: 'Analyst', min: 100, max: 250 },
    { level: 3, title: 'Practitioner', min: 250, max: 500 },
    { level: 4, title: 'Sentinel', min: 500, max: 900 },
    { level: 5, title: 'Architect', min: 900, max: 1500 },
  ];

  let current = levels[0];
  for (const lvl of levels) {
    if (totalScore >= lvl.min) current = lvl;
  }

  const achievements: AchievementBadge[] = BADGE_CATALOG.map((def) => {
    const unlocked = unlockedMap.get(def.badgeKey);
    return {
      badgeKey: def.badgeKey,
      title: def.title,
      description: def.description,
      points: def.points,
      unlockedAt: unlocked ? unlocked.unlocked_at : null,
    };
  });

  const activityRows = db
    .prepare(
      `SELECT id, module, action, points, is_earned, created_at
       FROM activity_log WHERE user_id = ?
       ORDER BY created_at DESC LIMIT 15`
    )
    .all(userId) as Array<{
    id: string;
    module: ActivityEvent['module'];
    action: string;
    points: number;
    is_earned: number;
    created_at: string;
  }>;

  const recentActivity: ActivityEvent[] = activityRows.map((r) => ({
    id: r.id,
    module: r.module,
    action: r.action,
    points: r.points,
    isEarned: r.is_earned === 1,
    createdAt: r.created_at,
  }));

  return {
    totalScore,
    earnedPoints,
    baselinePoints,
    level: current.level,
    levelTitle: current.title,
    currentLevelThreshold: current.min,
    nextLevelThreshold: current.max,
    breakdown,
    achievements,
    recentActivity,
  };
}

// ==================== STUDENTHUB DATA ACCESS ====================

export function listTasks(userId: string): StudentTask[] {
  const rows = db
    .prepare(
      `SELECT id, user_id, title, category, priority, due_date, completed, completed_at, created_at
       FROM tasks WHERE user_id = ? ORDER BY completed ASC, due_date IS NULL, due_date ASC, created_at DESC`
    )
    .all(userId) as Array<{
    id: string;
    user_id: string;
    title: string;
    category: StudentTask['category'];
    priority: StudentTask['priority'];
    due_date: string | null;
    completed: number;
    completed_at: string | null;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    title: r.title,
    category: r.category,
    priority: r.priority,
    dueDate: r.due_date,
    completed: r.completed === 1,
    completedAt: r.completed_at,
    createdAt: r.created_at,
  }));
}

export function listNotes(userId: string): StudentNote[] {
  const rows = db
    .prepare(
      `SELECT id, user_id, title, subject, content, updated_at, created_at
       FROM notes WHERE user_id = ? ORDER BY updated_at DESC`
    )
    .all(userId) as Array<{
    id: string;
    user_id: string;
    title: string;
    subject: string;
    content: string;
    updated_at: string;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    title: r.title,
    subject: r.subject,
    content: r.content,
    updatedAt: r.updated_at,
    createdAt: r.created_at,
  }));
}

export function listTimetable(userId: string): TimetableEntry[] {
  const rows = db
    .prepare(
      `SELECT id, user_id, day_of_week, start_time, end_time, course_name, location, created_at
       FROM timetable_entries WHERE user_id = ? ORDER BY day_of_week ASC, start_time ASC`
    )
    .all(userId) as Array<{
    id: string;
    user_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    course_name: string;
    location: string;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    dayOfWeek: r.day_of_week,
    startTime: r.start_time,
    endTime: r.end_time,
    courseName: r.course_name,
    location: r.location,
    createdAt: r.created_at,
  }));
}

export function listExams(userId: string): ExamItem[] {
  const rows = db
    .prepare(
      `SELECT id, user_id, title, course, exam_date, notes, created_at
       FROM exams WHERE user_id = ? ORDER BY exam_date ASC`
    )
    .all(userId) as Array<{
    id: string;
    user_id: string;
    title: string;
    course: string;
    exam_date: string;
    notes: string;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    title: r.title,
    course: r.course,
    examDate: r.exam_date,
    notes: r.notes,
    createdAt: r.created_at,
  }));
}

export function listSecurityProgress(userId: string): SecurityActivityCompletion[] {
  const rows = db
    .prepare(
      `SELECT activity_key, title, points_earned, completed_at
       FROM security_progress WHERE user_id = ? ORDER BY completed_at DESC`
    )
    .all(userId) as Array<{
    activity_key: string;
    title: string;
    points_earned: number;
    completed_at: string;
  }>;

  return rows.map((r) => ({
    activityKey: r.activity_key,
    title: r.title,
    pointsEarned: r.points_earned,
    completedAt: r.completed_at,
  }));
}
