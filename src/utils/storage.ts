import {
  BadgeDef,
  CharMastery,
  DailyStudyDay,
  Deck,
  MistakeCategory,
  MistakeRecord,
  QuestTab,
  UserProgress,
} from '../types';
import { createMistakeRecord, getTodayDateString } from './mistakes';

const PROGRESS_KEY = 'hanzi_forge_progress_v1';
const CUSTOM_DECKS_KEY = 'hanzi_forge_custom_decks_v1';
const ACTIVE_DECK_KEY = 'hanzi_forge_active_deck_v1';

export const BADGES: BadgeDef[] = [
  {
    id: 'spark_starter',
    title: '答对5个音节',
    chineseTitle: '初燃火花',
    description: '在键盘闯关中准确打出 5 个拼音音节',
    icon: '🔥',
  },
  {
    id: 'streak_5',
    title: '连对5次',
    chineseTitle: '五连击匠人',
    description: '在键盘闯关中达成 5 连击',
    icon: '⚡',
  },
  {
    id: 'streak_12',
    title: '连对12次',
    chineseTitle: '十二连翠锤',
    description: '在键盘闯关中零失误达成 12 连击',
    icon: '🔨',
  },
  {
    id: 'umlaut_hero',
    title: '攻克 ü / v',
    chineseTitle: '小ü驯服师',
    description: '正确打出带 ü / v 规则的字（如 绿 lv4、雪 xue3）',
    icon: '🎯',
  },
  {
    id: 'speed_sprinter',
    title: '限时80分+',
    chineseTitle: '疾风铸字',
    description: '在 60 秒限时冲刺中获得 80 分以上',
    icon: '🚀',
  },
  {
    id: 'dojo_graduate',
    title: '完成一轮习字',
    chineseTitle: '墨铁宗师',
    description: '完成一整轮三阶习字练习',
    icon: '🖌️',
  },
];

const DEFAULT_PROGRESS: UserProgress = {
  mastery: {},
  unlockedBadges: [],
  bestTypingStreak: 0,
  bestTimedScore: 0,
  totalForged: 0,
  dojoSessionsCompleted: 0,
  dailyGoalChars: 12,
  mistakes: [],
  mistakeCounts: {},
  dailyLogs: {},
};

export function createEmptyMastery(): CharMastery {
  return {
    pinyinScore: 0,
    pinyinAttempts: 0,
    pinyinCorrect: 0,
    writingScore: 0,
    writingAttempts: 0,
    writingCorrect: 0,
  };
}

function getOrCreateTodayLog(dailyLogs: Record<string, DailyStudyDay>): DailyStudyDay {
  const today = getTodayDateString();
  const existing = dailyLogs[today];
  if (existing) {
    return {
      ...existing,
      completedChars: Array.isArray(existing.completedChars) ? existing.completedChars : [],
    };
  }
  return {
    date: today,
    activeSeconds: 0,
    completedChars: [],
    mistakesCount: 0,
  };
}

