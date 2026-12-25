import React, { useEffect, useRef, useState } from 'react';
import {
  Shield,
  Award,
  Flame,
  Zap,
  BookOpen,
  PenTool,
  ChevronDown,
  Check,
  Gift,
  GraduationCap,
} from 'lucide-react';
import { Deck } from '../types';
import {
  CurriculumListMode,
  ELEMENTARY_SEMESTERS,
  SemesterId,
} from '../data/gradeWriting';

interface HeaderProps {
  decks: Deck[];
  scopeKind: 'deck' | 'grade';
  activeDeck: Deck;
  activeDeckId: string;
  selectedSemesters: SemesterId[];
  curriculumMode: CurriculumListMode;
  onSelectDeck: (deckId: string) => void;
  onToggleSemester: (semId: SemesterId) => void;
  onSelectSemesterPreset: (semIds: SemesterId[]) => void;
  onChangeCurriculumMode: (mode: CurriculumListMode) => void;
  unlockedBadgeCount: number;
  totalXp: number;
  bestStreak: number;
  onOpenParentDashboard: () => void;
}

const RANKS = [
  { minXp: 0, title: '见习工匠', level: 1, nextXp: 120 },
  { minXp: 120, title: '青铜铸字师', level: 2, nextXp: 300 },
  { minXp: 300, title: '烈焰锻造手', level: 3, nextXp: 600 },
  { minXp: 600, title: '雷霆墨铁匠', level: 4, nextXp: 1000 },
  { minXp: 1000, title: '星际锻字王', level: 5, nextXp: 1600 },
];

function getRankInfo(xp: number) {
  let current = RANKS[0];
  for (const r of RANKS) {
    if (xp >= r.minXp) current = r;
  }
  const span = Math.max(1, current.nextXp - current.minXp);
  const progress = Math.min(100, Math.round(((xp - current.minXp) / span) * 100));
  return { ...current, progress };
}

