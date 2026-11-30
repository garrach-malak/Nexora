import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  ArenaCategory,
  ArenaDifficulty,
  MultiplayerRoomState,
  PublicArenaQuestion,
  RoomParticipant,
  RoomPhase,
  RoomStatus,
} from '../src/types/nexora.ts';
import {
  db,
  getUserByToken,
  logActivity,
  unlockAchievement,
} from './db.ts';
import { getQuestionById, selectQuestions } from './questions.ts';

interface SocketMeta {
  userId: string;
  nickname: string;
  roomId: string | null;
}

const socketsByRoom = new Map<string, Set<WebSocket>>();
const socketMeta = new WeakMap<WebSocket, SocketMeta>();
const roomTimers = new Map<string, NodeJS.Timeout>();

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return code;
}

export function cleanupExpiredRooms(): void {
  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE game_rooms SET status = 'expired'
     WHERE status IN ('waiting', 'in_progress') AND expires_at < ?`
  ).run(nowIso);
}

function clearRoomTimer(roomId: string): void {
  const existing = roomTimers.get(roomId);
  if (existing) {
    clearTimeout(existing);
    roomTimers.delete(roomId);
  }
}

export function buildRoomState(roomId: string): MultiplayerRoomState | null {
  const room = db
    .prepare(`SELECT * FROM game_rooms WHERE id = ?`)
    .get(roomId) as
    | {
        id: string;
        code: string;
        host_user_id: string;
        category: ArenaCategory;
        difficulty: ArenaDifficulty;
        status: RoomStatus;
        phase: RoomPhase;
        max_players: number;
        question_count: number;
        current_question_index: number;
        question_started_at: number | null;
        question_duration_sec: number;
        created_at: string;
        expires_at: string;
      }
    | undefined;

  if (!room) return null;

  const participantRows = db
    .prepare(
      `SELECT user_id, nickname, is_host, is_ready, is_connected, score, correct_count
       FROM room_participants WHERE room_id = ?
       ORDER BY score DESC, correct_count DESC, joined_at ASC`
    )
    .all(roomId) as Array<{
    user_id: string;
    nickname: string;
    is_host: number;
    is_ready: number;
    is_connected: number;
    score: number;
    correct_count: number;
  }>;

  const currentAnswers =
    room.current_question_index >= 0
      ? (db
          .prepare(
            `SELECT user_id, is_correct, points_awarded
             FROM player_answers
             WHERE room_id = ? AND question_index = ?`
          )
          .all(roomId, room.current_question_index) as Array<{
          user_id: string;
          is_correct: number;
          points_awarded: number;
        }>)
      : [];

  const answerMap = new Map(currentAnswers.map((a) => [a.user_id, a]));

  const participants: RoomParticipant[] = participantRows.map((p) => {
    const ans = answerMap.get(p.user_id);
    return {
      userId: p.user_id,
      nickname: p.nickname,
      isHost: p.is_host === 1,
      isReady: p.is_ready === 1,
      isConnected: p.is_connected === 1,
      score: p.score,
      correctCount: p.correct_count,
      hasAnsweredCurrent: Boolean(ans),
      lastAnswerCorrect:
        room.phase === 'reveal' || room.phase === 'results'
          ? ans
            ? ans.is_correct === 1
            : null
          : undefined,
      lastPointsAwarded:
        room.phase === 'reveal' || room.phase === 'results'
          ? ans
            ? ans.points_awarded
            : 0
          : undefined,
    };
  });

  let currentQuestion: PublicArenaQuestion | null = null;
  let revealData: MultiplayerRoomState['revealData'] = null;

  if (room.current_question_index >= 0 && (room.phase === 'question' || room.phase === 'reveal')) {
    const rq = db
      .prepare(
        `SELECT question_id FROM room_questions WHERE room_id = ? AND question_order = ?`
      )
      .get(roomId, room.current_question_index) as { question_id: string } | undefined;

    if (rq) {
      const fullQ = getQuestionById(rq.question_id);
      if (fullQ) {
        currentQuestion = {
          id: fullQ.id,
          category: fullQ.category,
          difficulty: fullQ.difficulty,
          prompt: fullQ.prompt,
          options: fullQ.options,
        };
        if (room.phase === 'reveal') {
          revealData = {
            correctIndex: fullQ.correctIndex,
            explanation: fullQ.explanation,
            answeredCount: currentAnswers.length,
          };
        }
      }
    }
  }

  return {
    roomId: room.id,
    code: room.code,
    hostUserId: room.host_user_id,
    category: room.category,
    difficulty: room.difficulty,
    status: room.status,
    phase: room.phase,
    maxPlayers: room.max_players,
    questionCount: room.question_count,
    currentQuestionIndex: room.current_question_index,
    questionStartedAt: room.question_started_at,
    questionDurationSec: room.question_duration_sec,
    serverNow: Date.now(),
    participants,
    currentQuestion,
    revealData,
  };
}

function broadcastRoomState(roomId: string): void {
  const clients = socketsByRoom.get(roomId);
  if (!clients || clients.size === 0) return;
  const state = buildRoomState(roomId);
  if (!state) return;

  const payload = JSON.stringify({ type: 'room:state', state });
  for (const ws of clients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function scheduleQuestionTimeout(roomId: string, questionIndex: number, durationSec: number): void {
  clearRoomTimer(roomId);
  const timer = setTimeout(() => {
    const room = db
      .prepare(`SELECT phase, current_question_index FROM game_rooms WHERE id = ?`)
      .get(roomId) as { phase: RoomPhase; current_question_index: number } | undefined;

    if (!room) return;
    if (room.phase === 'question' && room.current_question_index === questionIndex) {
      db.prepare(`UPDATE game_rooms SET phase = 'reveal' WHERE id = ?`).run(roomId);
      broadcastRoomState(roomId);
    }
  }, durationSec * 1000 + 250);
  roomTimers.set(roomId, timer);
}

function startQuestionAtIndex(roomId: string, index: number): void {
  const room = db
    .prepare(`SELECT question_count, question_duration_sec FROM game_rooms WHERE id = ?`)
    .get(roomId) as { question_count: number; question_duration_sec: number } | undefined;
  if (!room) return;

  if (index >= room.question_count) {
    clearRoomTimer(roomId);
    db.prepare(`UPDATE game_rooms SET status = 'finished', phase = 'results' WHERE id = ?`).run(
      roomId
    );
    awardMultiplayerResults(roomId);
    broadcastRoomState(roomId);
    return;
  }

  const startedAt = Date.now();
  db.prepare(
    `UPDATE game_rooms
     SET status = 'in_progress', phase = 'question', current_question_index = ?, question_started_at = ?
     WHERE id = ?`
  ).run(index, startedAt, roomId);

  scheduleQuestionTimeout(roomId, index, room.question_duration_sec);
  broadcastRoomState(roomId);
}

function awardMultiplayerResults(roomId: string): void {
  const room = db
    .prepare(`SELECT category, difficulty, question_count FROM game_rooms WHERE id = ?`)
    .get(roomId) as
    | { category: string; difficulty: string; question_count: number }
    | undefined;
  if (!room) return;

  const participants = db
    .prepare(
      `SELECT user_id, score, correct_count FROM room_participants WHERE room_id = ? ORDER BY score DESC`
    )
    .all(roomId) as Array<{ user_id: string; score: number; correct_count: number }>;

  participants.forEach((p, idx) => {
    db.prepare(
      `INSERT INTO quiz_attempts (id, user_id, mode, category, difficulty, score, correct_count, total_questions, created_at)
       VALUES (?, ?, 'multiplayer', ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      p.user_id,
      room.category,
      room.difficulty,
      p.score,
      p.correct_count,
      room.question_count,
      new Date().toISOString()
    );

    const earned = Math.max(15, Math.round(p.correct_count * 10 + (idx === 0 ? 25 : 10)));
    logActivity(
      p.user_id,
      'arena',
      `Multiplayer ${room.category} match (${p.correct_count}/${room.question_count} correct)`,
      earned,
      true
    );
    unlockAchievement(p.user_id, 'arena_contender');
    if (p.correct_count === room.question_count && room.question_count > 0) {
      unlockAchievement(p.user_id, 'perfect_round');
    }
  });
}

