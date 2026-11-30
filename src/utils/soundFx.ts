let audioCtx: AudioContext | null = null;
const MUTE_KEY = 'nexora_muted';

export function isSoundMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined' || isSoundMuted()) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(freq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.06, delay = 0): void {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const soundFx = {
  click(): void {
    tone(440, 0.06, 'triangle', 0.035);
  },
  tick(): void {
    tone(660, 0.05, 'sine', 0.025);
  },
  correct(): void {
    tone(523.25, 0.14, 'triangle', 0.06, 0);
    tone(659.25, 0.18, 'triangle', 0.06, 0.09);
  },
  wrong(): void {
    tone(220, 0.16, 'sawtooth', 0.04, 0);
    tone(174.61, 0.22, 'sawtooth', 0.035, 0.11);
  },
  victory(): void {
    tone(523.25, 0.15, 'triangle', 0.06, 0);
    tone(659.25, 0.15, 'triangle', 0.06, 0.1);
    tone(783.99, 0.2, 'triangle', 0.06, 0.2);
    tone(1046.5, 0.35, 'triangle', 0.07, 0.32);
  },
};
