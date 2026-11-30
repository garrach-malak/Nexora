import type {
  DigitalIntelligenceSummary,
  ExamItem,
  SecurityActivityCompletion,
  StudentTask,
} from '../types/nexora';

export interface SummaryResult {
  summarySentences: string[];
  keyTerms: string[];
  originalWords: number;
  summaryWords: number;
  compressionPercent: number;
  engineLabel: string;
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have',
  'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'can',
  'may', 'might', 'this', 'that', 'these', 'those', 'it', 'its', 'they', 'their',
  'them', 'we', 'our', 'you', 'your', 'which', 'who', 'whom', 'what', 'when',
  'where', 'why', 'how', 'not', 'no', 'if', 'then', 'than', 'so', 'such', 'into',
  'also', 'more', 'most', 'very', 'only', 'just', 'about', 'over', 'after', 'before',
]);

export function summarizeTextLocally(rawText: string, sentenceCount = 3): SummaryResult {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return {
      summarySentences: [],
      keyTerms: [],
      originalWords: 0,
      summaryWords: 0,
      compressionPercent: 0,
      engineLabel: 'Local Extractive Engine (Rule-Based)',
    };
  }

  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 12);

  const words = cleaned.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
  const freq = new Map<string, number>();
  for (const w of words) {
    if (!STOPWORDS.has(w)) {
      freq.set(w, (freq.get(w) || 0) + 1);
    }
  }

  const keyTerms = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([term]) => term);

  if (sentences.length <= sentenceCount) {
    const summaryWords = cleaned.split(/\s+/).length;
    return {
      summarySentences: sentences.length ? sentences : [cleaned],
      keyTerms,
      originalWords: summaryWords,
      summaryWords,
      compressionPercent: 0,
      engineLabel: 'Local Extractive Engine (Rule-Based)',
    };
  }

  const scored = sentences.map((sentence, idx) => {
    const tokens = sentence.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
    let score = 0;
    for (const t of tokens) {
      score += freq.get(t) || 0;
    }
    const normalized = tokens.length > 0 ? score / Math.sqrt(tokens.length) : 0;
    const positionBonus = idx === 0 ? 1.25 : 1;
    return { sentence, idx, score: normalized * positionBonus };
  });

  const chosen = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, sentenceCount)
    .sort((a, b) => a.idx - b.idx)
    .map((item) => item.sentence);

  const originalWords = cleaned.split(/\s+/).length;
  const summaryWords = chosen.join(' ').split(/\s+/).length;
  const compressionPercent = Math.max(
    0,
    Math.round(((originalWords - summaryWords) / originalWords) * 100)
  );

  return {
    summarySentences: chosen,
    keyTerms,
    originalWords,
    summaryWords,
    compressionPercent,
    engineLabel: 'Local Extractive Engine (Rule-Based)',
  };
}

export interface StudyAssistantResponse {
  topic: string;
  coreDefinition: string;
  mechanics: string[];
  commonPitfalls: string[];
  selfCheckQuestion: string;
  engineLabel: string;
}