export function createMultiplayerRoom(params: {
  userId: string;
  nickname: string;
  category: ArenaCategory;
  difficulty: ArenaDifficulty;
  questionCount: number;
  maxPlayers: number;
}): MultiplayerRoomState {
  cleanupExpiredRooms();
  const roomId = crypto.randomUUID();
  let code = generateRoomCode();
  for (let i = 0; i < 6; i++) {
    const exists = db.prepare(`SELECT id FROM game_rooms WHERE code = ?`).get(code);
    if (!exists) break;
    code = generateRoomCode();
  }

  const count = Math.max(3, Math.min(10, params.questionCount || 6));
  const maxPlayers = Math.max(2, Math.min(20, params.maxPlayers || 12));
  const durationSec = params.difficulty === 'Advanced' ? 15 : params.difficulty === 'Intermediate' ? 18 : 20;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString();

  const chosen = selectQuestions(params.category, params.difficulty, count);
  const actualCount = chosen.length;

  db.prepare(
    `INSERT INTO game_rooms
     (id, code, host_user_id, category, difficulty, status, phase, max_players, question_count, current_question_index, question_duration_sec, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, 'waiting', 'lobby', ?, ?, -1, ?, ?, ?)`
  ).run(
    roomId,
    code,
    params.userId,
    params.category,
    params.difficulty,
    maxPlayers,
    actualCount,
    durationSec,
    now.toISOString(),
    expiresAt
  );

  const insertQ = db.prepare(
    `INSERT INTO room_questions (id, room_id, question_order, question_id) VALUES (?, ?, ?, ?)`
  );
  chosen.forEach((q, idx) => {
    insertQ.run(crypto.randomUUID(), roomId, idx, q.id);
  });

  db.prepare(
    `INSERT INTO room_participants (id, room_id, user_id, nickname, is_host, is_ready, is_connected, score, correct_count, joined_at)
     VALUES (?, ?, ?, ?, 1, 1, 1, 0, 0, ?)`
  ).run(crypto.randomUUID(), roomId, params.userId, params.nickname, now.toISOString());

  unlockAchievement(params.userId, 'classroom_host');

  return buildRoomState(roomId)!;
}

