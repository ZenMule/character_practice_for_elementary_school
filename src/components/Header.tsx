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
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Deck } from '../types';
import {
  CurriculumListMode,
  ELEMENTARY_SEMESTERS,
  SemesterId,
} from '../data/gradeWriting';
import { isSfxEnabled, playTileTap, setSfxEnabled } from '../utils/soundEffects';
import { DuoMascot } from './DuoMascot';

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
  dailyCheckInStreak: number;
  todayMinutes: number;
  todayCompletedCount: number;
  dailyGoalChars: number;
  onOpenParentDashboard: () => void;
}

const RANKS = [
  { minXp: 0, title: '拼音小萌新', level: 1, nextXp: 120 },
  { minXp: 120, title: '拼读小能手', level: 2, nextXp: 300 },
  { minXp: 300, title: '声调小达人', level: 3, nextXp: 600 },
  { minXp: 600, title: '汉字探险家', level: 4, nextXp: 1000 },
  { minXp: 1000, title: '超级汉字王', level: 5, nextXp: 1600 },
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
  dailyCheckInStreak,
  todayMinutes,
  todayCompletedCount,
  dailyGoalChars,
  onOpenParentDashboard,
}) => {
  const [openMenu, setOpenMenu] = useState<'grade' | 'bonus' | null>(null);
  const [sfxOn, setSfxOn] = useState<boolean>(() => isSfxEnabled());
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

  const handleToggleSfx = () => {
    const next = !sfxOn;
    setSfxOn(next);
    setSfxEnabled(next);
    if (next) playTileTap();
  };

  return (
    <header className="relative z-30 border-b-2 border-[#F0E3D0] bg-[#FFFDF8]/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:px-6">
        {/* Top Row: Panda Brand + Storybook Stats + SFX & Parent */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <DuoMascot mood="idle" size={50} />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black tracking-tight text-[#FF6B6B] sm:text-2xl">
                  汉字小乐园
                </h1>
                <span className="rounded-xl bg-[#FFF3E8] px-2 py-0.5 text-[11px] font-black text-[#DC6B23]">
                  简 · 繁
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2">
                <span className="rounded-lg bg-[#FFB703] px-1.5 py-0.5 text-[10px] font-black text-[#4A2E00]">
                  LV.{rank.level}
                </span>
                <span className="text-xs font-extrabold text-[#7D6B6E]">{rank.title}</span>
                <div className="hidden h-2.5 w-24 overflow-hidden rounded-full bg-[#F0E3D0] sm:block">
                  <div
                    className="duo-progress-bar h-full rounded-full bg-gradient-to-r from-[#FF8C42] via-[#FFB703] to-[#2EC4B6]"
                    style={{ width: `${Math.max(10, rank.progress)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Storybook HUD Pills + SFX Toggle + Parent */}
          <div className="flex items-center gap-2">
            <div
              title="连续打卡天数"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border-2 border-[#FFD9B3] bg-[#FFF3E8] px-3 text-sm font-black text-[#DC6B23]"
            >
              <Flame className="h-4 w-4 fill-[#FF8C42] text-[#FF8C42]" />
              <span>{dailyCheckInStreak}天</span>
            </div>

            <div
              title={`今日已完成 ${todayCompletedCount}/${dailyGoalChars} 字 · 已学约 ${todayMinutes} 分钟`}
              className={`hidden min-h-[42px] items-center gap-1.5 rounded-2xl border-2 px-3 text-xs font-black sm:inline-flex ${
                todayCompletedCount >= dailyGoalChars
                  ? 'border-[#2EC4B6] bg-[#E6FAF7] text-[#147A70]'
                  : 'border-[#BFE3F7] bg-[#EAF6FF] text-[#256EA1]'
              }`}
            >
              <span>📅 今日 {Math.min(todayCompletedCount, dailyGoalChars)}/{dailyGoalChars}字</span>
              <span className="opacity-75">· {todayMinutes}分</span>
            </div>

            <div
              title="总星星经验"
              className="hidden min-h-[42px] items-center gap-1.5 rounded-2xl border-2 border-[#FFE399] bg-[#FFF8DB] px-3 text-sm font-black text-[#B86E00] lg:inline-flex"
            >
              <Zap className="h-4 w-4 fill-[#FFB703] text-[#D99300]" />
              <span>{totalXp}</span>
            </div>

            <div
              title="已解锁勋章"
              className="hidden min-h-[42px] items-center gap-1.5 rounded-2xl border-2 border-[#DECFF2] bg-[#F4EEFF] px-3 text-sm font-black text-[#7B52B0] md:inline-flex"
            >
              <Award className="h-4 w-4 text-[#9B72CF]" />
              <span>{unlockedBadgeCount}</span>
            </div>

            <button
              type="button"
              onClick={handleToggleSfx}
              title={sfxOn ? '关闭音效' : '开启音效'}
              aria-label={sfxOn ? '关闭音效' : '开启音效'}
              className={`duo-btn inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-2xl border-2 border-b-4 px-2.5 cursor-pointer ${
                sfxOn
                  ? 'border-[#A2D6F5] border-b-[#4EA8DE] bg-[#EAF6FF] text-[#256EA1]'
                  : 'border-[#F0E3D0] border-b-[#DECBB0] bg-[#FFF9EE] text-[#B3A1A3]'
              }`}
            >
              {sfxOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                playTileTap();
                onOpenParentDashboard();
              }}
              className="duo-btn inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#F0E3D0] border-b-[#DECBB0] bg-white px-3.5 py-2 text-xs font-black text-[#5C4749] hover:bg-[#FFF9EE] cursor-pointer"
            >
              <Shield className="h-4 w-4 text-[#FF6B6B]" />
              <span>家长</span>
            </button>
          </div>
        </div>

        {/* Row 2: Cozy Curriculum Controls Bar */}
        <div
          ref={menuAreaRef}
          className="relative flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border-2 border-[#F0E3D0] bg-[#FFF8EB] p-2"
        >
          {/* Left: Primary Grade-Level Curriculum Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === 'grade'}
                aria-haspopup="listbox"
                onClick={() => {
                  playTileTap();
                  setOpenMenu((m) => (m === 'grade' ? null : 'grade'));
                }}
                className={`duo-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-b-4 px-4 py-2 text-sm font-black cursor-pointer ${
                  scopeKind === 'grade'
                    ? 'border-[#E04F4F] bg-[#FF6B6B] text-white'
                    : 'border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#5C4749] hover:bg-[#FFFDF8]'
                }`}
              >
                <GraduationCap className="h-4 w-4 shrink-0" />
                <span>年级：{gradeSummaryLabel}</span>
                {scopeKind === 'grade' && (
                  <span className="rounded-lg bg-white/25 px-1.5 py-0.5 text-[11px] font-black">
                    {activeDeck.entries.length}字
                  </span>
                )}
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${
                    openMenu === 'grade' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openMenu === 'grade' && (
                <div className="absolute left-0 top-[calc(100%+8px)] z-50 w-[330px] rounded-3xl border-2 border-[#F0E3D0] bg-[#FFFDF8] p-4 text-[#3D2C2E] shadow-xl sm:w-[420px]">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-black text-[#FF6B6B]">
                      统编版小学语文（可多选学期）
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpenMenu(null)}
                      className="duo-btn rounded-xl border-2 border-b-4 border-[#1E9B8F] bg-[#2EC4B6] px-3 py-1 text-xs font-black text-white cursor-pointer"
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
                        onClick={() => {
                          playTileTap();
                          onSelectSemesterPreset(preset.ids);
                        }}
                        className="rounded-xl border-2 border-[#FFD6D6] bg-[#FFF0F0] px-2.5 py-1 text-[11px] font-extrabold text-[#E04F4F] hover:bg-[#FFE3E3] cursor-pointer"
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
                          onClick={() => {
                            playTileTap();
                            onToggleSemester(sem.id);
                          }}
                          className={`duo-btn flex min-h-[48px] flex-col items-center justify-center rounded-2xl border-2 border-b-4 px-2 py-1.5 text-xs font-black cursor-pointer ${
                            isSelected
                              ? curriculumMode === 'write'
                                ? 'border-[#1E9B8F] bg-[#2EC4B6] text-white'
                                : 'border-[#3282B8] bg-[#4EA8DE] text-white'
                              : 'border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#5C4749] hover:bg-[#FFF9EE]'
                          }`}
                        >
                          <span className="flex items-center gap-1">
                            {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                            {sem.label}
                          </span>
                          <span
                            className={`text-[10px] font-bold ${
                              isSelected ? 'text-white/90' : 'text-[#A39294]'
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

            {/* 识字表 vs 写字表 (Auto-switched per section, still manually toggleable!) */}
            <div
              title="选拼音/打拼音/拼汉字自动切识字表，学写字自动切写字表"
              className="flex items-center rounded-2xl border-2 border-[#F0E3D0] bg-white p-1 text-xs font-black"
            >
              <button
                type="button"
                onClick={() => {
                  playTileTap();
                  onChangeCurriculumMode('read');
                }}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 transition cursor-pointer ${
                  scopeKind === 'grade' && curriculumMode === 'read'
                    ? 'bg-[#4EA8DE] text-white'
                    : 'text-[#8C7A7C] hover:text-[#3D2C2E]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>识字表</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playTileTap();
                  onChangeCurriculumMode('write');
                }}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 transition cursor-pointer ${
                  scopeKind === 'grade' && curriculumMode === 'write'
                    ? 'bg-[#2EC4B6] text-white'
                    : 'text-[#8C7A7C] hover:text-[#3D2C2E]'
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
              onClick={() => {
                playTileTap();
                setOpenMenu((m) => (m === 'bonus' ? null : 'bonus'));
              }}
              className={`duo-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-b-4 px-3.5 py-2 text-xs font-black cursor-pointer sm:text-sm ${
                scopeKind === 'deck'
                  ? 'border-[#D99300] bg-[#FFB703] text-[#4A2E00]'
                  : 'border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#7D6B6E] hover:bg-[#FFF9EE]'
              }`}
            >
              <Gift
                className={`h-4 w-4 shrink-0 ${
                  scopeKind === 'deck' ? 'text-[#4A2E00]' : 'text-[#FF8C42]'
                }`}
              />
              <span>
                {scopeKind === 'deck' && activeBonusDeck
                  ? `趣味拓展：${activeBonusDeck.isCustom ? activeBonusDeck.name : activeBonusDeck.subtitle}`
                  : '趣味词库'}
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  openMenu === 'bonus' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openMenu === 'bonus' && (
              <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-76 rounded-3xl border-2 border-[#F0E3D0] bg-[#FFFDF8] p-3.5 text-[#3D2C2E] shadow-xl">
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <span className="text-xs font-black text-[#DC6B23]">
                    🎁 趣味主题词库（{decks.length} 个主题）
                  </span>
                </div>
                <div className="flex max-h-96 flex-col gap-1.5 overflow-y-auto pr-1">
                  {decks.map((deck) => {
                    const isActive = scopeKind === 'deck' && deck.id === activeDeckId;
                    return (
                      <button
                        key={deck.id}
                        type="button"
                        onClick={() => {
                          playTileTap();
                          onSelectDeck(deck.id);
                          setOpenMenu(null);
                        }}
                        className={`duo-btn flex min-h-[48px] items-center justify-between rounded-2xl border-2 border-b-4 px-3 py-2 text-left text-xs font-black cursor-pointer ${
                          isActive
                            ? 'border-[#D99300] bg-[#FFB703] text-[#4A2E00]'
                            : 'border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#5C4749] hover:bg-[#FFF9EE]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className="text-base">{deck.icon}</span>
                          <span>{deck.isCustom ? deck.name : deck.subtitle}</span>
                        </span>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-black ${
                            isActive ? 'bg-black/10 text-[#4A2E00]' : 'bg-[#FFF8EB] text-[#7D6B6E]'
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
