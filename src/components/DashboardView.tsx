import { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckSquare,
  Download,
  ShieldCheck,
  Sparkles,
  Square,
  Swords,
} from 'lucide-react';
import { isStandaloneBrowser } from '../services/api';
import type {
  DailyChallengeState,
  DigitalIntelligenceSummary,
  ExamItem,
  ModuleId,
  SecurityActivityCompletion,
  StudentTask,
  UserProfile,
} from '../types/nexora';

interface DashboardViewProps {
  user: UserProfile;
  intelligence: DigitalIntelligenceSummary;
  tasks: StudentTask[];
  exams: ExamItem[];
  securityProgress: SecurityActivityCompletion[];
  dailyChallenge: DailyChallengeState;
  onNavigate: (module: ModuleId) => void;
  onToggleTask: (taskId: string, completed: boolean) => Promise<void>;
  onAnswerDaily: (selectedIndex: number) => Promise<void>;
  onOpenProfile: () => void;
}

export function DashboardView({
  user,
  intelligence,
  tasks,
  exams,
  securityProgress,
  dailyChallenge,
  onNavigate,
  onToggleTask,
  onAnswerDaily,
  onOpenProfile,
}: DashboardViewProps) {
  const [submittingDaily, setSubmittingDaily] = useState(false);

  const activeTasks = tasks.filter((t) => !t.completed);
  const completedTasks = tasks.filter((t) => t.completed);
  const upcomingExams = exams.filter((e) => new Date(e.examDate).getTime() >= Date.now() - 86400000);
  const unlockedBadges = intelligence.achievements.filter((a) => Boolean(a.unlockedAt));

  const levelSpan = Math.max(1, intelligence.nextLevelThreshold - intelligence.currentLevelThreshold);
  const levelProgress = Math.min(
    100,
    Math.max(
      0,
      Math.round(((intelligence.totalScore - intelligence.currentLevelThreshold) / levelSpan) * 100)
    )
  );

  const handleDailySelect = async (idx: number) => {
    if (dailyChallenge.completed || submittingDaily) return;
    setSubmittingDaily(true);
    try {
      await onAnswerDaily(idx);
    } finally {
      setSubmittingDaily(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Welcome & Digital Intelligence Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
              NEXORA Workspace · {user.role === 'educator' ? 'Educator View' : 'Student View'} ·{' '}
              {new Date().toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              })}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#28212C] dark:text-[#F2ECF3]">
              Welcome back, {user.nickname}.
            </h1>
            <p className="text-sm text-[#766C79] dark:text-[#ABA0B2] max-w-xl leading-relaxed">
              Learn Together. Grow Together. Inspect security risks in CyberShield, organize coursework
              in StudentHub, study with structured tools, or challenge classmates live.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3">
              {!isStandaloneBrowser() && (
                <a
                  href="/api/export-project"
                  download="nexora-project.zip"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Project (.zip)</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => onNavigate('arena')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#DCD2DC] dark:border-[#3B3245] hover:border-[#72516F] text-[#28212C] dark:text-[#E9DDE8] rounded-sm transition-colors whitespace-nowrap"
              >
                <span>Enter Challenge Arena</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#DCD2DC] dark:border-[#3B3245]">
            <div>
              <div className="text-xs text-[#766C79] dark:text-[#ABA0B2]">Open Tasks</div>
              <div className="font-mono text-xl font-semibold text-[#28212C] dark:text-[#F2ECF3] mt-0.5">
                {activeTasks.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#766C79] dark:text-[#ABA0B2]">Security Labs</div>
              <div className="font-mono text-xl font-semibold text-[#28212C] dark:text-[#F2ECF3] mt-0.5">
                {securityProgress.length}/5
              </div>
            </div>
            <div>
              <div className="text-xs text-[#766C79] dark:text-[#ABA0B2]">Badges Earned</div>
              <div className="font-mono text-xl font-semibold text-[#28212C] dark:text-[#F2ECF3] mt-0.5">
                {unlockedBadges.length}/{intelligence.achievements.length}
              </div>
            </div>
          </div>
        </div>

        {/* Digital Intelligence Score Card */}
        <div className="lg:col-span-5 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                Digital Intelligence Score
              </div>
              <div className="flex items-baseline gap-2.5 mt-1">
                <span className="font-mono text-3xl font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                  {intelligence.totalScore}
                </span>
                <span className="text-xs font-mono text-[#72516F] dark:text-[#D99AB5]">
                  Level {intelligence.level} · {intelligence.levelTitle}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenProfile}
              className="px-3 py-1.5 text-xs font-medium border border-[#DCD2DC] dark:border-[#3B3245] hover:border-[#72516F] dark:hover:border-[#D99AB5] text-[#28212C] dark:text-[#E9DDE8] rounded-sm transition-colors whitespace-nowrap"
            >
              View Breakdown
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
              <span>Progress to Level {intelligence.level + 1}</span>
              <span>
                {intelligence.totalScore} / {intelligence.nextLevelThreshold} pts
              </span>
            </div>
            <div className="h-2 w-full bg-[#EFE9EF] dark:bg-[#17141D] rounded-sm overflow-hidden">
              <div
                className="h-full bg-[#72516F] dark:bg-[#D99AB5] transition-all duration-200"
                style={{ width: `${levelProgress}%` }}
              />
            </div>
            <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
              100% earned from completed tasks, security labs, quizzes, and challenges (0 baseline).
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-3 border-t border-[#DCD2DC] dark:border-[#3B3245] text-xs">
            <div>
              <span className="block text-[#766C79] dark:text-[#ABA0B2] truncate">Security</span>
              <span className="font-mono font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                {intelligence.breakdown.cybershield}
              </span>
            </div>
            <div>
              <span className="block text-[#766C79] dark:text-[#ABA0B2] truncate">Tasks</span>
              <span className="font-mono font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                {intelligence.breakdown.studenthub}
              </span>
            </div>
            <div>
              <span className="block text-[#766C79] dark:text-[#ABA0B2] truncate">Arena</span>
              <span className="font-mono font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                {intelligence.breakdown.arena}
              </span>
            </div>
            <div>
              <span className="block text-[#766C79] dark:text-[#ABA0B2] truncate">Badges</span>
              <span className="font-mono font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                {intelligence.breakdown.achievements}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Access to All 4 Modules */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
            Core Modules
          </h2>
          <span className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
            Select a workspace to begin
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            {
              id: 'cybershield' as ModuleId,
              title: 'CyberShield',
              meta: 'Security Center · 4 Tools',
              desc: 'Test password entropy locally, inspect phishing signals, and audit URLs safely.',
              icon: ShieldCheck,
              action: 'Open CyberShield',
            },
            {
              id: 'studenthub' as ModuleId,
              title: 'StudentHub',
              meta: `${activeTasks.length} Active · ${upcomingExams.length} Exams`,
              desc: 'Private tasks, weekly timetable, structured study notes, and exam countdowns.',
              icon: BookOpen,
              action: 'Open StudentHub',
            },
            {
              id: 'aicorner' as ModuleId,
              title: 'AI Corner',
              meta: 'Rule-Based Study Lab',
              desc: 'Summarize readings, generate recall quizzes, and view data-driven study guidance.',
              icon: Sparkles,
              action: 'Open AI Corner',
            },
            {
              id: 'arena' as ModuleId,
              title: 'Challenge Arena',
              meta: 'Solo & Live Multiplayer',
              desc: 'Compete in timed quizzes or host real-time classroom rooms with a 6-character code.',
              icon: Swords,
              action: 'Enter Arena',
            },
          ].map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigate(mod.id)}
                className="text-left bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] hover:border-[#72516F] dark:hover:border-[#D99AB5] rounded-sm p-5 flex flex-col justify-between gap-4 transition-colors group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Icon className="w-5 h-5 text-[#72516F] dark:text-[#D99AB5]" />
                    <span className="text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
                      {mod.meta}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                    {mod.title}
                  </h3>
                  <p className="text-xs text-[#766C79] dark:text-[#ABA0B2] leading-relaxed">
                    {mod.desc}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#72516F] dark:text-[#D99AB5]">
                  <span>{mod.action}</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Daily Challenge + Today's Tasks & Upcoming Deadlines */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daily Challenge */}
        <div className="lg:col-span-6 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
                Daily Challenge · {dailyChallenge.date} · {dailyChallenge.question.category}
              </div>
              <h2 className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3] mt-0.5">
                Today’s Intelligence Prompt
              </h2>
            </div>
            <span className="font-mono text-xs text-[#72516F] dark:text-[#D99AB5] whitespace-nowrap">
              {dailyChallenge.completed ? `+${dailyChallenge.pointsEarned} pts earned` : '+30 pts'}
            </span>
          </div>

          <p className="text-sm font-medium text-[#28212C] dark:text-[#F2ECF3] leading-relaxed">
            {dailyChallenge.question.prompt}
          </p>

          <div className="space-y-2">
            {dailyChallenge.question.options.map((opt, idx) => {
              const isSelected = dailyChallenge.selectedIndex === idx;
              const isCorrectChoice = dailyChallenge.correctIndex === idx;
              let stateClass =
                'bg-[#F8F5F8] dark:bg-[#17141D] border-[#DCD2DC] dark:border-[#3B3245] hover:border-[#72516F] dark:hover:border-[#D99AB5] text-[#28212C] dark:text-[#E9DDE8]';

              if (dailyChallenge.completed) {
                if (isCorrectChoice) {
                  stateClass =
                    'bg-emerald-500/10 border-emerald-600 dark:border-emerald-400 text-[#28212C] dark:text-[#F2ECF3]';
                } else if (isSelected && !isCorrectChoice) {
                  stateClass =
                    'bg-red-500/10 border-red-600 dark:border-red-400 text-[#28212C] dark:text-[#F2ECF3]';
                } else {
                  stateClass =
                    'bg-[#F8F5F8] dark:bg-[#17141D] border-[#DCD2DC] dark:border-[#3B3245] opacity-60 text-[#766C79] dark:text-[#ABA0B2]';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={dailyChallenge.completed || submittingDaily}
                  onClick={() => handleDailySelect(idx)}
                  className={`w-full text-left px-4 py-2.5 text-xs sm:text-sm border rounded-sm transition-colors flex items-center gap-3 ${stateClass}`}
                >
                  <span className="font-mono text-xs text-[#766C79] dark:text-[#ABA0B2] shrink-0">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          {dailyChallenge.completed && dailyChallenge.explanation && (
            <div className="p-3.5 bg-[#EFE9EF] dark:bg-[#1F1A26] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-xs text-[#28212C] dark:text-[#E9DDE8] leading-relaxed">
              <span className="font-semibold">
                {dailyChallenge.isCorrect ? 'Correct. ' : 'Not quite. '}
              </span>
              {dailyChallenge.explanation}
            </div>
          )}
        </div>

        {/* Today's Tasks & Upcoming Deadlines */}
        <div className="lg:col-span-6 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                Today’s Tasks & Deadlines
              </h2>
              <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                {completedTasks.length} completed · {activeTasks.length} remaining
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('studenthub')}
              className="px-3 py-1.5 text-xs font-medium border border-[#DCD2DC] dark:border-[#3B3245] hover:border-[#72516F] text-[#28212C] dark:text-[#E9DDE8] rounded-sm transition-colors whitespace-nowrap"
            >
              Manage All
            </button>
          </div>

          {activeTasks.length === 0 ? (
            <div className="p-5 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm space-y-2">
              <p className="text-sm font-medium text-[#28212C] dark:text-[#F2ECF3]">
                No pending study tasks yet.
              </p>
              <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                Add assignments, lab deadlines, or security checklists in StudentHub to earn points as
                you complete them.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('studenthub')}
                className="mt-1 px-3 py-1.5 text-xs font-semibold bg-[#72516F] text-white rounded-sm hover:bg-[#5E415B] transition-colors"
              >
                Create First Task
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#DCD2DC] dark:divide-[#3B3245] border-y border-[#DCD2DC] dark:border-[#3B3245]">
              {activeTasks.slice(0, 4).map((task) => (
                <div key={task.id} className="py-2.5 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id, true)}
                    className="flex items-center gap-3 text-left min-w-0 flex-1 group"
                  >
                    <Square className="w-4 h-4 text-[#72516F] dark:text-[#D99AB5] shrink-0" />
                    <span className="text-sm text-[#28212C] dark:text-[#F2ECF3] truncate group-hover:underline">
                      {task.title}
                    </span>
                  </button>
                  <div className="text-xs font-mono text-[#766C79] dark:text-[#ABA0B2] shrink-0 whitespace-nowrap">
                    {task.category} · {task.priority}
                    {task.dueDate ? ` · ${task.dueDate}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Upcoming Exam Countdown Strip */}
          <div className="pt-1 space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-[#766C79] dark:text-[#ABA0B2]">
              <CalendarClock className="w-3.5 h-3.5" />
              <span>Upcoming Exams</span>
            </div>
            {upcomingExams.length === 0 ? (
              <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                No exams scheduled. Add exam dates in StudentHub to track live countdowns.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {upcomingExams.slice(0, 2).map((exam) => {
                  const days = Math.max(
                    0,
                    Math.ceil(
                      (new Date(exam.examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
                    )
                  );
                  return (
                    <div
                      key={exam.id}
                      className="p-3 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#28212C] dark:text-[#F2ECF3] truncate">
                          {exam.title}
                        </div>
                        <div className="text-[11px] text-[#766C79] dark:text-[#ABA0B2] truncate">
                          {exam.course}
                        </div>
                      </div>
                      <div className="font-mono text-xs font-semibold text-[#72516F] dark:text-[#D99AB5] shrink-0">
                        {days}d left
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Recent Achievements & Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
              Achievements
            </h2>
            <button
              type="button"
              onClick={onOpenProfile}
              className="text-xs font-medium text-[#72516F] dark:text-[#D99AB5] hover:underline"
            >
              All Badges ({unlockedBadges.length}/{intelligence.achievements.length})
            </button>
          </div>

          {unlockedBadges.length === 0 ? (
            <div className="p-4 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-xs text-[#766C79] dark:text-[#ABA0B2]">
              No achievements unlocked yet. Complete a CyberShield lab, finish a StudentHub task, or
              play a Challenge Arena match to earn your first badge.
            </div>
          ) : (
            <div className="space-y-2.5">
              {unlockedBadges.slice(0, 4).map((b) => (
                <div
                  key={b.badgeKey}
                  className="p-3 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Award className="w-4 h-4 text-[#72516F] dark:text-[#D99AB5] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#28212C] dark:text-[#F2ECF3] truncate">
                        {b.title}
                      </div>
                      <div className="text-[11px] text-[#766C79] dark:text-[#ABA0B2] truncate">
                        {b.description}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#72516F] dark:text-[#D99AB5] shrink-0">
                    +{b.points}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
              Recent Activity Log
            </h2>
            <span className="text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
              Verified Actions
            </span>
          </div>

          {intelligence.recentActivity.length === 0 ? (
            <div className="p-4 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-xs text-[#766C79] dark:text-[#ABA0B2]">
              Your activity feed is empty. Actions across CyberShield, StudentHub, and Challenge
              Arena appear here with exact earned points.
            </div>
          ) : (
            <div className="divide-y divide-[#DCD2DC] dark:divide-[#3B3245] border-y border-[#DCD2DC] dark:border-[#3B3245]">
              {intelligence.recentActivity.slice(0, 6).map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm text-[#28212C] dark:text-[#F2ECF3] truncate">
                      {item.action}
                    </div>
                    <div className="text-[11px] font-mono text-[#766C79] dark:text-[#ABA0B2]">
                      {item.module} · {new Date(item.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#72516F] dark:text-[#D99AB5] shrink-0">
                    +{item.points} pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
