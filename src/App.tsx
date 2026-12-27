import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Sliders, Keyboard, Layers, Brush, CalendarCheck2, Clock, RefreshCw } from 'lucide-react';
import { STARTER_DECKS } from './data/decks';
import {
  CurriculumListMode,
  ELEMENTARY_SEMESTERS,
  SemesterId,
  buildElementaryDeck,
} from './data/gradeWriting';
import { DailyPlanState, Deck, MistakeCategory, QuestTab, UserProgress } from './types';
import {
  addTodayActiveSeconds,
  appendMistakeRecord,
  loadActiveDeckId,
  loadCustomDecks,
  loadProgress,
  resetAllProgress,
  saveActiveDeckId,
  saveCustomDecks,
  saveProgress,
  updateCharMastery,
} from './utils/storage';
import {
  buildDailyScopedDeck,
  computeDailyCheckInStreak,
  generateBalancedDailyPlan,
  loadStoredDailyPlan,
  saveStoredDailyPlan,
} from './utils/dailyPlan';
import { getTodayDateString } from './utils/mistakes';
import { playTileTap } from './utils/soundEffects';
import { Header } from './components/Header';
import { PinyinSynthesizer } from './components/PinyinSynthesizer';
import { PinyinTypingQuest } from './components/PinyinTypingQuest';
import { ComponentForge } from './components/ComponentForge';
import { WritingDojo } from './components/WritingDojo';
import { ParentDashboard } from './components/ParentDashboard';

export interface MistakeEventInput {
  char: string;
  word: string;
  targetPinyin: string;
  mode: QuestTab;
  category: MistakeCategory;
  expected: string;
  actual: string;
}

