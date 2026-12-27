export type CharacterLayout = 'LR' | 'TB' | 'ENC' | 'SINGLE';

export type WritingTier = 1 | 2 | 3;

export interface DeckEntry {
  char: string;
  word: string;
  components: string[];
  layout: CharacterLayout;
  distractors: string[];
  writingTier: WritingTier;
}

export interface Deck {
  id: string;
  name: string;
  subtitle: string;
  icon: string;
  accent: 'emerald' | 'indigo' | 'amber' | 'rose';
  isCustom?: boolean;
  entries: DeckEntry[];
}

export interface CharMastery {
  /** 0 to 100 mastery score for Pinyin tasks (Synthesizer & Typing) */
  pinyinScore: number;
  pinyinAttempts: number;
  pinyinCorrect: number;
  /** 0 to 100 mastery score for Writing tasks (Component Forge & 3-Step Dojo) */
  writingScore: number;
  writingAttempts: number;
  writingCorrect: number;
  lastPracticed?: number;
}

export type MasteryMap = Record<string, CharMastery>;

export interface BadgeDef {
  id: string;
  title: string;
  chineseTitle: string;
  description: string;
  icon: string;
}

export type QuestTab = 'synthesizer' | 'typing' | 'forge' | 'dojo';

export type MistakeCategory =
  | 'flat_retroflex'
  | 'n_l_confusion'
  | 'f_h_confusion'
  | 'initial_other'
  | 'front_back_nasal'
  | 'umlaut_rule'
  | 'final_swap'
  | 'yw_rewrite'
  | 'tone_error'
  | 'typing_spelling'
  | 'component_structure'
  | 'stroke_order';

export interface MistakeRecord {
  id: string;
  timestamp: number;
  date: string; // YYYY-MM-DD
  char: string;
  word: string;
  targetPinyin: string;
  mode: QuestTab;
  category: MistakeCategory;
  expected: string;
  actual: string;
}

export interface DailyStudyDay {
  date: string; // YYYY-MM-DD
  activeSeconds: number;
  completedChars: string[];
  mistakesCount: number;
}

export interface DailyPlanState {
  date: string; // YYYY-MM-DD
  sourceDeckId: string;
  targetCount: number;
  round: number; // increments when child requests a bonus round
  chars: string[]; // ordered subset of chars for today's balanced 10-15 min session
  reviewChars: string[]; // which of `chars` were picked for mistake/weak review
}

export interface UserProgress {
  mastery: MasteryMap;
  unlockedBadges: string[];
  bestTypingStreak: number;
  bestTimedScore: number;
  totalForged: number;
  dojoSessionsCompleted: number;
  /** Target number of characters per day (default 12 ≈ 10-15 min) */
  dailyGoalChars: number;
  /** Recent detailed mistake records (capped at 250) */
  mistakes: MistakeRecord[];
  /** Lifetime mistake counts per category */
  mistakeCounts: Partial<Record<MistakeCategory, number>>;
  /** Per-day study logs keyed by YYYY-MM-DD */
  dailyLogs: Record<string, DailyStudyDay>;
}
