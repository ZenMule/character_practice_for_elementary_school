import React, { useCallback, useMemo, useState } from 'react';
import { Sliders, Keyboard, Layers, Brush } from 'lucide-react';
import { STARTER_DECKS } from './data/decks';
import {
  CurriculumListMode,
  ELEMENTARY_SEMESTERS,
  SemesterId,
  buildElementaryDeck,
} from './data/gradeWriting';
import { Deck, QuestTab, UserProgress } from './types';
import {
  loadActiveDeckId,
  loadCustomDecks,
  loadProgress,
  resetAllProgress,
  saveActiveDeckId,
  saveCustomDecks,
  saveProgress,
  updateCharMastery,
} from './utils/storage';
import { Header } from './components/Header';
import { PinyinSynthesizer } from './components/PinyinSynthesizer';
import { PinyinTypingQuest } from './components/PinyinTypingQuest';
import { ComponentForge } from './components/ComponentForge';
import { WritingDojo } from './components/WritingDojo';
import { ParentDashboard } from './components/ParentDashboard';

const QUEST_TABS: Array<{
  id: QuestTab;
  title: string;
  zhTitle: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'synthesizer',
    title: '声母 + 韵母 + 声调',
    zhTitle: '拼音合成',
    icon: Sliders,
  },
  {
    id: 'typing',
    title: '连击 · 60秒冲刺',
    zhTitle: '键盘闯关',
    icon: Keyboard,
  },
  {
    id: 'forge',
    title: '偏旁结构拼装',
    zhTitle: '偏旁锻造',
    icon: Layers,
  },
  {
    id: 'dojo',
    title: '描红 · 隐廓 · 默写',
    zhTitle: '三阶习字',
    icon: Brush,
  },
];

const SCOPE_KIND_KEY = 'hanzi_forge_scope_kind_v1';
const SELECTED_SEMESTERS_KEY = 'hanzi_forge_semesters_v1';
const CURRICULUM_MODE_KEY = 'hanzi_forge_curriculum_mode_v1';

function loadScopeKind(): 'deck' | 'grade' {
  if (typeof window === 'undefined') return 'grade';
  return window.localStorage.getItem(SCOPE_KIND_KEY) === 'deck' ? 'deck' : 'grade';
}

function loadSelectedSemesters(): SemesterId[] {
  if (typeof window === 'undefined') return ['g1a'];
  try {
    const raw = window.localStorage.getItem(SELECTED_SEMESTERS_KEY);
    if (!raw) return ['g1a'];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // Ignore
  }
  return ['g1a'];
}

function loadCurriculumMode(): CurriculumListMode {
  if (typeof window === 'undefined') return 'write';
  return window.localStorage.getItem(CURRICULUM_MODE_KEY) === 'read' ? 'read' : 'write';
}

