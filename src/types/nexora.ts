export type ModuleId =
  | 'dashboard'
  | 'cybershield'
  | 'studenthub'
  | 'aicorner'
  | 'arena';

export type ThemeMode = 'dark' | 'light';

export type UserRole = 'student' | 'educator';

export interface UserProfile {
  id: string;
  nickname: string;
  role: UserRole;
  avatarSeed: string;
  createdAt: string;
}

export type TaskCategory = 'Academic' | 'Security' | 'Project' | 'Personal';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface StudentTask {
  id: string;
  userId: string;
  title: string;
  category: TaskCategory;
  priority: TaskPriority;
  dueDate: string | null;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
}

export interface StudentNote {
  id: string;
  userId: string;
  title: string;
  subject: string;
  content: string;
  updatedAt: string;
  createdAt: string;
}

export interface TimetableEntry {
  id: string;
  userId: string;
  dayOfWeek: number; // 0 = Monday .. 6 = Sunday
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  courseName: string;
  location: string;
  createdAt: string;
}

export interface ExamItem {
  id: string;
  userId: string;
  title: string;
  course: string;
  examDate: string; // ISO date or datetime
  notes: string;
  createdAt: string;
}

export interface SecurityActivityCompletion {
  activityKey: string;
  title: string;
  pointsEarned: number;
  completedAt: string;
}

export type ArenaCategory =
  | 'Cybersecurity'
  | 'Programming'
  | 'General Knowledge'
  | 'Technology'
  | 'True or False';

export type ArenaDifficulty = 'Foundations' | 'Intermediate' | 'Advanced';

export interface ArenaQuestion {
  id: string;
  category: ArenaCategory;
  difficulty: ArenaDifficulty;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface PublicArenaQuestion {
  id: string;
  category: ArenaCategory;
  difficulty: ArenaDifficulty;
  prompt: string;
  options: string[];
}

export type RoomPhase = 'lobby' | 'question' | 'reveal' | 'results';
export type RoomStatus = 'waiting' | 'in_progress' | 'finished' | 'expired';

export interface RoomParticipant {
  userId: string;
  nickname: string;
  isHost: boolean;
  isReady: boolean;
  isConnected: boolean;
  score: number;
  correctCount: number;
  hasAnsweredCurrent: boolean;
  lastAnswerCorrect?: boolean | null;
  lastPointsAwarded?: number;
}

export interface MultiplayerRoomState {
  roomId: string;
  code: string;
  hostUserId: string;
  category: ArenaCategory;
  difficulty: ArenaDifficulty;
  status: RoomStatus;
  phase: RoomPhase;
  maxPlayers: number;
  questionCount: number;
  currentQuestionIndex: number;
  questionStartedAt: number | null;
  questionDurationSec: number;
  serverNow: number;
  participants: RoomParticipant[];
  currentQuestion: PublicArenaQuestion | null;
  revealData: {
    correctIndex: number;
    explanation: string;
    answeredCount: number;
  } | null;
}

export interface AchievementBadge {
  badgeKey: string;
  title: string;
  description: string;
  points: number;
  unlockedAt: string | null;
}

export interface ActivityEvent {
  id: string;
  module: 'cybershield' | 'studenthub' | 'aicorner' | 'arena' | 'daily';
  action: string;
  points: number;
  isEarned: boolean;
  createdAt: string;
}

export interface DigitalIntelligenceSummary {
  totalScore: number;
  earnedPoints: number;
  baselinePoints: number;
  level: number;
  levelTitle: string;
  nextLevelThreshold: number;
  currentLevelThreshold: number;
  breakdown: {
    cybershield: number;
    studenthub: number;
    arena: number;
    daily: number;
    achievements: number;
  };
  achievements: AchievementBadge[];
  recentActivity: ActivityEvent[];
}

export interface DailyChallengeState {
  date: string;
  question: PublicArenaQuestion;
  completed: boolean;
  isCorrect: boolean | null;
  selectedIndex: number | null;
  correctIndex: number | null;
  explanation: string | null;
  pointsEarned: number;
}