const QUEST_TABS: Array<{
  id: QuestTab;
  emoji: string;
  title: string;
  zhTitle: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'synthesizer',
    emoji: '🧩',
    title: '点选拼拼音',
    zhTitle: '选拼音',
    icon: Sliders,
  },
  {
    id: 'typing',
    emoji: '⌨️',
    title: '键盘打拼音',
    zhTitle: '打拼音',
    icon: Keyboard,
  },
  {
    id: 'forge',
    emoji: '🧱',
    title: '拼偏旁部首',
    zhTitle: '拼汉字',
    icon: Layers,
  },
  {
    id: 'dojo',
    emoji: '✏️',
    title: '跟着学写字',
    zhTitle: '学写字',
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
  // Default tab is 'synthesizer', which automatically uses 识字表 ('read')
  return 'read';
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

  // Full source deck (e.g. Grade 1A 100 chars)
  const sourceDeck = useMemo(() => {
    if (scopeKind === 'grade') return elementaryDeck;
    return allDecks.find((d) => d.id === activeDeckId) ?? allDecks[0];
  }, [scopeKind, elementaryDeck, allDecks, activeDeckId]);

  // Balanced 10-15 minute daily study plan (cached per sourceDeckId so 识字表 & 写字表 keep separate lists)
  const [dailyPlan, setDailyPlan] = useState<DailyPlanState>(() => {
    const stored = loadStoredDailyPlan(sourceDeck.id);
    const today = getTodayDateString();
    const initialProgress = loadProgress();
    if (
      stored &&
      stored.date === today &&
      stored.sourceDeckId === sourceDeck.id &&
      stored.targetCount === Math.min(initialProgress.dailyGoalChars, sourceDeck.entries.length)
    ) {
      return stored;
    }
    const fresh = generateBalancedDailyPlan({
      deck: sourceDeck,
      mastery: initialProgress.mastery,
      mistakes: initialProgress.mistakes,
      targetCount: initialProgress.dailyGoalChars,
    });
    saveStoredDailyPlan(fresh);
    return fresh;
  });

  // Restore or generate today's balanced slice whenever sourceDeck (including auto 识字表/写字表 switch) or goal changes
  useEffect(() => {
    const today = getTodayDateString();
    const expectedCount = Math.min(progress.dailyGoalChars, sourceDeck.entries.length);
    if (
      dailyPlan.date === today &&
      dailyPlan.sourceDeckId === sourceDeck.id &&
      dailyPlan.targetCount === expectedCount
    ) {
      return;
    }
    const stored = loadStoredDailyPlan(sourceDeck.id);
    if (
      stored &&
      stored.date === today &&
      stored.sourceDeckId === sourceDeck.id &&
      stored.targetCount === expectedCount
    ) {
      setDailyPlan(stored);
      return;
    }
    const fresh = generateBalancedDailyPlan({
      deck: sourceDeck,
      mastery: progress.mastery,
      mistakes: progress.mistakes,
      targetCount: progress.dailyGoalChars,
    });
    setDailyPlan(fresh);
    saveStoredDailyPlan(fresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceDeck.id, progress.dailyGoalChars]);

  const dailyDeck = useMemo(
    () => buildDailyScopedDeck(sourceDeck, dailyPlan),
    [sourceDeck, dailyPlan]
  );

  // Active study timer: ticks every 15 seconds while the tab is visible and parent drawer is closed
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || parentOpen) return;
      setProgress((prev) => {
        const next = addTodayActiveSeconds(prev, 15);
        saveProgress(next);
        return next;
      });
    }, 15000);
    return () => window.clearInterval(id);
  }, [parentOpen]);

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
        next = [semId];
      } else if (selectedSemesters.includes(semId)) {
        if (selectedSemesters.length === 1) return;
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

  /**
   * Automatically switches to 写字表 in the 笔顺/学写字 (dojo) section,
   * and 识字表 in the other 3 sections (选拼音, 打拼音, 拼汉字).
   */
  const handleSelectTab = useCallback(
    (nextTab: QuestTab) => {
      if (activeTab !== nextTab) playTileTap();
      setActiveTab(nextTab);
      const autoMode: CurriculumListMode = nextTab === 'dojo' ? 'write' : 'read';
      setCurriculumMode(autoMode);
      try {
        window.localStorage.setItem(CURRICULUM_MODE_KEY, autoMode);
      } catch {
        // Ignore
      }
    },
    [activeTab]
  );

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

  const handleRecordMistake = useCallback(
    (event: MistakeEventInput) => {
      persistProgressUpdate((prev) => appendMistakeRecord(prev, event));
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

  const handleChangeDailyGoal = useCallback(
    (nextGoal: number) => {
      persistProgressUpdate((prev) => ({
        ...prev,
        dailyGoalChars: nextGoal,
      }));
    },
    [persistProgressUpdate]
  );

  const handleStartBonusDailyBatch = useCallback(() => {
    playTileTap();
    const fresh = generateBalancedDailyPlan({
      deck: sourceDeck,
      mastery: progress.mastery,
      mistakes: progress.mistakes,
      targetCount: progress.dailyGoalChars,
      round: dailyPlan.round + 1,
      excludeChars: dailyPlan.chars,
    });
    setDailyPlan(fresh);
    saveStoredDailyPlan(fresh);
  }, [sourceDeck, progress.mastery, progress.mistakes, progress.dailyGoalChars, dailyPlan]);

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

  const todayKey = getTodayDateString();
  const todayLog = progress.dailyLogs[todayKey];
  const todayCompletedCount = todayLog?.completedChars.length ?? 0;
  const todayMinutes = Math.floor((todayLog?.activeSeconds ?? 0) / 60);
  const dailyCheckInStreak = useMemo(
    () => computeDailyCheckInStreak(progress.dailyLogs),
    [progress.dailyLogs]
  );

  const reviewCount = dailyPlan.reviewChars.length;
  const freshCount = Math.max(0, dailyDeck.entries.length - reviewCount);
  const goalReached = todayCompletedCount >= dailyPlan.targetCount;

  return (
    <div className="flex min-h-screen flex-col text-[#3D2C2E]">
      <Header
        decks={allDecks}
        scopeKind={scopeKind}
        activeDeck={sourceDeck}
        activeDeckId={activeDeckId}
        selectedSemesters={selectedSemesters}
        curriculumMode={curriculumMode}
        onSelectDeck={handleSelectDeck}
        onToggleSemester={handleToggleSemester}
        onSelectSemesterPreset={handleSelectSemesterPreset}
        onChangeCurriculumMode={handleChangeCurriculumMode}
        unlockedBadgeCount={progress.unlockedBadges.length}
        totalXp={totalXp}
        dailyCheckInStreak={dailyCheckInStreak}
        todayMinutes={todayMinutes}
        todayCompletedCount={todayCompletedCount}
        dailyGoalChars={dailyPlan.targetCount}
        onOpenParentDashboard={() => setParentOpen(true)}
      />

      {/* Balanced 10–15 Min Daily Mission Banner (Warm Storybook Style) */}
      <div className="mx-auto mt-3.5 w-full max-w-5xl px-4 sm:px-6">
        <div
          className={`flex flex-wrap items-center justify-between gap-2.5 rounded-3xl border-2 px-4 py-2.5 text-xs font-black shadow-2xs ${
            goalReached
              ? 'border-[#2EC4B6] bg-[#E6FAF7] text-[#147A70]'
              : 'border-[#F0E3D0] bg-[#FFFDF8] text-[#5C4749]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <CalendarCheck2
              className={`h-4 w-4 shrink-0 ${
                goalReached ? 'text-[#2EC4B6]' : 'text-[#FF6B6B]'
              }`}
            />
            <span>
              {goalReached
                ? `🎉 今日任务已达标（已练 ${todayCompletedCount} 字）！`
                : `今日 10–15 分钟精选（${scopeKind === 'grade' ? (curriculumMode === 'write' ? '写字表' : '识字表') : '拓展词库'}）：共 ${dailyDeck.entries.length} 字`}
            </span>
            <span className="rounded-xl bg-[#FFF3E8] px-2.5 py-0.5 text-[11px] text-[#DC6B23]">
              错题复习 {reviewCount}
            </span>
            <span className="rounded-xl bg-[#EAF6FF] px-2.5 py-0.5 text-[11px] text-[#3282B8]">
              今日新字 {freshCount}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-xl bg-[#FFF6D6] px-2.5 py-1 text-[11px] font-black text-[#8A5A00]">
              <Clock className="h-3.5 w-3.5 text-[#D99300]" />
              今日 {todayMinutes} 分钟
            </span>
            {sourceDeck.entries.length > dailyDeck.entries.length && (
              <button
                type="button"
                onClick={handleStartBonusDailyBatch}
                title="换一批新的每日精选汉字"
                className="inline-flex items-center gap-1 rounded-xl border-2 border-[#F0E3D0] bg-white px-2.5 py-1 text-[11px] font-black text-[#7D6B6E] hover:bg-[#FFF9EE] cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>换一批</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4 Warm Storybook Tactile Mode Tabs */}
      <nav
        aria-label="练习模式"
        className="mx-auto mt-3 w-full max-w-5xl px-4 sm:px-6"
      >
        <div className="duo-card grid grid-cols-2 gap-2.5 rounded-[28px] p-2.5 sm:grid-cols-4">
          {QUEST_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const activeColors: Record<QuestTab, string> = {
              synthesizer: 'border-[#3282B8] bg-[#4EA8DE] text-white',
              typing: 'border-[#DC6B23] bg-[#FF8C42] text-white',
              forge: 'border-[#7B52B0] bg-[#9B72CF] text-white',
              dojo: 'border-[#1E9B8F] bg-[#2EC4B6] text-white',
            };
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className={`duo-btn flex min-h-[64px] items-center justify-center gap-2.5 rounded-2xl border-2 border-b-[5px] px-3.5 py-2 text-left cursor-pointer ${
                  isActive
                    ? activeColors[tab.id]
                    : 'border-[#F0E3D0] border-b-[#E0CEB5] bg-[#FFFDF8] text-[#5C4749] hover:bg-[#FFF6E5]'
                }`}
              >
                <span className="text-2xl leading-none" aria-hidden="true">
                  {tab.emoji}
                </span>
                <div className="flex flex-col leading-tight">
                  <span className="text-base font-black">{tab.zhTitle}</span>
                  <span
                    className={`text-xs font-bold ${
                      isActive ? 'text-white/90' : 'text-[#9E8B8D]'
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

      {/* Active Quest Workspace — uses Today's Balanced 10-15 min Deck! */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-4 sm:px-6">
        {activeTab === 'synthesizer' && (
          <PinyinSynthesizer
            deck={dailyDeck}
            mastery={progress.mastery}
            onRecordResult={handleRecordPinyin}
            onRecordMistake={handleRecordMistake}
            onStartBonusBatch={
              sourceDeck.entries.length > dailyDeck.entries.length
                ? handleStartBonusDailyBatch
                : undefined
            }
          />
        )}

        {activeTab === 'typing' && (
          <PinyinTypingQuest
            deck={dailyDeck}
            progress={progress}
            onTypingResult={handleTypingResult}
            onRecordMistake={handleRecordMistake}
            onStartBonusBatch={
              sourceDeck.entries.length > dailyDeck.entries.length
                ? handleStartBonusDailyBatch
                : undefined
            }
          />
        )}

        {activeTab === 'forge' && (
          <ComponentForge
            deck={dailyDeck}
            mastery={progress.mastery}
            onRecordWriting={handleRecordWriting}
            onRecordMistake={handleRecordMistake}
            onStartBonusBatch={
              sourceDeck.entries.length > dailyDeck.entries.length
                ? handleStartBonusDailyBatch
                : undefined
            }
          />
        )}

        {activeTab === 'dojo' && (
          <WritingDojo
            deck={dailyDeck}
            mastery={progress.mastery}
            onRecordDojoChar={handleRecordDojoChar}
            onRecordMistake={handleRecordMistake}
            onCompleteSession={handleCompleteDojoSession}
          />
        )}
      </main>

      <ParentDashboard
        isOpen={parentOpen}
        onClose={() => setParentOpen(false)}
        allDecks={scopeKind === 'grade' ? [elementaryDeck, ...allDecks] : allDecks}
        activeDeckId={sourceDeck.id}
        progress={progress}
        dailyPlan={dailyPlan}
        dailyCheckInStreak={dailyCheckInStreak}
        onChangeDailyGoal={handleChangeDailyGoal}
        onRefreshDailyPlan={handleStartBonusDailyBatch}
        onCreateCustomDeck={handleCreateCustomDeck}
        onDeleteCustomDeck={handleDeleteCustomDeck}
        onSelectDeck={handleSelectDeck}
        onResetProgress={handleResetProgress}
      />
    </div>
  );
}

export default App;
