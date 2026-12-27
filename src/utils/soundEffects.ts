import { getSharedAudioContext } from './speech';

const SFX_ENABLED_KEY = 'hanzi_forge_sfx_enabled_v1';

export function isSfxEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  return window.localStorage.getItem(SFX_ENABLED_KEY) !== 'false';
}

export function setSfxEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SFX_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

function withActiveContext(fn: (ctx: AudioContext, now: number) => void): void {
  if (!isSfxEnabled()) return;
  const ctx = getSharedAudioContext();
  if (!ctx) return;

  const run = () => {
    try {
      fn(ctx, ctx.currentTime);
    } catch {
      // Non-fatal audio synthesis error
    }
  };

  if (ctx.state === 'suspended') {
    ctx.resume().then(run).catch(() => {});
  } else {
    run();
  }
}

function playToneNote(
  ctx: AudioContext,
  opts: {
    freq: number;
    endFreq?: number;
    startTime: number;
    duration: number;
    volume: number;
    type?: OscillatorType;
  }
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type ?? 'triangle';
  osc.frequency.setValueAtTime(opts.freq, opts.startTime);
  if (opts.endFreq && opts.endFreq !== opts.freq) {
    osc.frequency.exponentialRampToValueAtTime(opts.endFreq, opts.startTime + opts.duration);
  }

  gain.gain.setValueAtTime(0.0001, opts.startTime);
  gain.gain.linearRampToValueAtTime(opts.volume, opts.startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(opts.startTime);
  osc.stop(opts.startTime + opts.duration + 0.02);
}

/**
 * Crisp tactile pop when tapping a pinyin/component/tone tile.
 */
export function playTileTap(): void {
  withActiveContext((ctx, now) => {
    playToneNote(ctx, {
      freq: 520,
      endFreq: 680,
      startTime: now,
      duration: 0.055,
      volume: 0.08,
      type: 'sine',
    });
  });
}

/**
 * Duolingo-inspired bright ascending chime for correct answers!
 * Gently climbs in pitch with streak count for extra excitement.
 */
export function playCorrectChime(streak = 1): void {
  withActiveContext((ctx, now) => {
    // Semitone climb up to +5 semitones on hot streaks
    const semitoneBoost = Math.min(Math.max(0, streak - 1), 5);
    const mult = Math.pow(2, semitoneBoost / 12);

    const n1 = 587.33 * mult; // D5
    const n2 = 880.0 * mult; // A5
    const sparkle = 1174.66 * mult; // D6

    // Warm marimba-bell fundamental + bright harmonic overtone
    playToneNote(ctx, {
      freq: n1,
      startTime: now,
      duration: 0.16,
      volume: 0.18,
      type: 'triangle',
    });
    playToneNote(ctx, {
      freq: n1 * 2,
      startTime: now,
      duration: 0.1,
      volume: 0.05,
      type: 'sine',
    });

    playToneNote(ctx, {
      freq: n2,
      startTime: now + 0.095,
      duration: 0.28,
      volume: 0.2,
      type: 'triangle',
    });
    playToneNote(ctx, {
      freq: sparkle,
      startTime: now + 0.11,
      duration: 0.24,
      volume: 0.08,
      type: 'sine',
    });
  });
}

/**
 * Cheerful 4-note major fanfare for streak milestones, dojo completions, and badges.
 */
export function playCelebrationFanfare(): void {
  withActiveContext((ctx, now) => {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const t = now + i * 0.09;
      const isLast = i === notes.length - 1;
      playToneNote(ctx, {
        freq,
        startTime: t,
        duration: isLast ? 0.45 : 0.18,
        volume: isLast ? 0.22 : 0.16,
        type: 'triangle',
      });
      playToneNote(ctx, {
        freq: freq * 2,
        startTime: t,
        duration: isLast ? 0.35 : 0.11,
        volume: 0.055,
        type: 'sine',
      });
    });
  });
}

/**
 * Gentle, playful low double-boop when an answer needs another try.
 */
export function playWrongBuzz(): void {
  withActiveContext((ctx, now) => {
    playToneNote(ctx, {
      freq: 280,
      endFreq: 245,
      startTime: now,
      duration: 0.13,
      volume: 0.14,
      type: 'triangle',
    });
    playToneNote(ctx, {
      freq: 220,
      endFreq: 195,
      startTime: now + 0.11,
      duration: 0.18,
      volume: 0.15,
      type: 'triangle',
    });
  });
}

/**
 * Rising pentatonic pluck for each correct handwriting stroke in the Writing Dojo.
 */
export function playStrokeDing(strokeNum: number): void {
  withActiveContext((ctx, now) => {
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const freq = pentatonic[strokeNum % pentatonic.length];
    playToneNote(ctx, {
      freq,
      startTime: now,
      duration: 0.13,
      volume: 0.11,
      type: 'sine',
    });
  });
}