export function joinMultiplayerRoomByCode(params: {
  code: string;
  userId: string;
  nickname: string;
}): { ok: true; state: MultiplayerRoomState } | { ok: false; error: string } {
  cleanupExpiredRooms();
  const cleanCode = params.code.trim().toUpperCase();
  const room = db
    .prepare(`SELECT id, status, max_players FROM game_rooms WHERE code = ?`)
    .get(cleanCode) as { id: string; status: RoomStatus; max_players: number } | undefined;

  if (!room) {
    return { ok: false, error: 'Room code not found. Check the 6-character code and try again.' };
  }
  if (room.status === 'expired') {
    return { ok: false, error: 'This room has expired due to inactivity.' };
  }
  if (room.status === 'finished') {
    return { ok: false, error: 'This match has already finished.' };
  }

  const existing = db
    .prepare(`SELECT id FROM room_participants WHERE room_id = ? AND user_id = ?`)
    .get(room.id, params.userId);

  if (existing) {
    db.prepare(
      `UPDATE room_participants SET nickname = ?, is_connected = 1 WHERE room_id = ? AND user_id = ?`
    ).run(params.nickname, room.id, params.userId);
    broadcastRoomState(room.id);
    return { ok: true, state: buildRoomState(room.id)! };
  }

  if (room.status !== 'waiting') {
    return { ok: false, error: 'This match is already in progress.' };
  }

  const countRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM room_participants WHERE room_id = ?`)
    .get(room.id) as { cnt: number };

  if (countRow.cnt >= room.max_players) {
    return { ok: false, error: 'This room is currently full.' };
  }

  db.prepare(
    `INSERT INTO room_participants (id, room_id, user_id, nickname, is_host, is_ready, is_connected, score, correct_count, joined_at)
     VALUES (?, ?, ?, ?, 0, 0, 1, 0, 0, ?)`
  ).run(crypto.randomUUID(), room.id, params.userId, params.nickname, new Date().toISOString());

  broadcastRoomState(room.id);
  return { ok: true, state: buildRoomState(room.id)! };
}

function attachSocketToRoom(ws: WebSocket, roomId: string): void {
  const meta = socketMeta.get(ws);
  if (!meta) return;

  if (meta.roomId && meta.roomId !== roomId) {
    detachSocketFromRoom(ws);
  }
  meta.roomId = roomId;
  let set = socketsByRoom.get(roomId);
  if (!set) {
    set = new Set();
    socketsByRoom.set(roomId, set);
  }
  set.add(ws);

  db.prepare(`UPDATE room_participants SET is_connected = 1 WHERE room_id = ? AND user_id = ?`).run(
    roomId,
    meta.userId
  );
  broadcastRoomState(roomId);
}

function detachSocketFromRoom(ws: WebSocket): void {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.roomId) return;
  const roomId = meta.roomId;
  const set = socketsByRoom.get(roomId);
  if (set) {
    set.delete(ws);
    if (set.size === 0) socketsByRoom.delete(roomId);
  }
  meta.roomId = null;

  // Check if user still has another open socket in this room
  const stillConnected =
    set &&
    Array.from(set).some((client) => {
      const m = socketMeta.get(client);
      return m?.userId === meta.userId && client.readyState === WebSocket.OPEN;
    });

  if (!stillConnected) {
    db.prepare(`UPDATE room_participants SET is_connected = 0 WHERE room_id = ? AND user_id = ?`).run(
      roomId,
      meta.userId
    );
    broadcastRoomState(roomId);
  }
}

export function attachMultiplayerWebSocket(server: HttpServer): void {
  const wss = new WebSocketServer({ server, path: '/ws/arena' });

  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const url = new URL(req.url || '/ws/arena', 'http://localhost');
    const tokenFromQuery = url.searchParams.get('token') || '';
    const cookieHeader = req.headers.cookie || '';
    const cookieMatch = cookieHeader.match(/(?:^|;\s*)nexora_session=([^;]+)/);
    const token = tokenFromQuery || (cookieMatch ? decodeURIComponent(cookieMatch[1]) : '');

    const user = getUserByToken(token);
    if (!user) {
      ws.send(JSON.stringify({ type: 'error', message: 'Unauthorized WebSocket session.' }));
      ws.close(4001, 'Unauthorized');
      return;
    }

    socketMeta.set(ws, { userId: user.id, nickname: user.nickname, roomId: null });
    ws.send(JSON.stringify({ type: 'connected', userId: user.id }));

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const meta = socketMeta.get(ws);
      if (!meta) return;

      if (msg.type === 'room:subscribe' && typeof msg.roomId === 'string') {
        const member = db
          .prepare(`SELECT id FROM room_participants WHERE room_id = ? AND user_id = ?`)
          .get(msg.roomId, meta.userId);
        if (!member) {
          ws.send(JSON.stringify({ type: 'error', message: 'Not a member of this room.' }));
          return;
        }
        attachSocketToRoom(ws, msg.roomId);
        const state = buildRoomState(msg.roomId);
        if (state) ws.send(JSON.stringify({ type: 'room:state', state }));
        return;
      }

      const roomId = typeof msg.roomId === 'string' ? msg.roomId : meta.roomId;
      if (!roomId) return;

      const member = db
        .prepare(`SELECT is_host, is_ready FROM room_participants WHERE room_id = ? AND user_id = ?`)
        .get(roomId, meta.userId) as { is_host: number; is_ready: number } | undefined;

      if (!member) {
        ws.send(JSON.stringify({ type: 'error', message: 'Membership verification failed.' }));
        return;
      }

      if (msg.type === 'player:ready') {
        const nextReady = typeof msg.ready === 'boolean' ? (msg.ready ? 1 : 0) : member.is_ready ? 0 : 1;
        db.prepare(`UPDATE room_participants SET is_ready = ? WHERE room_id = ? AND user_id = ?`).run(
          nextReady,
          roomId,
          meta.userId
        );
        broadcastRoomState(roomId);
        return;
      }

      if (msg.type === 'player:leave') {
        db.prepare(`DELETE FROM room_participants WHERE room_id = ? AND user_id = ?`).run(
          roomId,
          meta.userId
        );
        // Transfer host if host left and others remain
        if (member.is_host === 1) {
          const nextHost = db
            .prepare(`SELECT user_id FROM room_participants WHERE room_id = ? ORDER BY joined_at ASC LIMIT 1`)
            .get(roomId) as { user_id: string } | undefined;
          if (nextHost) {
            db.prepare(`UPDATE room_participants SET is_host = 1, is_ready = 1 WHERE room_id = ? AND user_id = ?`).run(
              roomId,
              nextHost.user_id
            );
            db.prepare(`UPDATE game_rooms SET host_user_id = ? WHERE id = ?`).run(
              nextHost.user_id,
              roomId
            );
          } else {
            clearRoomTimer(roomId);
            db.prepare(`UPDATE game_rooms SET status = 'expired' WHERE id = ?`).run(roomId);
          }
        }
        detachSocketFromRoom(ws);
        broadcastRoomState(roomId);
        ws.send(JSON.stringify({ type: 'room:left', roomId }));
        return;
      }

      if (msg.type === 'game:start') {
        if (member.is_host !== 1) {
          ws.send(JSON.stringify({ type: 'error', message: 'Only the Host can start the match.' }));
          return;
        }
        const room = db
          .prepare(`SELECT status FROM game_rooms WHERE id = ?`)
          .get(roomId) as { status: RoomStatus } | undefined;
        if (!room || room.status !== 'waiting') return;
        startQuestionAtIndex(roomId, 0);
        return;
      }

      if (msg.type === 'answer:submit') {
        const selectedIndex = Number(msg.selectedIndex);
        if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex > 3) return;

        const room = db
          .prepare(
            `SELECT phase, current_question_index, question_started_at, question_duration_sec
             FROM game_rooms WHERE id = ?`
          )
          .get(roomId) as
          | {
              phase: RoomPhase;
              current_question_index: number;
              question_started_at: number | null;
              question_duration_sec: number;
            }
          | undefined;

        if (!room || room.phase !== 'question' || room.current_question_index < 0) return;

        const existingAnswer = db
          .prepare(
            `SELECT id FROM player_answers WHERE room_id = ? AND user_id = ? AND question_index = ?`
          )
          .get(roomId, meta.userId, room.current_question_index);
        if (existingAnswer) return; // Idempotent duplicate prevention

        const rq = db
          .prepare(
            `SELECT question_id FROM room_questions WHERE room_id = ? AND question_order = ?`
          )
          .get(roomId, room.current_question_index) as { question_id: string } | undefined;
        if (!rq) return;

        const fullQ = getQuestionById(rq.question_id);
        if (!fullQ) return;

        const isCorrect = selectedIndex === fullQ.correctIndex;
        const elapsedSec = room.question_started_at
          ? Math.max(0, (Date.now() - room.question_started_at) / 1000)
          : room.question_duration_sec;
        const remainingRatio = Math.max(
          0,
          (room.question_duration_sec - elapsedSec) / room.question_duration_sec
        );
        const pointsAwarded = isCorrect ? Math.round(100 + remainingRatio * 50) : 0;

        db.prepare(
          `INSERT INTO player_answers (id, room_id, user_id, question_index, selected_index, is_correct, points_awarded, answered_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          crypto.randomUUID(),
          roomId,
          meta.userId,
          room.current_question_index,
          selectedIndex,
          isCorrect ? 1 : 0,
          pointsAwarded,
          Date.now()
        );

        if (pointsAwarded > 0 || isCorrect) {
          db.prepare(
            `UPDATE room_participants
             SET score = score + ?, correct_count = correct_count + ?
             WHERE room_id = ? AND user_id = ?`
          ).run(pointsAwarded, isCorrect ? 1 : 0, roomId, meta.userId);
        }

        // Check if all connected participants have answered
        const connectedCount = (
          db
            .prepare(
              `SELECT COUNT(*) AS cnt FROM room_participants WHERE room_id = ? AND is_connected = 1`
            )
            .get(roomId) as { cnt: number }
        ).cnt;

        const answeredCount = (
          db
            .prepare(
              `SELECT COUNT(*) AS cnt FROM player_answers WHERE room_id = ? AND question_index = ?`
            )
            .get(roomId, room.current_question_index) as { cnt: number }
        ).cnt;

        if (connectedCount > 0 && answeredCount >= connectedCount) {
          clearRoomTimer(roomId);
          db.prepare(`UPDATE game_rooms SET phase = 'reveal' WHERE id = ?`).run(roomId);
        }

        broadcastRoomState(roomId);
        return;
      }

      if (msg.type === 'game:next') {
        if (member.is_host !== 1) {
          ws.send(JSON.stringify({ type: 'error', message: 'Only the Host can advance questions.' }));
          return;
        }
        const room = db
          .prepare(`SELECT phase, current_question_index FROM game_rooms WHERE id = ?`)
          .get(roomId) as { phase: RoomPhase; current_question_index: number } | undefined;
        if (!room || room.phase !== 'reveal') return;
        startQuestionAtIndex(roomId, room.current_question_index + 1);
        return;
      }

      if (msg.type === 'game:rematch') {
        if (member.is_host !== 1) {
          ws.send(JSON.stringify({ type: 'error', message: 'Only the Host can reset the room.' }));
          return;
        }
        const room = db
          .prepare(`SELECT category, difficulty, question_count FROM game_rooms WHERE id = ?`)
          .get(roomId) as
          | { category: ArenaCategory; difficulty: ArenaDifficulty; question_count: number }
          | undefined;
        if (!room) return;

        clearRoomTimer(roomId);
        const chosen = selectQuestions(room.category, room.difficulty, room.question_count);
        db.prepare(`DELETE FROM room_questions WHERE room_id = ?`).run(roomId);
        db.prepare(`DELETE FROM player_answers WHERE room_id = ?`).run(roomId);

        const insertQ = db.prepare(
          `INSERT INTO room_questions (id, room_id, question_order, question_id) VALUES (?, ?, ?, ?)`
        );
        chosen.forEach((q, idx) => {
          insertQ.run(crypto.randomUUID(), roomId, idx, q.id);
        });

        db.prepare(
          `UPDATE game_rooms
           SET status = 'waiting', phase = 'lobby', current_question_index = -1, question_started_at = NULL, question_count = ?
           WHERE id = ?`
        ).run(chosen.length, roomId);

        db.prepare(
          `UPDATE room_participants
           SET score = 0, correct_count = 0, is_ready = CASE WHEN is_host = 1 THEN 1 ELSE 0 END
           WHERE room_id = ?`
        ).run(roomId);

        broadcastRoomState(roomId);
      }
    });

    ws.on('close', () => {
      detachSocketFromRoom(ws);
    });
  });
}
