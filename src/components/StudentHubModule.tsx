import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckSquare,
  Clock,
  Edit3,
  FileText,
  Plus,
  Search,
  Square,
  Trash2,
} from 'lucide-react';
import type {
  ExamItem,
  StudentNote,
  StudentTask,
  TaskCategory,
  TaskPriority,
  TimetableEntry,
} from '../types/nexora';

interface StudentHubModuleProps {
  tasks: StudentTask[];
  notes: StudentNote[];
  timetable: TimetableEntry[];
  exams: ExamItem[];
  onCreateTask: (payload: {
    title: string;
    category: TaskCategory;
    priority: TaskPriority;
    dueDate: string | null;
  }) => Promise<void>;
  onUpdateTask: (
    id: string,
    payload: Partial<{
      title: string;
      category: TaskCategory;
      priority: TaskPriority;
      dueDate: string | null;
      completed: boolean;
    }>
  ) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onCreateNote: (payload: { title: string; subject: string; content: string }) => Promise<string>;
  onUpdateNote: (
    id: string,
    payload: Partial<{ title: string; subject: string; content: string }>
  ) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onCreateTimetable: (payload: {
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    courseName: string;
    location: string;
  }) => Promise<void>;
  onDeleteTimetable: (id: string) => Promise<void>;
  onCreateExam: (payload: {
    title: string;
    course: string;
    examDate: string;
    notes: string;
  }) => Promise<void>;
  onDeleteExam: (id: string) => Promise<void>;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function StudentHubModule({
  tasks,
  notes,
  timetable,
  exams,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onCreateTimetable,
  onDeleteTimetable,
  onCreateExam,
  onDeleteExam,
}: StudentHubModuleProps) {
  const [section, setSection] = useState<'tasks' | 'timetable' | 'notes' | 'exams'>('tasks');

  // Task form & filter state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCategory, setTaskCategory] = useState<TaskCategory>('Academic');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskDue, setTaskDue] = useState('');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskFilter, setTaskFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | TaskCategory>('All');
  const [taskSearch, setTaskSearch] = useState('');

  // Note state
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(notes[0]?.id || null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteSubject, setNoteSubject] = useState('Computer Science');
  const [noteContent, setNoteContent] = useState('');
  const [isCreatingNewNote, setIsCreatingNewNote] = useState(notes.length === 0);
  const [noteSearch, setNoteSearch] = useState('');

  // Timetable state
  const [ttDay, setTtDay] = useState(0);
  const [ttStart, setTtStart] = useState('09:00');
  const [ttEnd, setTtEnd] = useState('10:30');
  const [ttCourse, setTtCourse] = useState('');
  const [ttLocation, setTtLocation] = useState('');

  // Exam state
  const [examTitle, setExamTitle] = useState('');
  const [examCourse, setExamCourse] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examNotes, setExamNotes] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const completedTasks = tasks.filter((t) => t.completed).length;
  const completionRate = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (taskFilter === 'active' && t.completed) return false;
      if (taskFilter === 'completed' && !t.completed) return false;
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (taskSearch.trim() && !t.title.toLowerCase().includes(taskSearch.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [tasks, taskFilter, categoryFilter, taskSearch]);

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.subject.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
    );
  }, [notes, noteSearch]);

  const handleTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setBusy(true);
    setError(null);
    try {
      if (editingTaskId) {
        await onUpdateTask(editingTaskId, {
          title: taskTitle.trim(),
          category: taskCategory,
          priority: taskPriority,
          dueDate: taskDue || null,
        });
        setEditingTaskId(null);
      } else {
        await onCreateTask({
          title: taskTitle.trim(),
          category: taskCategory,
          priority: taskPriority,
          dueDate: taskDue || null,
        });
      }
      setTaskTitle('');
      setTaskDue('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setBusy(false);
    }
  };

  const startEditTask = (t: StudentTask) => {
    setEditingTaskId(t.id);
    setTaskTitle(t.title);
    setTaskCategory(t.category);
    setTaskPriority(t.priority);
    setTaskDue(t.dueDate || '');
  };

  const selectNote = (n: StudentNote) => {
    setIsCreatingNewNote(false);
    setSelectedNoteId(n.id);
    setNoteTitle(n.title);
    setNoteSubject(n.subject);
    setNoteContent(n.content);
  };

  const startNewNote = () => {
    setIsCreatingNewNote(true);
    setSelectedNoteId(null);
    setNoteTitle('');
    setNoteSubject('General');
    setNoteContent('');
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    setBusy(true);
    setError(null);
    try {
      if (isCreatingNewNote || !selectedNoteId) {
        const createdId = await onCreateNote({
          title: noteTitle.trim(),
          subject: noteSubject.trim() || 'General',
          content: noteContent,
        });
        setIsCreatingNewNote(false);
        setSelectedNoteId(createdId);
      } else {
        await onUpdateNote(selectedNoteId, {
          title: noteTitle.trim(),
          subject: noteSubject.trim() || 'General',
          content: noteContent,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save note.');
    } finally {
      setBusy(false);
    }
  };

  const handleTimetableSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ttCourse.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onCreateTimetable({
        dayOfWeek: ttDay,
        startTime: ttStart,
        endTime: ttEnd,
        courseName: ttCourse.trim(),
        location: ttLocation.trim(),
      });
      setTtCourse('');
      setTtLocation('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add timetable block.');
    } finally {
      setBusy(false);
    }
  };

  const handleExamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim() || !examCourse.trim() || !examDate) return;
    setBusy(true);
    setError(null);
    try {
      await onCreateExam({
        title: examTitle.trim(),
        course: examCourse.trim(),
        examDate,
        notes: examNotes.trim(),
      });
      setExamTitle('');
      setExamCourse('');
      setExamDate('');
      setExamNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to schedule exam.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Progress Overview */}
      <div className="bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
            Module 02 · Private Productivity Workspace
          </div>
          <h1 className="font-display text-2xl font-bold text-[#28212C] dark:text-[#F2ECF3]">
            StudentHub
          </h1>
          <p className="text-sm text-[#766C79] dark:text-[#ABA0B2]">
            All tasks, timetable blocks, notes, and exam countdowns are scoped privately to your
            profile.
          </p>
        </div>

        <div className="grid grid-cols-4 gap-3 shrink-0">
          {[
            { label: 'Completion', value: `${completionRate}%` },
            { label: 'Open Tasks', value: String(tasks.length - completedTasks) },
            { label: 'Notes', value: String(notes.length) },
            { label: 'Exams', value: String(exams.length) },
          ].map((stat) => (
            <div
              key={stat.label}
              className="px-3.5 py-2.5 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
            >
              <div className="text-[11px] text-[#766C79] dark:text-[#ABA0B2]">{stat.label}</div>
              <div className="font-mono text-base font-semibold text-[#28212C] dark:text-[#F2ECF3] mt-0.5">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 bg-[#EFE9EF] dark:bg-[#1F1A26] p-1.5 border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm">
        {[
          { id: 'tasks' as const, label: 'Tasks & Deadlines', icon: CheckSquare },
          { id: 'timetable' as const, label: 'Weekly Timetable', icon: Calendar },
          { id: 'notes' as const, label: 'Notes Manager', icon: FileText },
          { id: 'exams' as const, label: 'Exam Countdowns', icon: Clock },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#72516F] text-white'
                  : 'text-[#28212C] dark:text-[#E9DDE8] hover:bg-white/60 dark:hover:bg-[#28212F]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-600/40 rounded-sm text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* SECTION 1: TASKS */}
      {section === 'tasks' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleTaskSubmit}
            className="lg:col-span-4 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                {editingTaskId ? 'Edit Task' : 'New Study Task'}
              </h2>
              {editingTaskId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTaskId(null);
                    setTaskTitle('');
                    setTaskDue('');
                  }}
                  className="text-xs text-[#766C79] hover:underline"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#28212C] dark:text-[#E9DDE8]">
                Task Title
              </label>
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                required
                placeholder="e.g. Complete TLS handshake lab report"
                className="w-full px-3 py-2 text-sm bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-[#28212C] dark:text-[#F2ECF3] focus:outline-none focus:border-[#72516F]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#28212C] dark:text-[#E9DDE8] mb-1">
                  Category
                </label>
                <select
                  value={taskCategory}
                  onChange={(e) => setTaskCategory(e.target.value as TaskCategory)}
                  className="w-full px-2.5 py-2 text-xs bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-[#28212C] dark:text-[#F2ECF3]"
                >
                  <option value="Academic">Academic</option>
                  <option value="Security">Security</option>
                  <option value="Project">Project</option>
                  <option value="Personal">Personal</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#28212C] dark:text-[#E9DDE8] mb-1">
                  Priority
                </label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                  className="w-full px-2.5 py-2 text-xs bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-[#28212C] dark:text-[#F2ECF3]"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#28212C] dark:text-[#E9DDE8] mb-1">
                Deadline (Optional)
              </label>
              <input
                type="date"
                value={taskDue}
                onChange={(e) => setTaskDue(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-[#28212C] dark:text-[#F2ECF3]"
              />
            </div>

            <button
              type="submit"
              disabled={busy || !taskTitle.trim()}
              className="w-full px-4 py-2 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm transition-colors disabled:opacity-50"
            >
              {editingTaskId ? 'Update Task' : 'Add Task'}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-5 space-y-4">
            {/* Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {(['all', 'active', 'completed'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setTaskFilter(status)}
                    className={`px-3 py-1.5 text-xs font-medium capitalize rounded-sm border transition-colors ${
                      taskFilter === status
                        ? 'bg-[#72516F] text-white border-[#72516F]'
                        : 'bg-[#F8F5F8] dark:bg-[#17141D] text-[#28212C] dark:text-[#E9DDE8] border-[#DCD2DC] dark:border-[#3B3245]'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'All' | TaskCategory)}
                  className="px-2.5 py-1.5 text-xs bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-[#28212C] dark:text-[#F2ECF3]"
                >
                  <option value="All">All Categories</option>
                  <option value="Academic">Academic</option>
                  <option value="Security">Security</option>
                  <option value="Project">Project</option>
                  <option value="Personal">Personal</option>
                </select>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#766C79] absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={taskSearch}
                    onChange={(e) => setTaskSearch(e.target.value)}
                    placeholder="Search tasks..."
                    className="pl-8 pr-3 py-1.5 text-xs bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-[#28212C] dark:text-[#F2ECF3]"
                  />
                </div>
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="p-6 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-center space-y-1">
                <p className="text-sm font-medium text-[#28212C] dark:text-[#F2ECF3]">
                  No tasks match this view
                </p>
                <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                  Add a study task on the left or switch your filter selection.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#DCD2DC] dark:divide-[#3B3245] border-y border-[#DCD2DC] dark:border-[#3B3245]">
                {filteredTasks.map((t) => (
                  <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onUpdateTask(t.id, { completed: !t.completed })}
                      className="flex items-start gap-3 text-left min-w-0 flex-1"
                    >
                      {t.completed ? (
                        <CheckSquare className="w-4 h-4 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-[#72516F] dark:text-[#D99AB5] mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium truncate ${
                            t.completed
                              ? 'line-through text-[#766C79] dark:text-[#ABA0B2]'
                              : 'text-[#28212C] dark:text-[#F2ECF3]'
                          }`}
                        >
                          {t.title}
                        </div>
                        <div className="text-[11px] font-mono text-[#766C79] dark:text-[#ABA0B2] mt-0.5">
                          {t.category} · {t.priority} priority
                          {t.dueDate ? ` · Due ${t.dueDate}` : ''}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditTask(t)}
                        className="p-1.5 text-[#766C79] hover:text-[#28212C] dark:text-[#ABA0B2] dark:hover:text-[#F2ECF3]"
                        aria-label="Edit task"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(t.id)}
                        className="p-1.5 text-[#766C79] hover:text-red-600 dark:text-[#ABA0B2] dark:hover:text-red-400"
                        aria-label="Delete task"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: WEEKLY TIMETABLE */}
      {section === 'timetable' && (
        <div className="space-y-6">
          <form
            onSubmit={handleTimetableSubmit}
            className="bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium mb-1">Day</label>
              <select
                value={ttDay}
                onChange={(e) => setTtDay(Number(e.target.value))}
                className="w-full px-2.5 py-2 text-xs bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
              >
                {DAYS.map((d, idx) => (
                  <option key={d} value={idx}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Start</label>
              <input
                type="time"
                value={ttStart}
                onChange={(e) => setTtStart(e.target.value)}
                required
                className="w-full px-2.5 py-2 text-xs font-mono bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">End</label>
              <input
                type="time"
                value={ttEnd}
                onChange={(e) => setTtEnd(e.target.value)}
                required
                className="w-full px-2.5 py-2 text-xs font-mono bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Course / Study Block</label>
              <input
                type="text"
                value={ttCourse}
                onChange={(e) => setTtCourse(e.target.value)}
                required
                placeholder="Algorithms Lecture"
                className="w-full px-2.5 py-2 text-xs bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Room / Link</label>
              <input
                type="text"
                value={ttLocation}
                onChange={(e) => setTtLocation(e.target.value)}
                placeholder="Hall B-204"
                className="w-full px-2.5 py-2 text-xs bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !ttCourse.trim()}
              className="px-4 py-2 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm transition-colors whitespace-nowrap"
            >
              Add Class
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {DAYS.map((dayName, dayIdx) => {
              const items = timetable.filter((e) => e.dayOfWeek === dayIdx);
              return (
                <div
                  key={dayName}
                  className="bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-4 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-[#DCD2DC] dark:border-[#3B3245] pb-2">
                    <h3 className="font-display text-sm font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                      {dayName}
                    </h3>
                    <span className="font-mono text-xs text-[#766C79] dark:text-[#ABA0B2]">
                      {items.length}
                    </span>
                  </div>
                  {items.length === 0 ? (
                    <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">No scheduled blocks</p>
                  ) : (
                    <div className="space-y-2">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="p-2.5 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-[11px] text-[#72516F] dark:text-[#D99AB5]">
                              {item.startTime}–{item.endTime}
                            </div>
                            <div className="text-xs font-semibold text-[#28212C] dark:text-[#F2ECF3] truncate">
                              {item.courseName}
                            </div>
                            {item.location && (
                              <div className="text-[11px] text-[#766C79] dark:text-[#ABA0B2] truncate">
                                {item.location}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteTimetable(item.id)}
                            className="p-1 text-[#766C79] hover:text-red-600 dark:hover:text-red-400"
                            aria-label="Remove timetable block"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 3: NOTES MANAGER */}
      {section === 'notes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                Study Notes
              </h2>
              <button
                type="button"
                onClick={startNewNote}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-[#72516F] text-white rounded-sm hover:bg-[#5E415B]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            </div>

            <input
              type="text"
              value={noteSearch}
              onChange={(e) => setNoteSearch(e.target.value)}
              placeholder="Filter notes..."
              className="w-full px-3 py-1.5 text-xs bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
            />

            {filteredNotes.length === 0 ? (
              <p className="text-xs text-[#766C79] dark:text-[#ABA0B2] py-4 text-center">
                No notes yet. Create your first study note in the editor.
              </p>
            ) : (
              <div className="divide-y divide-[#DCD2DC] dark:divide-[#3B3245] border-y border-[#DCD2DC] dark:border-[#3B3245]">
                {filteredNotes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => selectNote(n)}
                    className={`w-full text-left py-2.5 px-2 transition-colors ${
                      selectedNoteId === n.id && !isCreatingNewNote
                        ? 'bg-[#EFE9EF] dark:bg-[#1F1A26]'
                        : 'hover:bg-[#F8F5F8] dark:hover:bg-[#17141D]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#28212C] dark:text-[#F2ECF3] truncate">
                      {n.title}
                    </div>
                    <div className="text-[11px] font-mono text-[#766C79] dark:text-[#ABA0B2] mt-0.5 truncate">
                      {n.subject} · {new Date(n.updatedAt).toLocaleDateString()}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSaveNote}
            className="lg:col-span-8 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                {isCreatingNewNote || !selectedNoteId ? 'Create New Note' : 'Edit Note'}
              </h2>
              {!isCreatingNewNote && selectedNoteId && (
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteNote(selectedNoteId);
                    startNewNote();
                  }}
                  className="flex items-center gap-1 text-xs text-red-700 dark:text-red-400 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Note</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Note Title</label>
                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  required
                  placeholder="e.g. Symmetric vs Asymmetric Encryption"
                  className="w-full px-3 py-2 text-sm bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Subject</label>
                <input
                  type="text"
                  value={noteSubject}
                  onChange={(e) => setNoteSubject(e.target.value)}
                  placeholder="Cybersecurity"
                  className="w-full px-3 py-2 text-sm bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Content</label>
              <textarea
                rows={10}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Write structured summaries, formulas, or lecture takeaways..."
                className="w-full p-3.5 text-sm bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm leading-relaxed"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy || !noteTitle.trim()}
                className="px-4 py-2 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm transition-colors disabled:opacity-50"
              >
                {isCreatingNewNote || !selectedNoteId ? 'Save New Note' : 'Update Note'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SECTION 4: UPCOMING EXAMS */}
      {section === 'exams' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleExamSubmit}
            className="lg:col-span-4 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-5 space-y-4"
          >
            <h2 className="font-display text-base font-semibold text-[#28212C] dark:text-[#F2ECF3]">
              Schedule Exam Countdown
            </h2>
            <div>
              <label className="block text-xs font-medium mb-1">Exam Title</label>
              <input
                type="text"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                required
                placeholder="Midterm Assessment"
                className="w-full px-3 py-2 text-sm bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Course</label>
              <input
                type="text"
                value={examCourse}
                onChange={(e) => setExamCourse(e.target.value)}
                required
                placeholder="CS 310 · Network Security"
                className="w-full px-3 py-2 text-sm bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Exam Date</label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs font-mono bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Syllabus Focus</label>
              <textarea
                rows={3}
                value={examNotes}
                onChange={(e) => setExamNotes(e.target.value)}
                placeholder="Chapters 1–5, TLS, SQL injection defenses"
                className="w-full p-2.5 text-xs bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !examTitle.trim() || !examCourse.trim() || !examDate}
              className="w-full px-4 py-2 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm transition-colors disabled:opacity-50"
            >
              Add Exam
            </button>
          </form>

          <div className="lg:col-span-8 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#28212C] dark:text-[#F2ECF3]">
              Upcoming Exam Countdowns
            </h2>
            {exams.length === 0 ? (
              <div className="p-6 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-center space-y-1">
                <p className="text-sm font-medium">No exams scheduled</p>
                <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                  Add upcoming midterms or finals to track live countdowns and trigger study
                  recommendations in AI Corner.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {exams.map((ex) => {
                  const diffMs = new Date(ex.examDate).getTime() - Date.now();
                  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
                  return (
                    <div
                      key={ex.id}
                      className="p-4 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-mono text-[#72516F] dark:text-[#D99AB5]">
                            {ex.course}
                          </div>
                          <h3 className="text-sm font-semibold text-[#28212C] dark:text-[#F2ECF3] mt-0.5">
                            {ex.title}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteExam(ex.id)}
                          className="p-1 text-[#766C79] hover:text-red-600 dark:hover:text-red-400"
                          aria-label="Delete exam"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {ex.notes && (
                        <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">{ex.notes}</p>
                      )}
                      <div className="pt-2 border-t border-[#DCD2DC] dark:border-[#3B3245] flex items-center justify-between text-xs font-mono">
                        <span className="text-[#766C79] dark:text-[#ABA0B2]">{ex.examDate}</span>
                        <span className="font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                          {daysLeft > 0 ? `${daysLeft} days left` : daysLeft === 0 ? 'Today' : 'Past'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
