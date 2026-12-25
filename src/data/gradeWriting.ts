import curriculumRaw from './elementaryCurriculum.json';
import { lookupCharStructure } from './decks';
import { Deck, DeckEntry, WritingTier } from '../types';

export type SemesterId =
  | 'g1a' | 'g1b'
  | 'g2a' | 'g2b'
  | 'g3a' | 'g3b'
  | 'g4a' | 'g4b'
  | 'g5a' | 'g5b'
  | 'g6a' | 'g6b';

export type CurriculumListMode = 'read' | 'write';

export interface SemesterCurriculum {
  id: SemesterId;
  label: string;
  fullLabel: string;
  writeChars: string[];
  readChars: string[];
}

interface RawCurriculumJson {
  source: string;
  semesters: Array<{
    id: SemesterId;
    label: string;
    fullLabel: string;
    writeChars: string;
    readChars: string;
  }>;
  words: Record<string, string>;
}

const rawData = curriculumRaw as RawCurriculumJson;

export const CURRICULUM_SOURCE_TITLE = rawData.source;

export const ELEMENTARY_SEMESTERS: SemesterCurriculum[] = rawData.semesters.map((s) => ({
  id: s.id,
  label: s.label,
  fullLabel: s.fullLabel,
  writeChars: Array.from(s.writeChars),
  readChars: Array.from(s.readChars),
}));

export const CURRICULUM_WORDS: Record<string, string> = rawData.words;

function semesterToTier(id: SemesterId): WritingTier {
  if (id === 'g1a' || id === 'g1b') return 1;
  if (id === 'g2a' || id === 'g2b' || id === 'g3a' || id === 'g3b') return 2;
  return 3;
}

/**
 * Builds a dynamic Deck from any combination of elementary school semesters (小一上 ~ 小六下)
 * using either the 识字表 (read) or 写字表 (write) list.
 */
export function buildElementaryDeck(
  selectedSemesters: SemesterId[],
  listMode: CurriculumListMode
): Deck {
  const activeSems = ELEMENTARY_SEMESTERS.filter((s) => selectedSemesters.includes(s.id));
  const effectiveSems = activeSems.length > 0 ? activeSems : [ELEMENTARY_SEMESTERS[0]];

  const seen = new Set<string>();
  const entries: DeckEntry[] = [];

  for (const sem of effectiveSems) {
    const chars = listMode === 'write' ? sem.writeChars : sem.readChars;
    const tier = semesterToTier(sem.id);
    for (const ch of chars) {
      if (seen.has(ch)) continue;
      seen.add(ch);
      const contextWord = CURRICULUM_WORDS[ch] ?? ch;
      const base = lookupCharStructure(ch, contextWord);
      entries.push({
        ...base,
        writingTier: tier,
      });
    }
  }

  const labelSummary =
    effectiveSems.length <= 2
      ? effectiveSems.map((s) => s.label).join(' + ')
      : effectiveSems.length === ELEMENTARY_SEMESTERS.length
      ? '小学全套 (1–6年级)'
      : `${effectiveSems[0].label} 等${effectiveSems.length}册`;

  const modeLabel = listMode === 'write' ? '写字表' : '识字表';

  return {
    id: `elem-${listMode}-${effectiveSems.map((s) => s.id).join('_')}`,
    name: `${labelSummary} · ${modeLabel}`,
    subtitle: `${labelSummary}（${entries.length}字）`,
    icon: '🏫',
    accent: 'emerald',
    entries,
  };
}
