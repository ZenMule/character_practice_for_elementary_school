import { NEURAL_AUDIO_MANIFEST } from '../data/audioManifest';

const PREFERRED_VOICE_KEY = 'hanzi_forge_preferred_voice_v1';
const USE_NEURAL_AUDIO_KEY = 'hanzi_forge_use_neural_audio_v1';

let playbackToken = 0;

// Web Audio API state (reliable across iOS Safari PWA, Android, macOS, Windows, and Service Workers)
let sharedAudioCtx: AudioContext | null = null;
let audioCtxUnlocked = false;
let activeBufferSource: AudioBufferSourceNode | null = null;
const decodedBufferCache = new Map<string, AudioBuffer>();
const inFlightDecodes = new Map<string, Promise<AudioBuffer>>();

// Single reusable HTMLAudioElement fallback (avoids iOS multi-element gesture locks)
let sharedAudioEl: HTMLAudioElement | null = null;

// Web Speech API state (prevents Chrome/Safari GC drops and cancel/speak race bugs)
let activeUtterance: SpeechSynthesisUtterance | null = null;
let pendingSpeakTimer: number | null = null;
let speechWatchdogTimer: number | null = null;

export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedAudioCtx) return sharedAudioCtx;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    sharedAudioCtx = new Ctor();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function getAudioContext(): AudioContext | null {
  return getSharedAudioContext();
}

/**
 * Unlocks Web Audio on the first user tap/keypress so iOS Safari and mobile PWAs
 * allow playback even after async fetch/decode or stroke-completion callbacks.
 */
function unlockAudioPlayback(): void {
  if (typeof window === 'undefined') return;

  // On iOS 17+, request 'playback' audio session so sounds still play if the side Silent switch is on
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore unsupported browsers
  }

  const ctx = getAudioContext();
  if (ctx) {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        // Will retry on next gesture
      });
    }
    if (!audioCtxUnlocked) {
      try {
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
        audioCtxUnlocked = true;
      } catch {
        // Non-fatal
      }
    }
  }

  // Warm up browser voice list early
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.getVoices();
    } catch {
      // Ignore
    }
  }
}

if (typeof window !== 'undefined') {
  const gestureOpts: AddEventListenerOptions = { capture: true, passive: true };
  window.addEventListener('pointerdown', unlockAudioPlayback, gestureOpts);
  window.addEventListener('touchstart', unlockAudioPlayback, gestureOpts);
  window.addEventListener('keydown', unlockAudioPlayback, gestureOpts);
}

/**
 * Scores a browser SpeechSynthesisVoice for Mandarin tone naturalness.
 * Prefers Neural / Natural / Premium / Enhanced / Siri voices over robotic Compact voices.
 * (The 900ms watchdog in speakUtteranceInternal automatically falls back to a local voice
 * if an online/cloud voice is unavailable offline.)
 */
function scoreVoice(voice: SpeechSynthesisVoice): number {
  const lang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  let score = 0;

  if (lang === 'zh-cn' || lang === 'cmn-hans-cn') {
    score += 120;
  } else if (lang.startsWith('zh-hans') || lang.startsWith('cmn')) {
    score += 90;
  } else if (lang.startsWith('zh')) {
    score += 40;
  } else {
    return -1;
  }

  // Strongly prefer neural / natural / enhanced / Siri voices for authentic Mandarin tones
  if (name.includes('neural') || name.includes('natural')) score += 110;
  if (name.includes('xiaoxiao') || name.includes('xiaoyi') || name.includes('yunxi')) score += 95;
  if (name.includes('premium') || name.includes('enhanced')) score += 85;
  if (name.includes('siri')) score += 80;
  if (name.includes('google') && name.includes('普通话')) score += 65;

  // Prefer on-device voices among equal-tier voices, but do not bury neural voices under compact ones
  if (voice.localService) {
    score += 30;
  }

  if (
    name.includes('tingting') ||
    name.includes('ting-ting') ||
    name.includes('yushu') ||
    name.includes('yu-shu') ||
    name.includes('lili') ||
    name.includes('li-mu') ||
    name.includes('huihui') ||
    name.includes('yaoyao') ||
    name.includes('kangkang')
  ) {
    score += 20;
  }

  // Heavily penalize robotic low-bitrate compact voices
  if (name.includes('compact')) score -= 60;

  return score;
}

export function getChineseVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  return voices
    .map((voice) => ({ voice, score: scoreVoice(voice) }))
    .filter((item) => item.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.voice);
}

export function getPreferredVoiceURI(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(PREFERRED_VOICE_KEY) || '';
}

