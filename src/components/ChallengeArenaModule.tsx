import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import arenaBackdropUrl from '../assets/images/arena_academic_backdrop_1796047562204.jpg';
import {
  buildArenaWebSocketUrl,
  completeSoloMatch,
  createRoom,
  fetchActiveRooms,
  fetchArenaHistory,
  fetchDashboard,
  isStandaloneBrowser,
  joinRoom,
  startSoloMatch,
  submitSoloAnswer,
} from '../services/api';
import type { ActiveRoomListing } from '../services/api';
import { handleLocalRoomMessage, subscribeLocalRoomsChannel } from '../services/localBrowserStore';
import type {
  ArenaCategory,
  ArenaDifficulty,
  DigitalIntelligenceSummary,
  MultiplayerRoomState,
  PublicArenaQuestion,
  UserProfile,
} from '../types/nexora';
import { isSoundMuted, setSoundMuted, soundFx } from '../utils/soundFx';

interface ChallengeArenaModuleProps {
  user: UserProfile;
  onScoreUpdate: (intelligence: DigitalIntelligenceSummary) => void;
  onReturnDashboard: () => void;
}

const CATEGORIES: ArenaCategory[] = [
  'Cybersecurity',
  'Programming',
  'General Knowledge',
  'Technology',
  'True or False',
];

const DIFFICULTIES: ArenaDifficulty[] = ['Foundations', 'Intermediate', 'Advanced'];

interface SoloActiveState {
  sessionId: string;
  category: ArenaCategory;
  difficulty: ArenaDifficulty;
  durationSec: number;
  questions: PublicArenaQuestion[];
  currentIndex: number;
  timeLeft: number;
  score: number;
  streak: number;
  correctCount: number;
  selectedIndex: number | null;
  reveal: {
    isCorrect: boolean;
    correctIndex: number;
    explanation: string;
    pointsAwarded: number;
  } | null;
  paused: boolean;
  finished: boolean;
}