export const Header: React.FC<HeaderProps> = ({
  decks,
  scopeKind,
  activeDeck,
  activeDeckId,
  selectedSemesters,
  curriculumMode,
  onSelectDeck,
  onToggleSemester,
  onSelectSemesterPreset,
  onChangeCurriculumMode,
  unlockedBadgeCount,
  totalXp,
  bestStreak,
  onOpenParentDashboard,
}) => {
  const [openMenu, setOpenMenu] = useState<'grade' | 'bonus' | null>(null);
  const menuAreaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuAreaRef.current && !menuAreaRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const rank = getRankInfo(totalXp);

  const gradeSummaryLabel = (() => {
    const activeSems = ELEMENTARY_SEMESTERS.filter((s) => selectedSemesters.includes(s.id));
    if (activeSems.length === 0) return '小一上';
    if (activeSems.length <= 2) return activeSems.map((s) => s.label).join(' + ');
    if (activeSems.length === ELEMENTARY_SEMESTERS.length) return '小学全套 (1–6年级)';
    return `${activeSems[0].label} 等${activeSems.length}册`;
  })();

  const activeBonusDeck = decks.find((d) => d.id === activeDeckId);

  return (
    <header className="relative z-30 border-b-4 border-slate-950 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-lg">
      {/* Subtle blueprint diagonal stripe accent */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden opacity-10"
        style={{
          backgroundImage:
            'repeating-linear-gradient(-45deg, #38bdf8 0px, #38bdf8 2px, transparent 2px, transparent 18px)',
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3.5 sm:px-6">
        {/* Top Row: Brand Crest + Rank XP HUD + Parent */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="forge-crest-glow flex h-12 w-12 items-center justify-center rounded-2xl border-b-4 border-amber-600 bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 text-2xl font-black text-slate-950 shadow-md">
              锻
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black tracking-tight text-white sm:text-2xl">
                  汉字工坊
                </h1>
                <span className="rounded-lg border border-sky-400/40 bg-sky-500/20 px-2 py-0.5 text-[11px] font-extrabold text-sky-200">
                  简 · 繁
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2">
                <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                  LV.{rank.level}
                </span>
                <span className="text-xs font-extrabold text-amber-200">{rank.title}</span>
                <div className="hidden h-2.5 w-24 overflow-hidden rounded-full bg-slate-800 ring-1 ring-white/15 sm:block">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400 transition-all duration-500"
                    style={{ width: `${rank.progress}%` }}
                  />
                </div>
                <span className="hidden font-mono text-[11px] font-bold text-slate-300 sm:inline">
                  {totalXp} XP
                </span>
              </div>
            </div>
          </div>

          {/* Game HUD Stats + Parent Gate */}
          <div className="flex items-center gap-2">
            <div
              title="最高连击"
              className="hidden min-h-[44px] items-center gap-1.5 rounded-xl border border-orange-400/30 bg-orange-500/15 px-3 text-xs font-extrabold text-orange-200 sm:inline-flex"
            >
              <Flame className="h-4 w-4 text-orange-400" />
              <span>{bestStreak}</span>
            </div>

            <div
              title="总经验值"
              className="hidden min-h-[44px] items-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/15 px-3 text-xs font-extrabold text-sky-200 md:inline-flex"
            >
              <Zap className="h-4 w-4 text-sky-300" />
              <span>{totalXp}</span>
            </div>

            <div
              title="已解锁勋章"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/20 px-3 text-xs font-extrabold text-amber-200"
            >
              <Award className="h-4 w-4 text-amber-300" />
              <span>{unlockedBadgeCount}</span>
            </div>

            <button
              type="button"
              onClick={onOpenParentDashboard}
              className="forge-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-b-4 border-slate-950 bg-slate-700 px-3.5 py-2 text-xs font-extrabold text-slate-100 hover:bg-slate-600 cursor-pointer"
            >
              <Shield className="h-4 w-4 text-sky-300" />
              <span>家长</span>
            </button>
          </div>
        </div>

        {/* Row 2: Major Elementary Grade Dropdown + 识字/写字 Switch + Bonus 趣味拓展 Menu */}
        <div
          ref={menuAreaRef}
          className="relative flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-slate-950/45 p-2"
        >
          {/* Left: Primary Grade-Level Curriculum Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Primary Grade Dropdown Trigger */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === 'grade'}
                aria-haspopup="listbox"
                onClick={() => setOpenMenu((m) => (m === 'grade' ? null : 'grade'))}
                className={`forge-btn inline-flex min-h-[46px] items-center gap-2 rounded-xl border-b-4 px-4 py-2 text-sm font-black cursor-pointer ${
                  scopeKind === 'grade'
                    ? 'border-sky-700 bg-sky-400 text-slate-950 shadow-sm'
                    : 'border-slate-950 bg-slate-800 text-slate-100 hover:bg-slate-700'
                }`}
              >
                <GraduationCap className="h-4 w-4 shrink-0" />
                <span>年级字库：{gradeSummaryLabel}</span>
                {scopeKind === 'grade' && (
                  <span className="rounded-md bg-slate-950/15 px-1.5 py-0.5 text-[11px] font-extrabold">
                    {activeDeck.entries.length}字
                  </span>
                )}
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${
                    openMenu === 'grade' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {/* Grade Dropdown Panel */}
              {openMenu === 'grade' && (
                <div className="absolute left-0 top-[calc(100%+8px)] z-50 w-[330px] rounded-2xl border-2 border-slate-700 bg-slate-900 p-3.5 text-white shadow-2xl sm:w-[420px]">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-sky-300">
                      统编版小学语文（可多选学期）
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpenMenu(null)}
                      className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-300 hover:bg-slate-700 cursor-pointer"
                    >
                      完成
                    </button>
                  </div>

                  {/* Quick Presets */}
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {[
                      { label: '一年级', ids: ['g1a', 'g1b'] as SemesterId[] },
                      { label: '二年级', ids: ['g2a', 'g2b'] as SemesterId[] },
                      { label: '1–2年级', ids: ['g1a', 'g1b', 'g2a', 'g2b'] as SemesterId[] },
                      { label: '1–3年级', ids: ['g1a', 'g1b', 'g2a', 'g2b', 'g3a', 'g3b'] as SemesterId[] },
                      {
                        label: '全部 1–6年级',
                        ids: ELEMENTARY_SEMESTERS.map((s) => s.id),
                      },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => onSelectSemesterPreset(preset.ids)}
                        className="rounded-lg border border-white/15 bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-slate-700 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {/* 12-Semester Grid */}
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {ELEMENTARY_SEMESTERS.map((sem) => {
                      const isSelected =
                        scopeKind === 'grade' && selectedSemesters.includes(sem.id);
                      const count =
                        curriculumMode === 'write'
                          ? sem.writeChars.length
                          : sem.readChars.length;
                      return (
                        <button
                          key={sem.id}
                          type="button"
                          onClick={() => onToggleSemester(sem.id)}
                          className={`forge-btn flex min-h-[48px] flex-col items-center justify-center rounded-xl border-b-2 px-2 py-1.5 text-xs font-extrabold cursor-pointer ${
                            isSelected
                              ? curriculumMode === 'write'
                                ? 'border-emerald-700 bg-emerald-400 text-slate-950'
                                : 'border-sky-700 bg-sky-400 text-slate-950'
                              : 'border-slate-950 bg-slate-800 text-slate-200 hover:bg-slate-700'
                          }`}
                        >
                          <span className="flex items-center gap-1">
                            {isSelected && <Check className="h-3 w-3" />}
                            {sem.label}
                          </span>
                          <span
                            className={`text-[10px] font-bold ${
                              isSelected ? 'text-slate-900/75' : 'text-slate-400'
                            }`}
                          >
                            {count}字
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 识字表 vs 写字表 Primary Toggle */}
            <div className="flex items-center rounded-xl bg-slate-900 p-1 text-xs font-extrabold ring-1 ring-white/10">
              <button
                type="button"
                onClick={() => onChangeCurriculumMode('read')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 transition cursor-pointer ${
                  scopeKind === 'grade' && curriculumMode === 'read'
                    ? 'bg-sky-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>识字表</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeCurriculumMode('write')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 transition cursor-pointer ${
                  scopeKind === 'grade' && curriculumMode === 'write'
                    ? 'bg-emerald-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <PenTool className="h-3.5 w-3.5" />
                <span>写字表</span>
              </button>
            </div>
          </div>

          {/* Right: Bonus / For-Fun Themed Decks Dropdown */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={openMenu === 'bonus'}
              aria-haspopup="menu"
              onClick={() => setOpenMenu((m) => (m === 'bonus' ? null : 'bonus'))}
              className={`forge-btn inline-flex min-h-[46px] items-center gap-2 rounded-xl border-b-4 px-3.5 py-2 text-xs font-extrabold cursor-pointer sm:text-sm ${
                scopeKind === 'deck'
                  ? 'border-amber-600 bg-amber-400 text-slate-950 shadow-sm'
                  : 'border-slate-950 bg-slate-800/90 text-amber-200 hover:bg-slate-700'
              }`}
            >
              <Gift className="h-4 w-4 shrink-0" />
              <span>
                {scopeKind === 'deck' && activeBonusDeck
                  ? `趣味拓展：${activeBonusDeck.isCustom ? activeBonusDeck.name : activeBonusDeck.subtitle}`
                  : '趣味拓展 · Bonus'}
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  openMenu === 'bonus' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openMenu === 'bonus' && (
              <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-72 rounded-2xl border-2 border-slate-700 bg-slate-900 p-3 text-white shadow-2xl">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-extrabold text-amber-300">
                    🎁 趣味主题词库（拓展加餐）
                  </span>
                </div>
                <div className="flex flex-col gap-1.5">
                  {decks.map((deck) => {
                    const isActive = scopeKind === 'deck' && deck.id === activeDeckId;
                    return (
                      <button
                        key={deck.id}
                        type="button"
                        onClick={() => {
                          onSelectDeck(deck.id);
                          setOpenMenu(null);
                        }}
                        className={`flex min-h-[48px] items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-extrabold transition cursor-pointer ${
                          isActive
                            ? 'border-amber-400 bg-amber-400 text-slate-950'
                            : 'border-white/10 bg-slate-800 text-slate-100 hover:bg-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className="text-base">{deck.icon}</span>
                          <span>{deck.isCustom ? deck.name : deck.subtitle}</span>
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            isActive ? 'bg-slate-950/15 text-slate-950' : 'bg-slate-900 text-slate-400'
                          }`}
                        >
                          {deck.entries.length}字
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