export function setPreferredVoiceURI(voiceURI: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (voiceURI) {
      window.localStorage.setItem(PREFERRED_VOICE_KEY, voiceURI);
    } else {
      window.localStorage.removeItem(PREFERRED_VOICE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function isNeuralAudioEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  return window.localStorage.getItem(USE_NEURAL_AUDIO_KEY) !== 'false';
}

export function setNeuralAudioEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(USE_NEURAL_AUDIO_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore
  }
}

export function hasNeuralClip(text: string): boolean {
  return Boolean(NEURAL_AUDIO_MANIFEST[text]);
}

function clearSpeechTimers(): void {
  if (pendingSpeakTimer !== null) {
    window.clearTimeout(pendingSpeakTimer);
    pendingSpeakTimer = null;
  }
  if (speechWatchdogTimer !== null) {
    window.clearTimeout(speechWatchdogTimer);
    speechWatchdogTimer = null;
  }
}

/**
 * Stops active audio playback. Returns true if Web Speech was actively busy
 * and had to be canceled (so callers can avoid Chrome/Safari cancel+speak races).
 */
function stopCurrentPlayback(): boolean {
  clearSpeechTimers();

  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // Ignore already-stopped source
    }
    activeBufferSource = null;
  }

  if (sharedAudioEl) {
    try {
      sharedAudioEl.pause();
      if (sharedAudioEl.readyState >= 1) {
        sharedAudioEl.currentTime = 0;
      }
    } catch {
      // Ignore
    }
  }

  let canceledSpeech = false;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      const synth = window.speechSynthesis;
      if (synth.speaking || synth.pending) {
        synth.cancel();
        canceledSpeech = true;
      }
    } catch {
      // Ignore
    }
  }
  activeUtterance = null;
  return canceledSpeech;
}

function pickBestChineseVoice(
  overrideURI?: string,
  localOnly = false
): SpeechSynthesisVoice | null {
  const ranked = getChineseVoices();
  if (!ranked.length) return null;

  if (!localOnly) {
    const targetURI = overrideURI ?? getPreferredVoiceURI();
    if (targetURI) {
      const exact = ranked.find((v) => v.voiceURI === targetURI);
      if (exact) return exact;
    }
  }

  if (localOnly) {
    return ranked.find((v) => v.localService) ?? null;
  }

  return ranked[0];
}

function speakUtteranceInternal(
  text: string,
  rate: number,
  token: number,
  voice: SpeechSynthesisVoice | null,
  allowRetry: boolean
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  if (token !== playbackToken) return;

  const synth = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  utterance.rate = rate;
  // Keep pitch neutral (1.0) so Mandarin tone contours remain accurate
  utterance.pitch = 1.0;
  if (voice) {
    utterance.voice = voice;
  }

  let started = false;
  let finished = false;

  const triggerFallback = () => {
    if (!allowRetry || finished || token !== playbackToken) return;
    finished = true;
    clearSpeechTimers();
    try {
      if (synth.speaking || synth.pending) synth.cancel();
    } catch {
      // Ignore
    }
    // Retry once using a guaranteed local voice (or system default zh-CN if none listed)
    const localVoice = pickBestChineseVoice(undefined, true);
    const nextVoice = localVoice && localVoice.voiceURI !== voice?.voiceURI ? localVoice : null;
    pendingSpeakTimer = window.setTimeout(() => {
      pendingSpeakTimer = null;
      speakUtteranceInternal(text, rate, token, nextVoice, false);
    }, 60);
  };

  utterance.onstart = () => {
    started = true;
    if (speechWatchdogTimer !== null) {
      window.clearTimeout(speechWatchdogTimer);
      speechWatchdogTimer = null;
    }
  };

  utterance.onend = () => {
    finished = true;
    clearSpeechTimers();
    if (activeUtterance === utterance) {
      activeUtterance = null;
    }
  };

  utterance.onerror = (ev) => {
    const errCode = (ev as SpeechSynthesisErrorEvent).error;
    if (errCode === 'canceled' || errCode === 'interrupted') {
      finished = true;
      clearSpeechTimers();
      return;
    }
    triggerFallback();
  };

  // Hold strong reference to prevent premature GC in Chrome & Safari
  activeUtterance = utterance;

  try {
    if (synth.paused) {
      synth.resume();
    }
    synth.speak(utterance);
  } catch {
    triggerFallback();
    return;
  }

  // Watchdog: if a remote/cloud or wedged voice fails to start within 900ms, auto-recover
  if (allowRetry) {
    speechWatchdogTimer = window.setTimeout(() => {
      speechWatchdogTimer = null;
      if (!started && !finished && token === playbackToken) {
        triggerFallback();
      }
    }, 900);
  }
}

export function speakWithWebSpeech(
  text: string,
  rate = 1.0,
  overrideVoiceURI?: string
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  const trimmed = text.trim();
  if (!trimmed) return false;

  const token = ++playbackToken;
  const canceledBusySpeech = stopCurrentPlayback();
  const voice = pickBestChineseVoice(overrideVoiceURI, false);

  if (canceledBusySpeech) {
    // Small tick after cancel() prevents Chrome & Safari from dropping the new utterance
    pendingSpeakTimer = window.setTimeout(() => {
      pendingSpeakTimer = null;
      speakUtteranceInternal(trimmed, rate, token, voice, true);
    }, 55);
  } else {
    // Synchronous speak inside user gesture (critical for iOS Safari)
    speakUtteranceInternal(trimmed, rate, token, voice, true);
  }
  return true;
}