export function ChallengeArenaModule({
  user,
  onScoreUpdate,
  onReturnDashboard,
}: ChallengeArenaModuleProps) {
  const [arenaTab, setArenaTab] = useState<'solo' | 'multiplayer'>('solo');
  const [muted, setMuted] = useState<boolean>(isSoundMuted());

  // Solo configuration
  const [soloCategory, setSoloCategory] = useState<ArenaCategory>('Cybersecurity');
  const [soloDifficulty, setSoloDifficulty] = useState<ArenaDifficulty>('Foundations');
  const [soloCount, setSoloCount] = useState<number>(5);
  const [soloState, setSoloState] = useState<SoloActiveState | null>(null);

  // Multiplayer configuration & room state
  const [mpNickname, setMpNickname] = useState(user.nickname);
  const [mpCategory, setMpCategory] = useState<ArenaCategory>('Cybersecurity');
  const [mpDifficulty, setMpDifficulty] = useState<ArenaDifficulty>('Foundations');
  const [mpCount, setMpCount] = useState<number>(6);
  const [joinCode, setJoinCode] = useState('');
  const [activeRooms, setActiveRooms] = useState<ActiveRoomListing[]>([]);
  const [roomState, setRoomState] = useState<MultiplayerRoomState | null>(null);
  const [mpSelectedIdx, setMpSelectedIdx] = useState<number | null>(null);
  const [mpTimeLeft, setMpTimeLeft] = useState<number>(0);
  const [wsConnected, setWsConnected] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Shared UI state
  const [history, setHistory] = useState<
    Array<{
      id: string;
      mode: string;
      category: string;
      difficulty: string;
      score: number;
      correct_count: number;
      total_questions: number;
      created_at: string;
    }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const roomIdRef = useRef<string | null>(null);
  const lastPhaseRef = useRef<string | null>(null);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  const loadLobbyDirectory = useCallback(async () => {
    try {
      const [roomsRes, histRes] = await Promise.all([fetchActiveRooms(), fetchArenaHistory()]);
      setActiveRooms(roomsRes.rooms);
      setHistory(histRes.attempts);
    } catch {
      // silent background refresh error
    }
  }, []);

  useEffect(() => {
    loadLobbyDirectory();
  }, [loadLobbyDirectory]);

  // ==================== SOLO GAME LOOP & KEYBOARD ====================
  const handleSoloAnswer = useCallback(
    async (selectedIdx: number) => {
      if (!soloState || soloState.reveal || soloState.finished || soloState.paused) return;
      const snapshot = soloState;
      setSoloState((prev) => (prev ? { ...prev, selectedIndex: selectedIdx } : null));
      try {
        const res = await submitSoloAnswer({
          sessionId: snapshot.sessionId,
          questionIndex: snapshot.currentIndex,
          selectedIndex: selectedIdx,
          remainingSec: snapshot.timeLeft,
        });
        if (res.isCorrect) soundFx.correct();
        else soundFx.wrong();

        setSoloState((prev) => {
          if (!prev || prev.currentIndex !== snapshot.currentIndex) return prev;
          return {
            ...prev,
            score: res.totalScore,
            streak: res.streak,
            correctCount: prev.correctCount + (res.isCorrect ? 1 : 0),
            reveal: {
              isCorrect: res.isCorrect,
              correctIndex: res.correctIndex,
              explanation: res.explanation,
              pointsAwarded: res.pointsAwarded,
            },
          };
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to submit answer.');
      }
    },
    [soloState]
  );

  // Solo 1-second timer
  useEffect(() => {
    if (!soloState || soloState.reveal || soloState.finished || soloState.paused) return;
    const id = window.setInterval(() => {
      setSoloState((prev) => {
        if (!prev || prev.reveal || prev.finished || prev.paused) return prev;
        if (prev.timeLeft <= 1) {
          return { ...prev, timeLeft: 0 };
        }
        if (prev.timeLeft <= 4) soundFx.tick();
        return { ...prev, timeLeft: prev.timeLeft - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [soloState]);

  // Trigger timeout answer when solo timer hits 0
  useEffect(() => {
    if (soloState && soloState.timeLeft === 0 && !soloState.reveal && !soloState.finished) {
      handleSoloAnswer(-1);
    }
  }, [soloState, handleSoloAnswer]);

  const advanceSoloQuestion = useCallback(async () => {
    if (!soloState || !soloState.reveal) return;
    soundFx.click();
    const nextIdx = soloState.currentIndex + 1;
    if (nextIdx >= soloState.questions.length) {
      soundFx.victory();
      try {
        const done = await completeSoloMatch(soloState.sessionId);
        onScoreUpdate(done.intelligence);
        loadLobbyDirectory();
      } catch {
        // ignore
      }
      setSoloState((prev) => (prev ? { ...prev, finished: true } : null));
      return;
    }

    setSoloState((prev) =>
      prev
        ? {
            ...prev,
            currentIndex: nextIdx,
            timeLeft: prev.durationSec,
            selectedIndex: null,
            reveal: null,
          }
        : null
    );
  }, [soloState, onScoreUpdate, loadLobbyDirectory]);

  const beginSoloMatch = async () => {
    setError(null);
    setLoading(true);
    soundFx.click();
    try {
      const started = await startSoloMatch({
        category: soloCategory,
        difficulty: soloDifficulty,
        count: soloCount,
      });
      setSoloState({
        sessionId: started.sessionId,
        category: started.category,
        difficulty: started.difficulty,
        durationSec: started.durationPerQuestionSec,
        questions: started.questions,
        currentIndex: 0,
        timeLeft: started.durationPerQuestionSec,
        score: 0,
        streak: 0,
        correctCount: 0,
        selectedIndex: null,
        reveal: null,
        paused: false,
        finished: false,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Solo match.');
    } finally {
      setLoading(false);
    }
  };

  // Keyboard shortcuts during Solo gameplay
  useEffect(() => {
    if (!soloState || soloState.finished) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSoloState((prev) => (prev ? { ...prev, paused: !prev.paused } : null));
        return;
      }
      if (soloState.paused) return;
      if (!soloState.reveal) {
        const idx = ['1', '2', '3', '4'].indexOf(e.key);
        if (idx >= 0 && idx < soloState.questions[soloState.currentIndex].options.length) {
          handleSoloAnswer(idx);
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        advanceSoloQuestion();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [soloState, handleSoloAnswer, advanceSoloQuestion]);

  const localUnsubRef = useRef<(() => void) | null>(null);

  const applyRoomState = useCallback(
    (nextState: MultiplayerRoomState) => {
      if (
        lastPhaseRef.current === 'question' &&
        nextState.phase === 'reveal' &&
        nextState.revealData
      ) {
        const me = nextState.participants.find((p) => p.userId === user.id);
        if (me?.lastAnswerCorrect === true) soundFx.correct();
        else if (me?.lastAnswerCorrect === false) soundFx.wrong();
      } else if (lastPhaseRef.current !== 'results' && nextState.phase === 'results') {
        soundFx.victory();
        loadLobbyDirectory();
        fetchDashboard()
          .then((d) => onScoreUpdate(d.intelligence))
          .catch(() => {});
      }
      if (nextState.phase === 'question' && lastPhaseRef.current !== 'question') {
        setMpSelectedIdx(null);
      }
      lastPhaseRef.current = nextState.phase;
      setRoomState(nextState);
    },
    [user.id, loadLobbyDirectory, onScoreUpdate]
  );

  // ==================== MULTIPLAYER WEBSOCKET / BROADCASTCHANNEL ====================
  const connectWebSocket = useCallback((roomId: string) => {
    roomIdRef.current = roomId;

    if (isStandaloneBrowser()) {
      setWsConnected(true);
      if (localUnsubRef.current) localUnsubRef.current();
      localUnsubRef.current = subscribeLocalRoomsChannel(roomId, applyRoomState);
      return;
    }

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:subscribe', roomId }));
      return;
    }

    if (wsRef.current) {
      wsRef.current.close();
    }

    const ws = new WebSocket(buildArenaWebSocketUrl());
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      if (roomIdRef.current) {
        ws.send(JSON.stringify({ type: 'room:subscribe', roomId: roomIdRef.current }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'room:state' && msg.state) {
          applyRoomState(msg.state as MultiplayerRoomState);
        } else if (msg.type === 'room:left') {
          roomIdRef.current = null;
          setRoomState(null);
          loadLobbyDirectory();
        } else if (msg.type === 'error' && typeof msg.message === 'string') {
          setError(msg.message);
        }
      } catch {
        // ignore parse error
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
      // Auto-reconnect if still in a room
      if (roomIdRef.current) {
        window.setTimeout(() => {
          if (roomIdRef.current) {
            connectWebSocket(roomIdRef.current);
          }
        }, 1500);
      }
    };
  }, [applyRoomState]);

  useEffect(() => {
    return () => {
      roomIdRef.current = null;
      if (localUnsubRef.current) {
        localUnsubRef.current();
        localUnsubRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  // Synchronized multiplayer countdown timer derived from server timestamps
  useEffect(() => {
    if (!roomState || roomState.phase !== 'question' || !roomState.questionStartedAt) {
      return;
    }
    const offsetMs = Date.now() - roomState.serverNow;
    const updateTimer = () => {
      const serverNowApprox = Date.now() - offsetMs;
      const elapsedSec = (serverNowApprox - (roomState.questionStartedAt || serverNowApprox)) / 1000;
      const left = Math.max(0, Math.ceil(roomState.questionDurationSec - elapsedSec));
      setMpTimeLeft(left);
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 250);
    return () => window.clearInterval(id);
  }, [roomState]);

  const sendWs = (payload: Record<string, unknown>) => {
    if (isStandaloneBrowser()) {
      handleLocalRoomMessage(
        user.id,
        payload,
        applyRoomState,
        () => {
          roomIdRef.current = null;
          if (localUnsubRef.current) {
            localUnsubRef.current();
            localUnsubRef.current = null;
          }
          setRoomState(null);
          loadLobbyDirectory();
        }
      );
      return;
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await createRoom({
        nickname: mpNickname.trim() || user.nickname,
        category: mpCategory,
        difficulty: mpDifficulty,
        questionCount: mpCount,
        maxPlayers: 12,
      });
      onScoreUpdate(res.intelligence);
      setRoomState(res.state);
      lastPhaseRef.current = res.state.phase;
      connectWebSocket(res.state.roomId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create room.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async (codeToJoin: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await joinRoom({
        code: codeToJoin.trim().toUpperCase(),
        nickname: mpNickname.trim() || user.nickname,
      });
      setRoomState(res.state);
      lastPhaseRef.current = res.state.phase;
      connectWebSocket(res.state.roomId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join room.');
    } finally {
      setLoading(false);
    }
  };

  const copyRoomCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const myParticipant = useMemo(
    () => roomState?.participants.find((p) => p.userId === user.id) || null,
    [roomState, user.id]
  );

  // ==================== RENDER: ACTIVE SOLO FULL-VIEWPORT GAME SHELL ====================
  if (soloState) {
    const currentQ = soloState.questions[soloState.currentIndex];
    const progressPct = Math.round(
      ((soloState.currentIndex + (soloState.reveal ? 1 : 0)) / soloState.questions.length) * 100
    );

    return (
      <div className="fixed inset-0 z-40 bg-[#F8F5F8] dark:bg-[#17141D] flex flex-col overflow-y-auto">
        {/* Minimal Game Shell Top Bar */}
        <header className="px-4 sm:px-8 py-3.5 border-b border-[#DCD2DC] dark:border-[#3B3245] bg-white dark:bg-[#28212F] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <span className="font-display font-bold text-base text-[#28212C] dark:text-[#F2ECF3] whitespace-nowrap">
              NEXORA Arena
            </span>
            <span className="text-xs font-mono text-[#766C79] dark:text-[#ABA0B2] truncate">
              {soloState.category} · {soloState.difficulty}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="font-mono text-xs sm:text-sm font-semibold text-[#28212C] dark:text-[#F2ECF3]">
              Score: {soloState.score} · Streak: {soloState.streak}
            </div>
            <button
              type="button"
              onClick={toggleMute}
              className="p-2 border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-[#28212C] dark:text-[#E9DDE8]"
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            {!soloState.finished && (
              <button
                type="button"
                onClick={() => setSoloState((p) => (p ? { ...p, paused: !p.paused } : null))}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-[#28212C] dark:text-[#E9DDE8]"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Playfield */}
        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          {soloState.finished ? (
            <div className="w-full max-w-xl bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-mono text-[#72516F] dark:text-[#D99AB5]">
                    Match Complete · {soloState.category}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#28212C] dark:text-[#F2ECF3] mt-1">
                    Final Summary
                  </h2>
                </div>
                <Trophy className="w-8 h-8 text-[#72516F] dark:text-[#D99AB5]" />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-4 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm">
                  <div className="text-xs text-[#766C79] dark:text-[#ABA0B2]">Final Score</div>
                  <div className="font-mono text-2xl font-bold text-[#28212C] dark:text-[#F2ECF3] mt-1">
                    {soloState.score}
                  </div>
                </div>
                <div className="p-4 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm">
                  <div className="text-xs text-[#766C79] dark:text-[#ABA0B2]">Correct</div>
                  <div className="font-mono text-2xl font-bold text-[#28212C] dark:text-[#F2ECF3] mt-1">
                    {soloState.correctCount}/{soloState.questions.length}
                  </div>
                </div>
                <div className="p-4 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm">
                  <div className="text-xs text-[#766C79] dark:text-[#ABA0B2]">Accuracy</div>
                  <div className="font-mono text-2xl font-bold text-[#28212C] dark:text-[#F2ECF3] mt-1">
                    {Math.round((soloState.correctCount / soloState.questions.length) * 100)}%
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={beginSoloMatch}
                  className="px-4 py-2.5 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm flex items-center gap-2"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSoloState(null)}
                  className="px-4 py-2.5 text-xs font-medium border border-[#DCD2DC] dark:border-[#3B3245] text-[#28212C] dark:text-[#E9DDE8] rounded-sm"
                >
                  Back to Arena Setup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSoloState(null);
                    onReturnDashboard();
                  }}
                  className="px-4 py-2.5 text-xs font-medium text-[#766C79] hover:text-[#28212C] dark:text-[#ABA0B2] dark:hover:text-[#F2ECF3]"
                >
                  Return to Dashboard
                </button>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-2xl bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 sm:p-8 space-y-6">
              {/* Progress & Timer */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[#766C79] dark:text-[#ABA0B2]">
                    Question {soloState.currentIndex + 1} of {soloState.questions.length}
                  </span>
                  <span
                    className={`font-semibold ${
                      soloState.timeLeft <= 5
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-[#72516F] dark:text-[#D99AB5]'
                    }`}
                  >
                    Time Remaining: {soloState.timeLeft}s
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#EFE9EF] dark:bg-[#17141D] rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-[#72516F] dark:bg-[#D99AB5] transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              <h2 className="font-display text-lg sm:text-xl font-semibold text-[#28212C] dark:text-[#F2ECF3] leading-snug">
                {currentQ.prompt}
              </h2>

              <div className="space-y-2.5">
                {currentQ.options.map((opt, idx) => {
                  const isSelected = soloState.selectedIndex === idx;
                  const isCorrect = soloState.reveal?.correctIndex === idx;
                  let cls =
                    'bg-[#F8F5F8] dark:bg-[#17141D] border-[#DCD2DC] dark:border-[#3B3245] hover:border-[#72516F] dark:hover:border-[#D99AB5] text-[#28212C] dark:text-[#E9DDE8]';
                  if (soloState.reveal) {
                    if (isCorrect) {
                      cls =
                        'bg-emerald-500/10 border-emerald-600 dark:border-emerald-400 text-[#28212C] dark:text-[#F2ECF3]';
                    } else if (isSelected && !isCorrect) {
                      cls =
                        'bg-red-500/10 border-red-600 dark:border-red-400 text-[#28212C] dark:text-[#F2ECF3]';
                    } else {
                      cls =
                        'bg-[#F8F5F8] dark:bg-[#17141D] border-[#DCD2DC] dark:border-[#3B3245] opacity-55';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={Boolean(soloState.reveal)}
                      onClick={() => handleSoloAnswer(idx)}
                      className={`w-full min-h-[48px] text-left px-4 py-3 text-sm border rounded-sm transition-colors flex items-center gap-3 ${cls}`}
                    >
                      <span className="font-mono text-xs text-[#766C79] dark:text-[#ABA0B2] shrink-0">
                        [{idx + 1}]
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {soloState.reveal ? (
                <div className="p-4 bg-[#EFE9EF] dark:bg-[#1F1A26] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span
                      className={`font-semibold ${
                        soloState.reveal.isCorrect
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {soloState.reveal.isCorrect
                        ? `Correct (+${soloState.reveal.pointsAwarded} pts)`
                        : 'Incorrect (+0 pts)'}
                    </span>
                    <span className="text-[#766C79] dark:text-[#ABA0B2]">
                      Press Enter or Space to continue
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#28212C] dark:text-[#E9DDE8] leading-relaxed">
                    {soloState.reveal.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={advanceSoloQuestion}
                    className="px-4 py-2 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm"
                  >
                    {soloState.currentIndex + 1 >= soloState.questions.length
                      ? 'View Final Results'
                      : 'Next Question'}
                  </button>
                </div>
              ) : (
                <div className="text-[11px] font-mono text-[#766C79] dark:text-[#ABA0B2]">
                  Keys 1–{currentQ.options.length} Answer · Esc Pause
                </div>
              )}
            </div>
          )}
        </main>

        {/* Pause Modal */}
        {soloState.paused && !soloState.finished && (
          <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                Match Paused
              </h3>
              <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                Timer is halted. Resume when ready or exit back to the Arena setup.
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setSoloState((p) => (p ? { ...p, paused: false } : null))}
                  className="w-full px-4 py-2 text-xs font-semibold bg-[#72516F] text-white rounded-sm"
                >
                  Resume Match
                </button>
                <button
                  type="button"
                  onClick={() => setSoloState(null)}
                  className="w-full px-4 py-2 text-xs font-medium border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
                >
                  Exit Match
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== RENDER: ACTIVE MULTIPLAYER FULL-VIEWPORT ROOM SHELL ====================
  if (roomState) {
    const isHost = roomState.hostUserId === user.id;
    const answeredCount = roomState.participants.filter((p) => p.hasAnsweredCurrent).length;
    const sortedStandings = [...roomState.participants].sort((a, b) => b.score - a.score);
    const winner = sortedStandings[0];

    return (
      <div className="fixed inset-0 z-40 bg-[#F8F5F8] dark:bg-[#17141D] flex flex-col overflow-y-auto">
        <header className="px-4 sm:px-8 py-3.5 border-b border-[#DCD2DC] dark:border-[#3B3245] bg-white dark:bg-[#28212F] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <span className="font-display font-bold text-base text-[#28212C] dark:text-[#F2ECF3] whitespace-nowrap">
              NEXORA Live Room
            </span>
            <span className="font-mono text-xs text-[#72516F] dark:text-[#D99AB5] font-semibold whitespace-nowrap">
              Code: {roomState.code}
            </span>
            <span className="hidden sm:inline text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
              {roomState.category} · {roomState.difficulty} ·{' '}
              {wsConnected ? 'Synced' : 'Reconnecting...'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleMute}
              className="p-2 border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm text-[#28212C] dark:text-[#E9DDE8]"
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => sendWs({ type: 'player:leave', roomId: roomState.roomId })}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#DCD2DC] dark:border-[#3B3245] hover:border-red-500 text-[#28212C] dark:text-[#E9DDE8] rounded-sm"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Leave Room</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          {/* LOBBY PHASE */}
          {roomState.phase === 'lobby' && (
            <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-5">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
                    Classroom Lobby
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#28212C] dark:text-[#F2ECF3]">
                    Invite Classmates
                  </h2>
                  <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                    Share this 6-character code so friends can join on their own devices.
                  </p>
                </div>

                <div className="p-4 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm flex items-center justify-between">
                  <span className="font-mono text-3xl font-bold tracking-widest text-[#72516F] dark:text-[#D99AB5]">
                    {roomState.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyRoomCode(roomState.code)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#DCD2DC] dark:border-[#3B3245] bg-white dark:bg-[#28212F] rounded-sm"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="space-y-1.5 text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
                  <div>Category: {roomState.category}</div>
                  <div>Difficulty: {roomState.difficulty}</div>
                  <div>Questions: {roomState.questionCount}</div>
                  <div>
                    Capacity: {roomState.participants.length} / {roomState.maxPlayers}
                  </div>
                </div>

                <div className="pt-2 flex flex-col gap-2">
                  {!isHost && myParticipant && (
                    <button
                      type="button"
                      onClick={() =>
                        sendWs({
                          type: 'player:ready',
                          roomId: roomState.roomId,
                          ready: !myParticipant.isReady,
                        })
                      }
                      className={`w-full px-4 py-2.5 text-xs font-semibold rounded-sm transition-colors ${
                        myParticipant.isReady
                          ? 'bg-emerald-700 text-white'
                          : 'bg-[#72516F] text-white hover:bg-[#5E415B]'
                      }`}
                    >
                      {myParticipant.isReady ? 'Ready (Click to Cancel)' : 'Mark Ready'}
                    </button>
                  )}

                  {isHost && (
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'game:start', roomId: roomState.roomId })}
                      className="w-full px-4 py-2.5 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm flex items-center justify-center gap-2"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Start Match Now</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-[#DCD2DC] dark:border-[#3B3245] pb-3">
                  <h3 className="font-display text-base font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                    Connected Players ({roomState.participants.length})
                  </h3>
                  <span className="text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
                    {isHost ? 'You are Host' : 'Waiting for Host'}
                  </span>
                </div>

                <div className="divide-y divide-[#DCD2DC] dark:divide-[#3B3245] border-b border-[#DCD2DC] dark:border-[#3B3245]">
                  {roomState.participants.map((p) => (
                    <div key={p.userId} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-sm font-semibold text-[#28212C] dark:text-[#F2ECF3] truncate">
                          {p.nickname}
                          {p.userId === user.id ? ' (You)' : ''}
                        </span>
                        {p.isHost && (
                          <span className="font-mono text-[11px] text-[#72516F] dark:text-[#D99AB5]">
                            Host
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-xs shrink-0">
                        <span
                          className={
                            !p.isConnected
                              ? 'text-[#766C79] dark:text-[#ABA0B2]'
                              : p.isReady
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {!p.isConnected ? 'Reconnecting' : p.isReady ? 'Ready' : 'Joined'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* LIVE QUESTION / REVEAL PHASE */}
          {(roomState.phase === 'question' || roomState.phase === 'reveal') &&
            roomState.currentQuestion && (
              <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-[#766C79] dark:text-[#ABA0B2]">
                      Question {roomState.currentQuestionIndex + 1} of {roomState.questionCount} ·{' '}
                      {answeredCount}/{roomState.participants.length} answered
                    </span>
                    <span
                      className={`font-semibold ${
                        mpTimeLeft <= 5
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-[#72516F] dark:text-[#D99AB5]'
                      }`}
                    >
                      {roomState.phase === 'reveal' ? 'Answer Revealed' : `Timer: ${mpTimeLeft}s`}
                    </span>
                  </div>

                  <h2 className="font-display text-lg sm:text-xl font-semibold text-[#28212C] dark:text-[#F2ECF3] leading-snug">
                    {roomState.currentQuestion.prompt}
                  </h2>

                  <div className="space-y-2.5">
                    {roomState.currentQuestion.options.map((opt, idx) => {
                      const alreadyAnswered = Boolean(myParticipant?.hasAnsweredCurrent);
                      const isSelected = mpSelectedIdx === idx;
                      const isCorrect = roomState.revealData?.correctIndex === idx;
                      let cls =
                        'bg-[#F8F5F8] dark:bg-[#17141D] border-[#DCD2DC] dark:border-[#3B3245] hover:border-[#72516F] text-[#28212C] dark:text-[#E9DDE8]';

                      if (roomState.phase === 'reveal' && roomState.revealData) {
                        if (isCorrect) {
                          cls =
                            'bg-emerald-500/10 border-emerald-600 dark:border-emerald-400 text-[#28212C] dark:text-[#F2ECF3]';
                        } else if (isSelected && !isCorrect) {
                          cls =
                            'bg-red-500/10 border-red-600 dark:border-red-400 text-[#28212C] dark:text-[#F2ECF3]';
                        } else {
                          cls = 'bg-[#F8F5F8] dark:bg-[#17141D] border-[#DCD2DC] dark:border-[#3B3245] opacity-55';
                        }
                      } else if (isSelected) {
                        cls = 'bg-[#72516F] text-white border-[#72516F]';
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={roomState.phase !== 'question' || alreadyAnswered}
                          onClick={() => {
                            setMpSelectedIdx(idx);
                            soundFx.click();
                            sendWs({
                              type: 'answer:submit',
                              roomId: roomState.roomId,
                              selectedIndex: idx,
                            });
                          }}
                          className={`w-full min-h-[48px] text-left px-4 py-3 text-sm border rounded-sm transition-colors flex items-center gap-3 ${cls}`}
                        >
                          <span className="font-mono text-xs opacity-75 shrink-0">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {roomState.phase === 'question' && myParticipant?.hasAnsweredCurrent && (
                    <p className="text-xs font-mono text-[#72516F] dark:text-[#D99AB5]">
                      Answer locked in. Waiting for remaining players or timer completion...
                    </p>
                  )}

                  {roomState.phase === 'reveal' && roomState.revealData && (
                    <div className="p-4 bg-[#EFE9EF] dark:bg-[#1F1A26] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm space-y-3">
                      <p className="text-xs sm:text-sm text-[#28212C] dark:text-[#E9DDE8] leading-relaxed">
                        {roomState.revealData.explanation}
                      </p>
                      {isHost ? (
                        <button
                          type="button"
                          onClick={() => sendWs({ type: 'game:next', roomId: roomState.roomId })}
                          className="px-4 py-2 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm"
                        >
                          {roomState.currentQuestionIndex + 1 >= roomState.questionCount
                            ? 'Show Final Rankings'
                            : 'Next Question'}
                        </button>
                      ) : (
                        <div className="text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
                          Waiting for Host to advance...
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Live Classroom Standings */}
                <div className="lg:col-span-4 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-5 space-y-3">
                  <h3 className="font-display text-sm font-semibold text-[#28212C] dark:text-[#F2ECF3] border-b border-[#DCD2DC] dark:border-[#3B3245] pb-2">
                    Live Standings
                  </h3>
                  <div className="divide-y divide-[#DCD2DC] dark:divide-[#3B3245]">
                    {sortedStandings.map((p, idx) => (
                      <div key={p.userId} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-[#28212C] dark:text-[#F2ECF3] truncate">
                            {idx + 1}. {p.nickname}
                          </div>
                          <div className="font-mono text-[11px] text-[#766C79] dark:text-[#ABA0B2]">
                            {p.hasAnsweredCurrent ? 'Locked in' : 'Thinking'} · {p.correctCount} correct
                          </div>
                        </div>
                        <span className="font-mono font-semibold text-[#72516F] dark:text-[#D99AB5] shrink-0">
                          {p.score}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

          {/* RESULTS PHASE */}
          {roomState.phase === 'results' && (
            <div className="w-full max-w-2xl bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-mono text-[#72516F] dark:text-[#D99AB5]">
                    Final Match Rankings · Room {roomState.code}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#28212C] dark:text-[#F2ECF3] mt-1">
                    {winner ? `Winner: ${winner.nickname}` : 'Match Complete'}
                  </h2>
                </div>
                <Crown className="w-8 h-8 text-[#72516F] dark:text-[#D99AB5]" />
              </div>

              <div className="divide-y divide-[#DCD2DC] dark:divide-[#3B3245] border-y border-[#DCD2DC] dark:border-[#3B3245]">
                {sortedStandings.map((p, idx) => (
                  <div key={p.userId} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-sm font-bold text-[#72516F] dark:text-[#D99AB5] w-6">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#28212C] dark:text-[#F2ECF3] truncate">
                          {p.nickname}
                          {p.userId === user.id ? ' (You)' : ''}
                        </div>
                        <div className="text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
                          {p.correctCount} / {roomState.questionCount} correct answers
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-lg font-bold text-[#28212C] dark:text-[#F2ECF3]">
                      {p.score} pts
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {isHost && (
                  <button
                    type="button"
                    onClick={() => sendWs({ type: 'game:rematch', roomId: roomState.roomId })}
                    className="px-4 py-2.5 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm flex items-center gap-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Play Again (Reset Lobby)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    sendWs({ type: 'player:leave', roomId: roomState.roomId });
                    onReturnDashboard();
                  }}
                  className="px-4 py-2.5 text-xs font-medium border border-[#DCD2DC] dark:border-[#3B3245] text-[#28212C] dark:text-[#E9DDE8] rounded-sm"
                >
                  Return to Dashboard
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  // ==================== RENDER: ARENA HUB (SOLO & MULTIPLAYER SETUP) ====================
  return (
    <div className="space-y-6">
      {/* Architectural Arena Hero */}
      <div className="bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <div className="text-xs font-mono text-[#766C79] dark:text-[#ABA0B2]">
              Module 04 · Solo Practice & Classroom Live Sync
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#28212C] dark:text-[#F2ECF3]">
              Challenge Arena
            </h1>
            <p className="text-sm text-[#766C79] dark:text-[#ABA0B2] max-w-xl leading-relaxed">
              Test cybersecurity, programming, technology, and study mastery under timed
              conditions—individually or live with classmates via 6-character room codes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setArenaTab('solo')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-sm border transition-colors ${
                arenaTab === 'solo'
                  ? 'bg-[#72516F] text-white border-[#72516F]'
                  : 'bg-[#F8F5F8] dark:bg-[#17141D] text-[#28212C] dark:text-[#E9DDE8] border-[#DCD2DC] dark:border-[#3B3245]'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              <span>Solo Mode</span>
            </button>
            <button
              type="button"
              onClick={() => setArenaTab('multiplayer')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-sm border transition-colors ${
                arenaTab === 'multiplayer'
                  ? 'bg-[#72516F] text-white border-[#72516F]'
                  : 'bg-[#F8F5F8] dark:bg-[#17141D] text-[#28212C] dark:text-[#E9DDE8] border-[#DCD2DC] dark:border-[#3B3245]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Multiplayer Mode</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 min-h-[180px] bg-[#E9DDE8] dark:bg-[#1F1A26] border-t lg:border-t-0 lg:border-l border-[#DCD2DC] dark:border-[#3B3245] relative overflow-hidden">
          <img
            src={arenaBackdropUrl}
            alt="NEXORA Challenge Arena architectural pavilion"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-600/40 rounded-sm text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* SOLO SETUP */}
      {arenaTab === 'solo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-5">
            <h2 className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
              Configure Solo Challenge
            </h2>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#28212C] dark:text-[#E9DDE8]">
                Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSoloCategory(cat)}
                    className={`px-3 py-2 text-xs font-medium border rounded-sm text-left transition-colors ${
                      soloCategory === cat
                        ? 'bg-[#72516F] text-white border-[#72516F]'
                        : 'bg-[#F8F5F8] dark:bg-[#17141D] text-[#28212C] dark:text-[#E9DDE8] border-[#DCD2DC] dark:border-[#3B3245]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">Difficulty</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {DIFFICULTIES.map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setSoloDifficulty(diff)}
                      className={`px-2 py-2 text-xs font-medium border rounded-sm transition-colors ${
                        soloDifficulty === diff
                          ? 'bg-[#72516F] text-white border-[#72516F]'
                          : 'bg-[#F8F5F8] dark:bg-[#17141D] border-[#DCD2DC] dark:border-[#3B3245]'
                      }`}
                    >
                      {diff}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">Questions</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[3, 5, 8].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setSoloCount(cnt)}
                      className={`px-2 py-2 text-xs font-mono font-medium border rounded-sm transition-colors ${
                        soloCount === cnt
                          ? 'bg-[#72516F] text-white border-[#72516F]'
                          : 'bg-[#F8F5F8] dark:bg-[#17141D] border-[#DCD2DC] dark:border-[#3B3245]'
                      }`}
                    >
                      {cnt} Qs
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                disabled={loading}
                onClick={beginSoloMatch}
                className="px-5 py-2.5 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm transition-colors disabled:opacity-50"
              >
                {loading ? 'Preparing Questions...' : 'Start Solo Match'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#28212C] dark:text-[#F2ECF3]">
              Recent Match History
            </h3>
            {history.length === 0 ? (
              <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                No matches played yet. Finish a Solo or Multiplayer round to see your score history.
              </p>
            ) : (
              <div className="divide-y divide-[#DCD2DC] dark:divide-[#3B3245] border-y border-[#DCD2DC] dark:border-[#3B3245]">
                {history.slice(0, 6).map((h) => (
                  <div key={h.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#28212C] dark:text-[#F2ECF3] truncate">
                        {h.category} · {h.mode}
                      </div>
                      <div className="font-mono text-[11px] text-[#766C79] dark:text-[#ABA0B2]">
                        {h.difficulty} · {h.correct_count}/{h.total_questions} correct
                      </div>
                    </div>
                    <span className="font-mono font-semibold text-[#72516F] dark:text-[#D99AB5] shrink-0">
                      {h.score} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MULTIPLAYER SETUP */}
      {arenaTab === 'multiplayer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Create Room */}
          <form
            onSubmit={handleCreateRoom}
            className="lg:col-span-6 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-4"
          >
            <div>
              <h2 className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                Host a Classroom Room
              </h2>
              <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                Generates a shareable 6-character code with real-time WebSocket synchronization.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Your Nickname</label>
              <input
                type="text"
                value={mpNickname}
                onChange={(e) => setMpNickname(e.target.value)}
                maxLength={28}
                required
                className="w-full px-3 py-2 text-sm bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Category</label>
                <select
                  value={mpCategory}
                  onChange={(e) => setMpCategory(e.target.value as ArenaCategory)}
                  className="w-full px-2.5 py-2 text-xs bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Difficulty</label>
                <select
                  value={mpDifficulty}
                  onChange={(e) => setMpDifficulty(e.target.value as ArenaDifficulty)}
                  className="w-full px-2.5 py-2 text-xs bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Questions</label>
                <select
                  value={mpCount}
                  onChange={(e) => setMpCount(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
                >
                  <option value={5}>5 Questions</option>
                  <option value={6}>6 Questions</option>
                  <option value={8}>8 Questions</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2.5 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm transition-colors disabled:opacity-50"
            >
              {loading ? 'Creating Room...' : 'Create Multiplayer Room'}
            </button>
          </form>

          {/* Join Room */}
          <div className="lg:col-span-6 bg-white dark:bg-[#28212F] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#28212C] dark:text-[#F2ECF3]">
                Join by Room Code
              </h2>
              <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                No email or password needed—enter a classmate’s 6-character code.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleJoinRoom(joinCode);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={6}
                placeholder="e.g. NX48K2"
                className="flex-1 px-3.5 py-2.5 text-sm font-mono uppercase tracking-widest bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm"
              />
              <button
                type="submit"
                disabled={loading || joinCode.trim().length < 4}
                className="px-4 py-2.5 text-xs font-semibold bg-[#72516F] hover:bg-[#5E415B] text-white rounded-sm disabled:opacity-45 whitespace-nowrap"
              >
                Join Room
              </button>
            </form>

            <div className="space-y-2.5 pt-2 border-t border-[#DCD2DC] dark:border-[#3B3245]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#28212C] dark:text-[#E9DDE8]">
                  Open Classroom Lobbies
                </span>
                <button
                  type="button"
                  onClick={loadLobbyDirectory}
                  className="text-[#72516F] dark:text-[#D99AB5] hover:underline"
                >
                  Refresh
                </button>
              </div>
              {activeRooms.length === 0 ? (
                <p className="text-xs text-[#766C79] dark:text-[#ABA0B2]">
                  No open rooms right now. Create a room on the left to invite classmates.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeRooms.map((rm) => (
                    <div
                      key={rm.id}
                      className="p-3 bg-[#F8F5F8] dark:bg-[#17141D] border border-[#DCD2DC] dark:border-[#3B3245] rounded-sm flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#28212C] dark:text-[#F2ECF3] truncate">
                          {rm.category} · {rm.difficulty}
                        </div>
                        <div className="text-[11px] font-mono text-[#766C79] dark:text-[#ABA0B2]">
                          Code {rm.code} · Host: {rm.host_nickname} · {rm.player_count}/
                          {rm.max_players} players
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleJoinRoom(rm.code)}
                        className="px-3 py-1.5 text-xs font-semibold border border-[#72516F] text-[#72516F] dark:text-[#D99AB5] dark:border-[#D99AB5] rounded-sm shrink-0"
                      >
                        Join
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
