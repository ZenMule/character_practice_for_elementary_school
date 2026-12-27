import { DailyPlanState, DailyStudyDay, Deck, DeckEntry, MasteryMap, MistakeRecord } from '../types';
import { getTodayDateString } from './mistakes';

const DAILY_PLAN_MAP_KEY = 'hanzi_forge_daily_plans_by_deck_v2';

export const DAILY_GOAL_PRESETS = [
  { count: 8, minutesLabel: '约 8 分钟', desc: '轻松启蒙' },
  { count: 12, minutesLabel: '约 10–15 分钟', desc: '每日推荐' },
  { count: 15, minutesLabel: '约 15 分钟', desc: '稳步提升' },
  { count: 20, minutesLabel: '约 20 分钟', desc: '周末加餐' },
] as const;

export function loadStoredDailyPlan(sourceDeckId?: string): DailyPlanState | null {
  if (typeof window === 'undefined' || !sourceDeckId) return null;
  try {
    const raw = window.localStorage.getItem(DAILY_PLAN_MAP_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, DailyPlanState>;
    const parsed = map?.[sourceDeckId];
    if (!parsed || typeof parsed.date !== 'string' || !Array.isArray(parsed.chars)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredDailyPlan(plan: DailyPlanState): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(DAILY_PLAN_MAP_KEY);
    const map: Record<string, DailyPlanState> = raw ? JSON.parse(raw) : {};
    // Keep only today's plans so storage stays tiny
    const today = getTodayDateString();
    const cleaned: Record<string, DailyPlanState> = {};
    for (const [k, v] of Object.entries(map)) {
      if (v && v.date === today) cleaned[k] = v;
    }
    cleaned[plan.sourceDeckId] = plan;
    window.localStorage.setItem(DAILY_PLAN_MAP_KEY, JSON.stringify(cleaned));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Generates a balanced 10–15 minute daily learning list from a full deck:
 *  - ~40% Mistake / Weak Review (characters with recent mistakes or low mastery)
 *  - ~50% Fresh New Characters (introduced steadily in curriculum order)
 *  - ~10% Confidence / Retention Refresh (already-mastered characters)
 *
 * Ensures young learners are never overwhelmed by 100–300+ characters at once.
 */
export function generateBalancedDailyPlan(params: {
  deck: Deck;
  mastery: MasteryMap;
  mistakes: MistakeRecord[];
  targetCount: number;
  round?: number;
  excludeChars?: string[];
}): DailyPlanState {
  const { deck, mastery, mistakes, targetCount, round = 1, excludeChars = [] } = params;
  const today = getTodayDateString();
  const limit = Math.min(targetCount, deck.entries.length);
  const excludeSet = new Set(excludeChars);

  // If the whole deck is smaller than or equal to targetCount, use all entries cleanly
  if (deck.entries.length <= targetCount) {
    const recentMistakeSet = new Set(mistakes.slice(0, 40).map((m) => m.char));
    return {
      date: today,
      sourceDeckId: deck.id,
      targetCount: limit,
      round,
      chars: deck.entries.map((e) => e.char),
      reviewChars: deck.entries
        .filter((e) => recentMistakeSet.has(e.char))
        .map((e) => e.char),
    };
  }

  // Score recent mistakes per character (recency weighted)
  const mistakeWeight = new Map<string, number>();
  mistakes.slice(0, 80).forEach((m, idx) => {
    const recencyBoost = Math.max(1, 80 - idx);
    mistakeWeight.set(m.char, (mistakeWeight.get(m.char) ?? 0) + recencyBoost);
  });

  const available = deck.entries.filter((e) => !excludeSet.has(e.char));
  const pool = available.length >= limit ? available : deck.entries;

  const weakReviewPool: Array<{ entry: DeckEntry; priority: number }> = [];
  const newCharsPool: DeckEntry[] = [];
  const masteredPool: Array<{ entry: DeckEntry; lastPracticed: number }> = [];

  for (const entry of pool) {
    const m = mastery[entry.char];
    const totalAttempts = (m?.pinyinAttempts ?? 0) + (m?.writingAttempts ?? 0);
    const minScore = Math.min(m?.pinyinScore ?? 0, m?.writingScore ?? 100);
    const hasMistakes = (mistakeWeight.get(entry.char) ?? 0) > 0;

    if (totalAttempts === 0 && !hasMistakes) {
      newCharsPool.push(entry);
    } else if (hasMistakes || (m?.pinyinScore ?? 0) < 70 || minScore < 65) {
      const priority = (mistakeWeight.get(entry.char) ?? 0) * 10 + (100 - (m?.pinyinScore ?? 0));
      weakReviewPool.push({ entry, priority });
    } else {
      masteredPool.push({ entry, lastPracticed: m?.lastPracticed ?? 0 });
    }
  }

  // Sort review characters: most recent mistakes & lowest mastery first
  weakReviewPool.sort((a, b) => b.priority - a.priority);
  // Sort mastered characters: least recently practiced first (spaced repetition!)
  masteredPool.sort((a, b) => a.lastPracticed - b.lastPracticed);

  const desiredReview = Math.max(1, Math.round(limit * 0.4));
  const desiredRefresh = Math.max(1, Math.round(limit * 0.15));

  const picked: string[] = [];
  const pickedSet = new Set<string>();
  const reviewChars: string[] = [];

  const addChar = (ch: string, isReview = false) => {
    if (picked.length >= limit || pickedSet.has(ch)) return;
    picked.push(ch);
    pickedSet.add(ch);
    if (isReview) reviewChars.push(ch);
  };

  // 1. Add weak / mistake review characters
  for (const item of weakReviewPool) {
    if (reviewChars.length >= desiredReview) break;
    addChar(item.entry.char, true);
  }

  // 2. Add steady new characters in curriculum order
  const newBudget = limit - picked.length - Math.min(desiredRefresh, masteredPool.length);
  for (let i = 0; i < newCharsPool.length && i < newBudget; i++) {
    addChar(newCharsPool[i].char, false);
  }

  // 3. Add spaced-repetition mastered refresh characters
  for (const item of masteredPool) {
    if (picked.length >= limit) break;
    addChar(item.entry.char, false);
  }

  // 4. Fill any remaining slots from new chars -> weak pool -> full pool
  for (const entry of newCharsPool) {
    if (picked.length >= limit) break;
    addChar(entry.char, false);
  }
  for (const item of weakReviewPool) {
    if (picked.length >= limit) break;
    addChar(item.entry.char, true);
  }
  for (const entry of pool) {
    if (picked.length >= limit) break;
    addChar(entry.char, false);
  }

  return {
    date: today,
    sourceDeckId: deck.id,
    targetCount: limit,
    round,
    chars: picked,
    reviewChars,
  };
}

/**
 * Projects a full source deck down to Today's Daily Plan subset (e.g. 12 balanced characters)
 * so every practice mode stays within a focused 10-15 minute daily session.
 */
export function buildDailyScopedDeck(fullDeck: Deck, plan: DailyPlanState): Deck {
  const byChar = new Map(fullDeck.entries.map((e) => [e.char, e]));
  const scopedEntries = plan.chars
    .map((ch) => byChar.get(ch))
    .filter((e): e is DeckEntry => Boolean(e));

  const finalEntries = scopedEntries.length > 0 ? scopedEntries : fullDeck.entries.slice(0, plan.targetCount);

  return {
    ...fullDeck,
    id: `${fullDeck.id}__daily_${plan.date}_r${plan.round}`,
    subtitle: `${fullDeck.subtitle} · 今日 ${finalEntries.length} 字`,
    entries: finalEntries,
  };
}

/**
 * Computes consecutive calendar days with active study (at least 1 completed char or >= 60s active).
 */
export function computeDailyCheckInStreak(dailyLogs: Record<string, DailyStudyDay>): number {
  const isActiveDay = (log?: DailyStudyDay) =>
    Boolean(log && (log.completedChars.length > 0 || log.activeSeconds >= 60));

  const today = new Date();
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  let streak = 0;
  const cursor = new Date(today);

  // If today hasn't started yet, check starting from yesterday so streak doesn't look broken before study
  if (!isActiveDay(dailyLogs[fmt(cursor)])) {
    cursor.setDate(cursor.getDate() - 1);
  }

  for (let i = 0; i < 365; i++) {
    if (isActiveDay(dailyLogs[fmt(cursor)])) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}