export function App() {
  const [customDecks, setCustomDecks] = useState<Deck[]>(() => loadCustomDecks());
  const allDecks = useMemo(() => [...STARTER_DECKS, ...customDecks], [customDecks]);

  const [scopeKind, setScopeKind] = useState<'deck' | 'grade'>(() => loadScopeKind());
  const [selectedSemesters, setSelectedSemesters] = useState<SemesterId[]>(() =>
    loadSelectedSemesters()
  );
  const [curriculumMode, setCurriculumMode] = useState<CurriculumListMode>(() =>
    loadCurriculumMode()
  );

  const [activeDeckId, setActiveDeckId] = useState<string>(() =>
    loadActiveDeckId(STARTER_DECKS[0].id)
  );
  const [activeTab, setActiveTab] = useState<QuestTab>('synthesizer');
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [parentOpen, setParentOpen] = useState(false);

  const elementaryDeck = useMemo(
    () => buildElementaryDeck(selectedSemesters, curriculumMode),
    [selectedSemesters, curriculumMode]
  );

  const activeDeck = useMemo(() => {
    if (scopeKind === 'grade') return elementaryDeck;
    return allDecks.find((d) => d.id === activeDeckId) ?? allDecks[0];
  }, [scopeKind, elementaryDeck, allDecks, activeDeckId]);

  const handleSelectDeck = useCallback((deckId: string) => {
    setScopeKind('deck');
    setActiveDeckId(deckId);
    saveActiveDeckId(deckId);
    try {
      window.localStorage.setItem(SCOPE_KIND_KEY, 'deck');
    } catch {
      // Ignore
    }
  }, []);

  const handleToggleSemester = useCallback(
    (semId: SemesterId) => {
      let next: SemesterId[];
      if (scopeKind !== 'grade') {
        // Switching from themed deck directly to the tapped semester
        next = [semId];
      } else if (selectedSemesters.includes(semId)) {
        if (selectedSemesters.length === 1) return; // keep at least one semester
        next = selectedSemesters.filter((s) => s !== semId);
      } else {
        next = [...selectedSemesters, semId];
      }
      setScopeKind('grade');
      setSelectedSemesters(next);
      try {
        window.localStorage.setItem(SCOPE_KIND_KEY, 'grade');
        window.localStorage.setItem(SELECTED_SEMESTERS_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
    },
    [scopeKind, selectedSemesters]
  );

  const handleSelectSemesterPreset = useCallback((semIds: SemesterId[]) => {
    const valid = semIds.length > 0 ? semIds : ([ELEMENTARY_SEMESTERS[0].id] as SemesterId[]);
    setScopeKind('grade');
    setSelectedSemesters(valid);
    try {
      window.localStorage.setItem(SCOPE_KIND_KEY, 'grade');
      window.localStorage.setItem(SELECTED_SEMESTERS_KEY, JSON.stringify(valid));
    } catch {
      // Ignore
    }
  }, []);

  const handleChangeCurriculumMode = useCallback((mode: CurriculumListMode) => {
    setScopeKind('grade');
    setCurriculumMode(mode);
    try {
      window.localStorage.setItem(SCOPE_KIND_KEY, 'grade');
      window.localStorage.setItem(CURRICULUM_MODE_KEY, mode);
    } catch {
      // Ignore
    }
  }, []);

  const persistProgressUpdate = useCallback(
    (updater: (prev: UserProgress) => UserProgress) => {
      setProgress((prev) => {
        const next = updater(prev);
        saveProgress(next);
        return next;
      });
    },
    []
  );

  const handleRecordPinyin = useCallback(
    (char: string, isCorrect: boolean) => {
      persistProgressUpdate((prev) => updateCharMastery(prev, char, 'pinyin', isCorrect));
    },
    [persistProgressUpdate]
  );

  const handleRecordWriting = useCallback(
    (char: string, isCorrect: boolean) => {
      persistProgressUpdate((prev) => {
        const updated = updateCharMastery(prev, char, 'writing', isCorrect, 0.85);
        return {
          ...updated,
          totalForged: isCorrect ? prev.totalForged + 1 : prev.totalForged,
        };
      });
    },
    [persistProgressUpdate]
  );

  const handleTypingResult = useCallback(
    (params: {
      char: string;
      isCorrect: boolean;
      newStreak: number;
      timedScore?: number;
      usedUmlautRule?: boolean;
      totalSessionCorrect: number;
    }): string[] => {
      const newlyUnlocked: string[] = [];

      setProgress((prev) => {
        let next = params.char
          ? updateCharMastery(prev, params.char, 'pinyin', params.isCorrect)
          : { ...prev };

        const bestTypingStreak = Math.max(prev.bestTypingStreak, params.newStreak);
        const bestTimedScore =
          params.timedScore !== undefined
            ? Math.max(prev.bestTimedScore, params.timedScore)
            : prev.bestTimedScore;

        const badgeSet = new Set(prev.unlockedBadges);
        const maybeAward = (id: string, condition: boolean) => {
          if (condition && !badgeSet.has(id)) {
            badgeSet.add(id);
            newlyUnlocked.push(id);
          }
        };

        maybeAward('spark_starter', params.totalSessionCorrect >= 5);
        maybeAward('streak_5', params.newStreak >= 5);
        maybeAward('streak_12', params.newStreak >= 12);
        maybeAward('umlaut_hero', Boolean(params.isCorrect && params.usedUmlautRule));
        maybeAward('speed_sprinter', (params.timedScore ?? 0) >= 80);

        next = {
          ...next,
          bestTypingStreak,
          bestTimedScore,
          unlockedBadges: Array.from(badgeSet),
        };
        saveProgress(next);
        return next;
      });

      return newlyUnlocked;
    },
    []
  );

  const handleRecordDojoChar = useCallback(
    (char: string, totalMistakes: number) => {
      persistProgressUpdate((prev) => {
        // 0-2 mistakes across 3 reps = strong boost; 3-6 mistakes = solid boost; >6 = gentle boost
        const weight = totalMistakes <= 2 ? 1.4 : totalMistakes <= 6 ? 1.0 : 0.65;
        return updateCharMastery(prev, char, 'writing', true, weight);
      });
    },
    [persistProgressUpdate]
  );

  const handleCompleteDojoSession = useCallback((): string[] => {
    const newlyUnlocked: string[] = [];
    setProgress((prev) => {
      const badgeSet = new Set(prev.unlockedBadges);
      if (!badgeSet.has('dojo_graduate')) {
        badgeSet.add('dojo_graduate');
        newlyUnlocked.push('dojo_graduate');
      }
      const next: UserProgress = {
        ...prev,
        dojoSessionsCompleted: prev.dojoSessionsCompleted + 1,
        unlockedBadges: Array.from(badgeSet),
      };
      saveProgress(next);
      return next;
    });
    return newlyUnlocked;
  }, []);

  const handleCreateCustomDeck = useCallback((newDeck: Deck) => {
    setCustomDecks((prev) => {
      const next = [...prev, newDeck];
      saveCustomDecks(next);
      return next;
    });
  }, []);

  const handleDeleteCustomDeck = useCallback(
    (deckId: string) => {
      setCustomDecks((prev) => {
        const next = prev.filter((d) => d.id !== deckId);
        saveCustomDecks(next);
        return next;
      });
      if (activeDeckId === deckId) {
        handleSelectDeck(STARTER_DECKS[0].id);
      }
    },
    [activeDeckId, handleSelectDeck]
  );

  const handleResetProgress = useCallback(() => {
    const fresh = resetAllProgress();
    setProgress(fresh);
  }, []);

  const totalXp = useMemo(() => {
    const entryCorrect = Object.values(progress.mastery).reduce(
      (sum, m) => sum + m.pinyinCorrect + m.writingCorrect,
      0
    );
    return (
      entryCorrect * 15 +
      progress.unlockedBadges.length * 40 +
      progress.dojoSessionsCompleted * 50 +
      progress.totalForged * 10
    );
  }, [progress]);

  return (
    <div className="flex min-h-screen flex-col text-slate-900">
      <Header
        decks={allDecks}
        scopeKind={scopeKind}
        activeDeck={activeDeck}
        activeDeckId={activeDeckId}
        selectedSemesters={selectedSemesters}
        curriculumMode={curriculumMode}
        onSelectDeck={handleSelectDeck}
        onToggleSemester={handleToggleSemester}
        onSelectSemesterPreset={handleSelectSemesterPreset}
        onChangeCurriculumMode={handleChangeCurriculumMode}
        unlockedBadgeCount={progress.unlockedBadges.length}
        totalXp={totalXp}
        bestStreak={progress.bestTypingStreak}
        onOpenParentDashboard={() => setParentOpen(true)}
      />

      {/* 4 Quest Mode Navigation Tabs (58px+ tactile game tabs) */}
      <nav
        aria-label="练习模式"
        className="mx-auto mt-4 w-full max-w-5xl px-4 sm:px-6"
      >
        <div className="forge-card grid grid-cols-2 gap-2.5 rounded-3xl border-2 border-slate-200/80 bg-white/95 p-2.5 sm:grid-cols-4">
          {QUEST_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const activeColors: Record<QuestTab, string> = {
              synthesizer: 'border-indigo-700 bg-indigo-600 text-white shadow-sm',
              typing: 'border-orange-600 bg-orange-500 text-white shadow-sm',
              forge: 'border-amber-600 bg-amber-400 text-slate-950 shadow-sm',
              dojo: 'border-emerald-700 bg-emerald-600 text-white shadow-sm',
            };
            const inactiveIconColors: Record<QuestTab, string> = {
              synthesizer: 'text-indigo-500',
              typing: 'text-orange-500',
              forge: 'text-amber-500',
              dojo: 'text-emerald-600',
            };
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`forge-btn flex min-h-[60px] items-center justify-center gap-2.5 rounded-2xl border-b-4 px-3.5 py-2.5 text-left cursor-pointer ${
                  isActive
                    ? activeColors[tab.id]
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    isActive
                      ? tab.id === 'forge'
                        ? 'text-slate-950'
                        : 'text-white'
                      : inactiveIconColors[tab.id]
                  }`}
                />
                <div className="flex flex-col leading-tight">
                  <span className="text-sm font-black">{tab.zhTitle}</span>
                  <span
                    className={`text-[11px] font-bold ${
                      isActive
                        ? tab.id === 'forge'
                          ? 'text-slate-900/80'
                          : 'text-white/85'
                        : 'text-slate-400'
                    }`}
                  >
                    {tab.title}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Active Quest Workspace */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-4 sm:px-6">
        {activeTab === 'synthesizer' && (
          <PinyinSynthesizer
            deck={activeDeck}
            mastery={progress.mastery}
            onRecordResult={handleRecordPinyin}
          />
        )}

        {activeTab === 'typing' && (
          <PinyinTypingQuest
            deck={activeDeck}
            progress={progress}
            onTypingResult={handleTypingResult}
          />
        )}

        {activeTab === 'forge' && (
          <ComponentForge
            deck={activeDeck}
            mastery={progress.mastery}
            onRecordWriting={handleRecordWriting}
          />
        )}

        {activeTab === 'dojo' && (
          <WritingDojo
            deck={activeDeck}
            mastery={progress.mastery}
            onRecordDojoChar={handleRecordDojoChar}
            onCompleteSession={handleCompleteDojoSession}
          />
        )}
      </main>

      <ParentDashboard
        isOpen={parentOpen}
        onClose={() => setParentOpen(false)}
        allDecks={scopeKind === 'grade' ? [elementaryDeck, ...allDecks] : allDecks}
        activeDeckId={activeDeck.id}
        progress={progress}
        onCreateCustomDeck={handleCreateCustomDeck}
        onDeleteCustomDeck={handleDeleteCustomDeck}
        onSelectDeck={handleSelectDeck}
        onResetProgress={handleResetProgress}
      />
    </div>
  );
}

export default App;