function decodeAudioArrayBuffer(
  ctx: AudioContext,
  arrayBuffer: ArrayBuffer
): Promise<AudioBuffer> {
  // Slice buffer to avoid detached-buffer issues on Safari
  const copy = arrayBuffer.slice(0);
  return new Promise((resolve, reject) => {
    let settled = false;
    const onOk = (buf: AudioBuffer) => {
      if (!settled) {
        settled = true;
        resolve(buf);
      }
    };
    const onErr = (err: unknown) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };
    try {
      const maybePromise = ctx.decodeAudioData(copy, onOk, onErr);
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(onOk, onErr);
      }
    } catch (err) {
      onErr(err);
    }
  });
}

async function loadDecodedClip(ctx: AudioContext, clipUrl: string): Promise<AudioBuffer> {
  const cached = decodedBufferCache.get(clipUrl);
  if (cached) return cached;

  let pending = inFlightDecodes.get(clipUrl);
  if (!pending) {
    pending = fetch(clipUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((buf) => decodeAudioArrayBuffer(ctx, buf))
      .then((decoded) => {
        decodedBufferCache.set(clipUrl, decoded);
        inFlightDecodes.delete(clipUrl);
        return decoded;
      })
      .catch((err) => {
        inFlightDecodes.delete(clipUrl);
        throw err;
      });
    inFlightDecodes.set(clipUrl, pending);
  }
  return pending;
}

function playDecodedBuffer(
  ctx: AudioContext,
  buffer: AudioBuffer,
  token: number
): void {
  if (token !== playbackToken) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  // Always keep Web Audio playbackRate at 1.0 so pitch & Mandarin tone contours are never warped!
  source.playbackRate.value = 1.0;
  source.connect(ctx.destination);
  source.onended = () => {
    if (activeBufferSource === source) {
      activeBufferSource = null;
    }
  };
  activeBufferSource = source;
  source.start(0);
}

function playViaFallbackAudioElement(
  clipUrl: string,
  fallbackText: string,
  rate: number,
  token: number
): void {
  if (typeof Audio === 'undefined') {
    speakWithWebSpeech(fallbackText, rate);
    return;
  }
  try {
    if (!sharedAudioEl) {
      sharedAudioEl = new Audio();
      sharedAudioEl.preload = 'auto';
    }
    const el = sharedAudioEl as HTMLAudioElement & {
      preservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
      mozPreservesPitch?: boolean;
    };
    el.pause();
    el.src = clipUrl;
    // Preserve vocal pitch when slowed down so Mandarin tone contours remain authentic
    el.preservesPitch = true;
    el.webkitPreservesPitch = true;
    el.mozPreservesPitch = true;
    el.playbackRate = rate < 0.95 ? Math.max(0.82, rate) : 1.0;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (token === playbackToken) {
          speakWithWebSpeech(fallbackText, rate);
        }
      });
    }
  } catch {
    if (token === playbackToken) {
      speakWithWebSpeech(fallbackText, rate);
    }
  }
}

/**
 * Plays Mandarin audio using pre-generated neural MP3 clips via Web Audio API at natural 1.0x
 * speed (zero latency, accurate pitch), using pitch-preserving <audio> when slow playback is
 * requested, and falling back cleanly to the best available Web Speech voice.
 */
export function speakChinese(text: string, rate = 1.0): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;

  const rawClipUrl = NEURAL_AUDIO_MANIFEST[trimmed];
  const baseUrl = import.meta.env.BASE_URL || './';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const clipUrl = rawClipUrl ? `${normalizedBase}${rawClipUrl.replace(/^\//, '')}` : '';

  if (clipUrl && isNeuralAudioEnabled()) {
    const token = ++playbackToken;
    stopCurrentPlayback();

    // For intentionally slowed playback (e.g. "慢读"), use HTMLAudioElement with preservesPitch=true
    // because Web Audio AudioBufferSourceNode.playbackRate shifts pitch and distorts Mandarin tones.
    if (rate < 0.95) {
      playViaFallbackAudioElement(clipUrl, trimmed, rate, token);
      return true;
    }

    const ctx = getAudioContext();
    if (ctx) {
      // Resume synchronously inside the user gesture before any await
      const resumePromise =
        ctx.state === 'suspended' ? ctx.resume().catch(() => {}) : Promise.resolve();

      const cached = decodedBufferCache.get(clipUrl);
      if (cached && ctx.state === 'running') {
        try {
          playDecodedBuffer(ctx, cached, token);
          return true;
        } catch {
          // Fall through to async path
        }
      }

      Promise.all([resumePromise, loadDecodedClip(ctx, clipUrl)])
        .then(([, decoded]) => {
          if (token !== playbackToken) return;
          if (ctx.state === 'suspended') {
            return ctx.resume().then(() => playDecodedBuffer(ctx, decoded, token));
          }
          playDecodedBuffer(ctx, decoded, token);
        })
        .catch(() => {
          if (token === playbackToken) {
            playViaFallbackAudioElement(clipUrl, trimmed, rate, token);
          }
        });
      return true;
    }

    playViaFallbackAudioElement(clipUrl, trimmed, rate, token);
    return true;
  }

  return speakWithWebSpeech(trimmed, rate);
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    getChineseVoices();
  };
}