const KNOWLEDGE_TOPICS: Array<{
  keywords: string[];
  topic: string;
  coreDefinition: string;
  mechanics: string[];
  commonPitfalls: string[];
  selfCheckQuestion: string;
}> = [
  {
    keywords: ['phishing', 'social engineering', 'email', 'spoof'],
    topic: 'Phishing & Social Engineering Defense',
    coreDefinition:
      'Phishing is a social-engineering technique where attackers impersonate trusted institutions to extract credentials, tokens, or payments.',
    mechanics: [
      'Creates artificial urgency ("account locked in 2 hours") to bypass analytical verification.',
      'Uses lookalike domains, "@" userinfo syntax, or URL shorteners to hide the real host.',
      'Even HTTPS sites can be phishing pages—certificates encrypt transport, not intent.',
    ],
    commonPitfalls: [
      'Trusting the display name of an email sender instead of inspecting the full domain.',
      'Clicking login links inside messages rather than navigating via saved bookmarks.',
    ],
    selfCheckQuestion:
      'If a message says "https://portal.edu@203.0.113.9/auth", which host does your browser actually connect to?',
  },
  {
    keywords: ['sql', 'database', 'rls', 'index', 'injection'],
    topic: 'Relational Databases, Indexes & Security',
    coreDefinition:
      'Relational databases store structured records across linked tables while enforcing integrity with foreign keys, indexes, and Row Level Security.',
    mechanics: [
      'Parameterized queries bind user inputs as values so SQL syntax cannot be altered.',
      'Indexes accelerate SELECT filtering at a modest write overhead during INSERT/UPDATE.',
      'Row Level Security (RLS) ensures each user can query only records matching their identity.',
    ],
    commonPitfalls: [
      'Building SQL queries with template string concatenation from user inputs.',
      'Forgetting composite indexes on high-traffic filter columns like (user_id, due_date).',
    ],
    selfCheckQuestion:
      'Why does a composite UNIQUE constraint on (room_id, user_id, question_index) prevent duplicate answers even under simultaneous requests?',
  },
  {
    keywords: ['hash', 'algorithm', 'complexity', 'big o', 'recursion', 'data structure'],
    topic: 'Algorithms & Data Structures',
    coreDefinition:
      'Algorithmic efficiency measures how runtime and memory scale with input size N, guiding the choice of arrays, stacks, queues, trees, and hash maps.',
    mechanics: [
      'Hash tables map keys to bucket indices for O(1) average lookup.',
      'Stacks follow LIFO ordering; queues follow FIFO ordering.',
      'Binary search halves the search space each step on sorted data for O(log n) lookup.',
    ],
    commonPitfalls: [
      'Using nested O(n²) loops when a hash set reduces membership checks to O(n).',
      'Forgetting base cases in recursive functions, causing stack overflow.',
    ],
    selfCheckQuestion:
      'When would you choose a sorted array with binary search over a hash table?',
  },
  {
    keywords: ['study', 'memory', 'exam', 'recall', 'pomodoro', 'spaced'],
    topic: 'Evidence-Based Study Methods',
    coreDefinition:
      'High-retention learning relies on active retrieval, spaced repetition, and interleaving rather than passive rereading.',
    mechanics: [
      'Active recall tests memory directly, strengthening retrieval pathways.',
      'Spaced repetition schedules reviews right before the forgetting curve drops.',
      'Interleaving mixes related problem types so you practice selecting the right method.',
    ],
    commonPitfalls: [
      'Mistaking fluent rereading for genuine mastery ("illusion of competence").',
      'Marathon cramming without sleep consolidation.',
    ],
    selfCheckQuestion:
      'How can you convert one page of lecture notes into three active-recall prompts today?',
  },
];

export function generateStudyAssistantReply(query: string): StudyAssistantResponse {
  const lower = query.toLowerCase();
  const match = KNOWLEDGE_TOPICS.find((t) => t.keywords.some((kw) => lower.includes(kw)));

  if (match) {
    return {
      ...match,
      engineLabel: 'Structured Study Engine (Rule-Based Local)',
    };
  }

  const summary = summarizeTextLocally(query, 2);
  const termsText = summary.keyTerms.length ? summary.keyTerms.join(', ') : 'core concepts';

  return {
    topic: query.length > 60 ? 'Custom Notes Breakdown' : query.trim() || 'Study Topic Overview',
    coreDefinition:
      summary.summarySentences[0] ||
      'Break your topic into a single one-sentence definition in plain language first (Feynman Technique).',
    mechanics: [
      `Key vocabulary detected: ${termsText}.`,
      'Map how each term causes or depends on the next step in the process.',
      'Write one concrete real-world example alongside the abstract rule.',
    ],
    commonPitfalls: [
      'Memorizing definitions without testing yourself on edge cases or counterexamples.',
      'Studying passively without timed recall checks.',
    ],
    selfCheckQuestion: `Can you explain "${termsText}" aloud in under 60 seconds without looking at your notes?`,
    engineLabel: 'Structured Study Engine (Rule-Based Local)',
  };
}

