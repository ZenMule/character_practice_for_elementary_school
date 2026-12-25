import { NEURAL_AUDIO_MANIFEST } from '../data/audioManifest';

const PREFERRED_VOICE_KEY = 'hanzi_forge_preferred_voice_v1';
const USE_NEURAL_AUDIO_KEY = 'hanzi_forge_use_neural_audio_v1';

let activeAudioEl: HTMLAudioElement | null = null;
const audioBufferCache = new Map<string, HTMLAudioElement>();

/**
 * Scores a browser SpeechSynthesisVoice so Natural/Neural/Enhanced/Premium
 * Mainland Mandarin voices rank well above basic compact system voices.
 */
function scoreVoice(voice: SpeechSynthesisVoice): number {
  const lang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  let score = 0;

  if (lang === 'zh-cn' || lang === 'cmn-hans-cn') {
    score += 100;
  } else if (lang.startsWith('zh-hans') || lang.startsWith('cmn')) {
    score += 80;
  } else if (lang.startsWith('zh')) {
    score += 40;
  } else {
    return -1;
  }

  // Strongly prefer neural / natural / enhanced / premium voices
  if (name.includes('natural')) score += 60;
  if (name.includes('neural')) score += 60;
  if (name.includes('premium')) score += 55;
  if (name.includes('enhanced')) score += 50;
  if (name.includes('xiaoxiao') || name.includes('yunxi') || name.includes('xiaoyi')) score += 45;
  if (name.includes('google') && name.includes('普通话')) score += 40;
  if (name.includes('online')) score += 25;
  if (name.includes('compact')) score -= 35;

  // Well-regarded macOS/iOS Mandarin voices
  if (name.includes('tingting') || name.includes('ting-ting')) score += 10;
  if (name.includes('lili') || name.includes('yu-shu') || name.includes('meijia')) score += 10;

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

function stopCurrentPlayback(): void {
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // Ignore
    }
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

function pickBestChineseVoice(overrideURI?: string): SpeechSynthesisVoice | null {
  const ranked = getChineseVoices();
  if (!ranked.length) return null;

  const targetURI = overrideURI ?? getPreferredVoiceURI();
  if (targetURI) {
    const exact = ranked.find((v) => v.voiceURI === targetURI);
    if (exact) return exact;
  }
  return ranked[0];
}

export function speakWithWebSpeech(
  text: string,
  rate = 0.9,
  overrideVoiceURI?: string
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  try {
    stopCurrentPlayback();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = rate;
    // Keep pitch neutral (1.0) so Mandarin tone contours remain accurate
    utterance.pitch = 1.0;
    const voice = pickBestChineseVoice(overrideVoiceURI);
    if (voice) {
      utterance.voice = voice;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

/**
 * Plays Mandarin audio using pre-generated neural MP3 clips first (zero latency,
 * studio-clear tones, offline-ready), falling back smoothly to the highest-ranked
 * browser SpeechSynthesis voice for custom parent-added words.
 */
export function speakChinese(text: string, rate = 0.9): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;

  const rawClipUrl = NEURAL_AUDIO_MANIFEST[trimmed];
  const baseUrl = import.meta.env.BASE_URL || './';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const clipUrl = rawClipUrl ? `${normalizedBase}${rawClipUrl.replace(/^\//, '')}` : '';
  if (clipUrl && isNeuralAudioEnabled() && typeof Audio !== 'undefined') {
    try {
      stopCurrentPlayback();
      let audio = audioBufferCache.get(clipUrl);
      if (!audio) {
        audio = new Audio(clipUrl);
        audio.preload = 'auto';
        audioBufferCache.set(clipUrl, audio);
      }
      audio.currentTime = 0;
      audio.playbackRate = rate < 0.85 ? 0.9 : 1.0;
      activeAudioEl = audio;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Graceful fallback to Web Speech if audio clip fails to load/play
          speakWithWebSpeech(trimmed, rate);
        });
      }
      return true;
    } catch {
      // Fallback below
    }
  }

  return speakWithWebSpeech(trimmed, rate);
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    getChineseVoices();
  };
}
