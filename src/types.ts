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

export interface UserProgress {
  mastery: MasteryMap;
  unlockedBadges: string[];
  bestTypingStreak: number;
  bestTimedScore: number;
  totalForged: number;
  dojoSessionsCompleted: number;
}

export type QuestTab = 'synthesizer' | 'typing' | 'forge' | 'dojo';