export interface GeneratedFlashQuizItem {
  id: string;
  question: string;
  answer: string;
  hint: string;
}

export function generateQuizFromNotes(text: string): GeneratedFlashQuizItem[] {
  const sentences = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 24);

  const items: GeneratedFlashQuizItem[] = [];
  for (let i = 0; i < sentences.length && items.length < 5; i++) {
    const s = sentences[i];
    const words = s.match(/[A-Za-z][A-Za-z0-9-]{4,}/g) || [];
    const candidate = words.find((w) => !STOPWORDS.has(w.toLowerCase()));
    if (!candidate) continue;

    const blanked = s.replace(new RegExp(`\\b${candidate}\\b`), '________');
    items.push({
      id: `fq-${i}`,
      question: `Complete the concept: "${blanked}"`,
      answer: candidate,
      hint: `Starts with "${candidate[0].toUpperCase()}" (${candidate.length} characters).`,
    });
  }
  return items;
}

export interface StudyRecommendation {
  id: string;
  priority: 'high' | 'medium' | 'low';
  title: string;
  reason: string;
  targetModule: 'studenthub' | 'cybershield' | 'arena' | 'aicorner';
  actionLabel: string;
}

export function computeStudyRecommendations(params: {
  tasks: StudentTask[];
  exams: ExamItem[];
  securityProgress: SecurityActivityCompletion[];
  intelligence: DigitalIntelligenceSummary;
}): StudyRecommendation[] {
  const recs: StudyRecommendation[] = [];
  const activeTasks = params.tasks.filter((t) => !t.completed);
  const highTasks = activeTasks.filter((t) => t.priority === 'high');

  if (highTasks.length > 0) {
    recs.push({
      id: 'rec-high-task',
      priority: 'high',
      title: `Focus on ${highTasks.length} high-priority task${highTasks.length > 1 ? 's' : ''}`,
      reason: `Next due: "${highTasks[0].title}". Clear priority work before starting low-urgency review.`,
      targetModule: 'studenthub',
      actionLabel: 'Open StudentHub',
    });
  }

  const upcomingExam = params.exams.find((e) => new Date(e.examDate).getTime() > Date.now());
  if (upcomingExam) {
    const days = Math.max(
      0,
      Math.ceil((new Date(upcomingExam.examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    );
    recs.push({
      id: 'rec-exam',
      priority: days <= 7 ? 'high' : 'medium',
      title: `Review for ${upcomingExam.course}: ${upcomingExam.title}`,
      reason: `${days} day${days === 1 ? '' : 's'} remaining. Generate practice recall prompts from your notes.`,
      targetModule: 'aicorner',
      actionLabel: 'Generate Practice Quiz',
    });
  }

  if (params.securityProgress.length < 3) {
    recs.push({
      id: 'rec-cyber',
      priority: 'medium',
      title: 'Strengthen your CyberShield awareness score',
      reason: `You have completed ${params.securityProgress.length} of 5 security labs. Practice phishing & URL inspection next.`,
      targetModule: 'cybershield',
      actionLabel: 'Go to CyberShield',
    });
  }

  if (params.intelligence.breakdown.arena < 40) {
    recs.push({
      id: 'rec-arena',
      priority: 'low',
      title: 'Test retention with a timed Challenge Arena round',
      reason: 'Active recall under light time pressure improves exam readiness and unlocks Arena badges.',
      targetModule: 'arena',
      actionLabel: 'Enter Challenge Arena',
    });
  }

  if (recs.length === 0) {
    recs.push({
      id: 'rec-steady',
      priority: 'low',
      title: 'Maintain momentum with a multiplayer study match',
      reason: 'Your tasks and security labs are on track. Host a quick Challenge Arena room with classmates.',
      targetModule: 'arena',
      actionLabel: 'Host Match',
    });
  }

  return recs;
}