export function loadProgress(): UserProgress {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      mastery: parsed.mastery ?? {},
      unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges : [],
      dailyGoalChars:
        typeof parsed.dailyGoalChars === 'number' && parsed.dailyGoalChars >= 5
          ? parsed.dailyGoalChars
          : 12,
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
      mistakeCounts: parsed.mistakeCounts ?? {},
      dailyLogs: parsed.dailyLogs ?? {},
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: UserProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Updates either `pinyin` or `writing` mastery for a single character,
 * and records daily completed characters when answered correctly.
 */
export function updateCharMastery(
  current: UserProgress,
  char: string,
  domain: 'pinyin' | 'writing',
  isCorrect: boolean,
  weight = 1
): UserProgress {
  const prev = current.mastery[char] ?? createEmptyMastery();
  const nextChar: CharMastery = { ...prev, lastPracticed: Date.now() };

  if (domain === 'pinyin') {
    nextChar.pinyinAttempts += 1;
    if (isCorrect) {
      nextChar.pinyinCorrect += 1;
      const gain = Math.round(24 * weight);
      nextChar.pinyinScore = Math.min(100, prev.pinyinScore + gain);
    } else {
      const loss = Math.round(12 * weight);
      nextChar.pinyinScore = Math.max(0, prev.pinyinScore - loss);
    }
  } else {
    nextChar.writingAttempts += 1;
    if (isCorrect) {
      nextChar.writingCorrect += 1;
      const gain = Math.round(24 * weight);
      nextChar.writingScore = Math.min(100, prev.writingScore + gain);
    } else {
      const loss = Math.round(10 * weight);
      nextChar.writingScore = Math.max(0, prev.writingScore - loss);
    }
  }

  const today = getTodayDateString();
  const todayLog = getOrCreateTodayLog(current.dailyLogs);
  let nextDailyLogs = current.dailyLogs;

  if (isCorrect && char && !todayLog.completedChars.includes(char)) {
    nextDailyLogs = {
      ...current.dailyLogs,
      [today]: {
        ...todayLog,
        completedChars: [...todayLog.completedChars, char],
      },
    };
  }

  return {
    ...current,
    mastery: {
      ...current.mastery,
      [char]: nextChar,
    },
    dailyLogs: nextDailyLogs,
  };
}

/**
 * Appends a categorized mistake record for parent diagnostics and increments today's mistake counter.
 */
export function appendMistakeRecord(
  current: UserProgress,
  params: {
    char: string;
    word: string;
    targetPinyin: string;
    mode: QuestTab;
    category: MistakeCategory;
    expected: string;
    actual: string;
  }
): UserProgress {
  const record: MistakeRecord = createMistakeRecord(params);
  const nextMistakes = [record, ...current.mistakes].slice(0, 250);
  const nextCounts = {
    ...current.mistakeCounts,
    [params.category]: (current.mistakeCounts[params.category] ?? 0) + 1,
  };

  const today = getTodayDateString();
  const todayLog = getOrCreateTodayLog(current.dailyLogs);

  return {
    ...current,
    mistakes: nextMistakes,
    mistakeCounts: nextCounts,
    dailyLogs: {
      ...current.dailyLogs,
      [today]: {
        ...todayLog,
        mistakesCount: todayLog.mistakesCount + 1,
      },
    },
  };
}

/**
 * Adds active study seconds to today's study log (keeping recent 60 days).
 */
export function addTodayActiveSeconds(current: UserProgress, secondsDelta: number): UserProgress {
  if (secondsDelta <= 0) return current;
  const today = getTodayDateString();
  const todayLog = getOrCreateTodayLog(current.dailyLogs);
  const nextLogs: Record<string, DailyStudyDay> = {
    ...current.dailyLogs,
    [today]: {
      ...todayLog,
      activeSeconds: todayLog.activeSeconds + secondsDelta,
    },
  };

  // Prune logs older than 60 entries to keep localStorage compact
  const keys = Object.keys(nextLogs).sort();
  if (keys.length > 60) {
    for (const oldKey of keys.slice(0, keys.length - 60)) {
      delete nextLogs[oldKey];
    }
  }

  return {
    ...current,
    dailyLogs: nextLogs,
  };
}

export function loadCustomDecks(): Deck[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_DECKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomDecks(decks: Deck[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_DECKS_KEY, JSON.stringify(decks));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveDeckId(fallbackId: string): string {
  if (typeof window === 'undefined') return fallbackId;
  return window.localStorage.getItem(ACTIVE_DECK_KEY) || fallbackId;
}

export function saveActiveDeckId(deckId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACTIVE_DECK_KEY, deckId);
  } catch {
    // Ignore
  }
}

export function resetAllProgress(): UserProgress {
  saveProgress(DEFAULT_PROGRESS);
  return DEFAULT_PROGRESS;
}
