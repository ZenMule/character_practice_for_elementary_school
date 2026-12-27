import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Lock,
  Unlock,
  PlusCircle,
  BarChart3,
  Trash2,
  RotateCcw,
  Sparkles,
  Check,
  Volume2,
  AlertTriangle,
  CalendarCheck2,
  Clock,
  Flame,
  RefreshCw,
} from 'lucide-react';
import { DailyPlanState, Deck, DeckEntry, MistakeCategory, UserProgress } from '../types';
import { lookupCharStructure } from '../data/decks';
import { analyzeEntryPinyin, parseParentTextToPairs } from '../utils/pinyin';
import { getTraditionalCharInContext } from '../utils/traditional';
import {
  MISTAKE_CATEGORY_META,
  MODE_LABELS,
  getTodayDateString,
} from '../utils/mistakes';
import { DAILY_GOAL_PRESETS } from '../utils/dailyPlan';
import {
  getChineseVoices,
  getPreferredVoiceURI,
  isNeuralAudioEnabled,
  setNeuralAudioEnabled,
  setPreferredVoiceURI,
  speakChinese,
  speakWithWebSpeech,
} from '../utils/speech';

interface ParentDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  allDecks: Deck[];
  activeDeckId: string;
  progress: UserProgress;
  dailyPlan: DailyPlanState;
  dailyCheckInStreak: number;
  onChangeDailyGoal: (goalChars: number) => void;
  onRefreshDailyPlan: () => void;
  onCreateCustomDeck: (deck: Deck) => void;
  onDeleteCustomDeck: (deckId: string) => void;
  onSelectDeck: (deckId: string) => void;
  onResetProgress: () => void;
}

interface MathChallenge {
  a: number;
  b: number;
  op: '×' | '+';
  answer: number;
}

function generateMathChallenge(): MathChallenge {
  const useMult = Math.random() > 0.35;
  if (useMult) {
    const a = 6 + Math.floor(Math.random() * 8);
    const b = 4 + Math.floor(Math.random() * 6);
    return { a, b, op: '×', answer: a * b };
  }
  const a = 18 + Math.floor(Math.random() * 25);
  const b = 14 + Math.floor(Math.random() * 19);
  return { a, b, op: '+', answer: a + b };
}

export const ParentDashboard: React.FC<ParentDashboardProps> = ({
  isOpen,
  onClose,
  allDecks,
  activeDeckId,
  progress,
  dailyPlan,
  dailyCheckInStreak,
  onChangeDailyGoal,
  onRefreshDailyPlan,
  onCreateCustomDeck,
  onDeleteCustomDeck,
  onSelectDeck,
  onResetProgress,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [challenge, setChallenge] = useState<MathChallenge>(() => generateMathChallenge());
  const [mathInput, setMathInput] = useState('');
  const [mathError, setMathError] = useState(false);

  const [tab, setTab] = useState<'report' | 'stats' | 'generator'>('report');
  const [mistakeScope, setMistakeScope] = useState<'today' | 'all'>('all');
  const [filterDeckId, setFilterDeckId] = useState<string>(activeDeckId);
  const [sortBy, setSortBy] = useState<'order' | 'pinyinAsc' | 'writingAsc'>('order');

  // Custom deck generator form state
  const [deckTitle, setDeckTitle] = useState('');
  const [rawChineseInput, setRawChineseInput] = useState('森林 海洋 晴朗 蜻蜓 梦想 科学');
  const [confirmReset, setConfirmReset] = useState(false);
  const [createdBanner, setCreatedBanner] = useState<string | null>(null);

  // Audio & voice settings
  const [useNeural, setUseNeural] = useState<boolean>(() => isNeuralAudioEnabled());
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>(() => getPreferredVoiceURI());
  const [zhVoices, setZhVoices] = useState<SpeechSynthesisVoice[]>(() => getChineseVoices());

  useEffect(() => {
    if (!isOpen) return;
    const refreshVoices = () => setZhVoices(getChineseVoices());
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
      return () => {
        window.speechSynthesis.removeEventListener('voiceschanged', refreshVoices);
      };
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setUnlocked(false);
      setMathInput('');
      setMathError(false);
      setConfirmReset(false);
      setCreatedBanner(null);
    } else {
      setChallenge(generateMathChallenge());
      setFilterDeckId(activeDeckId);
    }
  }, [isOpen, activeDeckId]);

  const previewEntries = useMemo(() => {
    const pairs = parseParentTextToPairs(rawChineseInput);
    return pairs.map(({ char, word }) => {
      const struct = lookupCharStructure(char, word);
      const py = analyzeEntryPinyin(struct.word, struct.char);
      return {
        entry: struct,
        pinyin: py,
      };
    });
  }, [rawChineseInput]);

  const inspectedDeck = useMemo(
    () => allDecks.find((d) => d.id === filterDeckId) ?? allDecks[0],
    [allDecks, filterDeckId]
  );

  const sortedStatsRows = useMemo(() => {
    const rows = inspectedDeck.entries.map((entry, idx) => {
      const m = progress.mastery[entry.char];
      return {
        idx,
        entry,
        pinyinScore: m?.pinyinScore ?? 0,
        pinyinAttempts: m?.pinyinAttempts ?? 0,
        pinyinCorrect: m?.pinyinCorrect ?? 0,
        writingScore: m?.writingScore ?? 0,
        writingAttempts: m?.writingAttempts ?? 0,
        writingCorrect: m?.writingCorrect ?? 0,
      };
    });

    if (sortBy === 'pinyinAsc') {
      rows.sort((a, b) => a.pinyinScore - b.pinyinScore);
    } else if (sortBy === 'writingAsc') {
      rows.sort((a, b) => a.writingScore - b.writingScore);
    }
    return rows.slice(0, 60).map((row) => ({
      ...row,
      markedPinyin: analyzeEntryPinyin(row.entry.word, row.entry.char).marked,
    }));
  }, [inspectedDeck, progress.mastery, sortBy]);

  const today = getTodayDateString();
  const todayLog = progress.dailyLogs[today];
  const todayMinutes = Math.floor((todayLog?.activeSeconds ?? 0) / 60);
  const todayCompletedChars = todayLog?.completedChars ?? [];
  const todayMistakesCount = todayLog?.mistakesCount ?? 0;

  const filteredMistakes = useMemo(() => {
    if (mistakeScope === 'today') {
      return progress.mistakes.filter((m) => m.date === today);
    }
    return progress.mistakes;
  }, [progress.mistakes, mistakeScope, today]);

  const rankedMistakeCategories = useMemo(() => {
    const counts = new Map<MistakeCategory, number>();
    if (mistakeScope === 'today') {
      for (const rec of filteredMistakes) {
        counts.set(rec.category, (counts.get(rec.category) ?? 0) + 1);
      }
    } else {
      for (const [cat, count] of Object.entries(progress.mistakeCounts)) {
        if (count && count > 0) {
          counts.set(cat as MistakeCategory, count);
        }
      }
    }

    const total = Array.from(counts.values()).reduce((sum, n) => sum + n, 0);
    return Array.from(counts.entries())
      .map(([category, count]) => ({
        category,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
        meta: MISTAKE_CATEGORY_META[category],
      }))
      .sort((a, b) => b.count - a.count);
  }, [mistakeScope, filteredMistakes, progress.mistakeCounts]);

  if (!isOpen) return null;

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(mathInput.trim()) === challenge.answer) {
      setUnlocked(true);
      setMathError(false);
    } else {
      setMathError(true);
      setMathInput('');
    }
  };

  const handleGenerateDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (previewEntries.length === 0) return;

    const cleanName = deckTitle.trim() || `自选词库 ${allDecks.filter((d) => d.isCustom).length + 1}`;
    const entries: DeckEntry[] = previewEntries.map((p) => p.entry);

    const newDeck: Deck = {
      id: `custom-${Date.now()}`,
      name: cleanName,
      subtitle: `${entries.length}字自选词库`,
      icon: '📘',
      accent: 'rose',
      isCustom: true,
      entries,
    };

    onCreateCustomDeck(newDeck);
    onSelectDeck(newDeck.id);
    setFilterDeckId(newDeck.id);
    setDeckTitle('');
    setCreatedBanner(`已生成并启用「${cleanName}」（共 ${entries.length} 字）！`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Parent Dashboard"
    >
      <div className="flex h-full w-full max-w-2xl flex-col bg-[#FFF8EB] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b-2 border-[#F0E3D0] bg-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#4EA8DE] text-white">
              {unlocked ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-lg font-black text-[#3D2C2E]">家长控制台</h2>
              <p className="text-xs font-bold text-[#7D6B6E]">
                {unlocked
                  ? '每日 10–15 分钟学习控制 · 错题类型诊断 · 词库管理'
                  : '请先完成简单的口算验证以进入家长设置'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭家长控制台"
            className="duo-btn flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#7D6B6E] hover:bg-[#FFF8EB] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Locked View: Simple Math Gate */}
        {!unlocked ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6">
            <div className="duo-card w-full max-w-sm rounded-3xl p-6 text-center">
              <span className="inline-flex rounded-full bg-[#FFF6D6] px-3 py-1 text-xs font-black text-[#7A5200]">
                家长验证
              </span>
              <p className="mt-3 text-sm font-bold text-[#7D6B6E]">
                请答对下面这道题以查看学情报告与设置：
              </p>
              <div className="my-5 rounded-2xl bg-[#FFF8EB] py-4 font-mono text-3xl font-black text-[#3D2C2E]">
                {challenge.a} {challenge.op} {challenge.b} = ?
              </div>

              <form onSubmit={handleUnlockSubmit} className="flex flex-col gap-3">
                <input
                  type="number"
                  inputMode="numeric"
                  value={mathInput}
                  onChange={(e) => {
                    setMathInput(e.target.value);
                    if (mathError) setMathError(false);
                  }}
                  placeholder="请输入答案"
                  aria-label="口算验证答案"
                  autoFocus
                  className="min-h-[54px] w-full rounded-2xl border-2 border-[#F0E3D0] bg-[#FFF8EB] px-4 text-center font-mono text-2xl font-black text-[#3D2C2E] focus:border-[#4EA8DE] focus:bg-white focus:outline-none"
                />
                {mathError && (
                  <p className="text-xs font-black text-[#E04F4F]">
                    答案不对，再算一次试试！
                  </p>
                )}
                <button
                  type="submit"
                  className="duo-btn min-h-[52px] w-full rounded-2xl border-2 border-b-4 border-[#1E9B8F] bg-[#2EC4B6] text-base font-black text-white hover:bg-[#25b3a6] cursor-pointer"
                >
                  解锁控制台
                </button>
              </form>
            </div>
          </div>
        ) : (
          /* Unlocked Parent Dashboard Content */
          <div className="flex flex-1 flex-col overflow-hidden">
            {/* Sub-Navigation */}
            <div className="flex flex-wrap items-center gap-2 border-b-2 border-[#F0E3D0] bg-white px-6 py-3">
              <button
                type="button"
                onClick={() => setTab('report')}
                className={`duo-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-b-4 px-4 py-1.5 text-sm font-black cursor-pointer ${
                  tab === 'report'
                    ? 'border-[#3282B8] bg-[#4EA8DE] text-white'
                    : 'border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#7D6B6E] hover:bg-[#FFF8EB]'
                }`}
              >
                <AlertTriangle className="h-4 w-4" />
                <span>错题诊断 & 日报</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('stats')}
                className={`duo-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-b-4 px-4 py-1.5 text-sm font-black cursor-pointer ${
                  tab === 'stats'
                    ? 'border-[#1E9B8F] bg-[#2EC4B6] text-white'
                    : 'border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#7D6B6E] hover:bg-[#FFF8EB]'
                }`}
              >
                <BarChart3 className="h-4 w-4" />
                <span>字库掌握度 & 设置</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('generator')}
                className={`duo-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-b-4 px-4 py-1.5 text-sm font-black cursor-pointer ${
                  tab === 'generator'
                    ? 'border-[#DC6B23] bg-[#FF8C42] text-white'
                    : 'border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#7D6B6E] hover:bg-[#FFF8EB]'
                }`}
              >
                <PlusCircle className="h-4 w-4" />
                <span>导入生词</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {tab === 'report' ? (
                <div className="flex flex-col gap-5">
                  {/* Today's Study Overview Cards */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-2xl border-2 border-[#F0E3D0] bg-white p-3.5">
                      <span className="flex items-center gap-1 text-xs font-extrabold text-[#7D6B6E]">
                        <CalendarCheck2 className="h-3.5 w-3.5 text-[#2EC4B6]" />
                        今日进度
                      </span>
                      <p className="mt-1 text-2xl font-black text-[#3D2C2E]">
                        {todayCompletedChars.length}
                        <span className="text-sm font-bold text-[#A39294]">
                          /{dailyPlan.targetCount}字
                        </span>
                      </p>
                    </div>
                    <div className="rounded-2xl border-2 border-[#F0E3D0] bg-white p-3.5">
                      <span className="flex items-center gap-1 text-xs font-extrabold text-[#7D6B6E]">
                        <Clock className="h-3.5 w-3.5 text-[#4EA8DE]" />
                        今日学时
                      </span>
                      <p className="mt-1 text-2xl font-black text-[#3D2C2E]">
                        {todayMinutes}
                        <span className="text-sm font-bold text-[#A39294]"> 分钟</span>
                      </p>
                    </div>
                    <div className="rounded-2xl border-2 border-[#F0E3D0] bg-white p-3.5">
                      <span className="flex items-center gap-1 text-xs font-extrabold text-[#7D6B6E]">
                        <Flame className="h-3.5 w-3.5 text-[#FF8C42]" />
                        连续打卡
                      </span>
                      <p className="mt-1 text-2xl font-black text-[#FF8C42]">
                        {dailyCheckInStreak}
                        <span className="text-sm font-bold text-[#A39294]"> 天</span>
                      </p>
                    </div>
                    <div className="rounded-2xl border-2 border-[#F0E3D0] bg-white p-3.5">
                      <span className="flex items-center gap-1 text-xs font-extrabold text-[#7D6B6E]">
                        <AlertTriangle className="h-3.5 w-3.5 text-[#FF6B6B]" />
                        今日错题
                      </span>
                      <p className="mt-1 text-2xl font-black text-[#E04F4F]">
                        {todayMistakesCount}
                        <span className="text-sm font-bold text-[#A39294]"> 次</span>
                      </p>
                    </div>
                  </div>

                  {/* Daily 10–15 Min Workload Controller */}
                  <div className="rounded-3xl border-2 border-[#F0E3D0] bg-white p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-black text-[#3D2C2E]">
                          📅 每日学习量控制（自动平衡新字与错题复习）
                        </h3>
                        <p className="text-xs font-bold text-[#7D6B6E]">
                          系统按 40% 错题巩固 + 50% 今日新字 + 10% 间隔复习分配，避免一次塞太多字
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onRefreshDailyPlan}
                        className="duo-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-b-4 border-[#99D2F2] border-b-[#4EA8DE] bg-[#F2F9FF] px-3 text-xs font-black text-[#3282B8] cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>换一批今日生字</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {DAILY_GOAL_PRESETS.map((preset) => {
                        const active = progress.dailyGoalChars === preset.count;
                        return (
                          <button
                            key={preset.count}
                            type="button"
                            onClick={() => onChangeDailyGoal(preset.count)}
                            className={`duo-btn flex flex-col items-center rounded-2xl border-2 border-b-4 px-3 py-2.5 text-center cursor-pointer ${
                              active
                                ? 'border-[#1E9B8F] bg-[#2EC4B6] text-white'
                                : 'border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#5C4749] hover:bg-[#FFF8EB]'
                            }`}
                          >
                            <span className="text-base font-black">{preset.count} 字 / 天</span>
                            <span
                              className={`text-[11px] font-bold ${
                                active ? 'text-white/90' : 'text-[#7D6B6E]'
                              }`}
                            >
                              {preset.minutesLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Today's assigned character pills */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-2xl bg-[#FFF8EB] p-3">
                      <span className="mr-1 text-xs font-black text-[#7D6B6E]">今日精选：</span>
                      {dailyPlan.chars.map((ch) => {
                        const isReview = dailyPlan.reviewChars.includes(ch);
                        const isDone = todayCompletedChars.includes(ch);
                        return (
                          <span
                            key={ch}
                            title={isReview ? '错题/薄弱复习' : '今日新字'}
                            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-sm font-black ${
                              isDone
                                ? 'border-[#2EC4B6] bg-[#D4F6F2] text-[#147A70]'
                                : isReview
                                ? 'border-[#FFD180] bg-[#FFF7EE] text-[#DC6B23]'
                                : 'border-[#F0E3D0] bg-white text-[#3D2C2E]'
                            }`}
                          >
                            <span className="hanzi-serif text-base">{ch}</span>
                            {isDone ? (
                              <span className="text-[10px]">✓</span>
                            ) : isReview ? (
                              <span className="text-[10px]">复</span>
                            ) : null}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mistake Category Breakdown & Parent Coaching Tips */}
                  <div className="rounded-3xl border-2 border-[#F0E3D0] bg-white p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-black text-[#3D2C2E]">
                          🔍 错题类型诊断（看看孩子最容易错在哪）
                        </h3>
                        <p className="text-xs font-bold text-[#7D6B6E]">
                          自动按平翘舌、前后鼻音、声调、y/w 改写、笔顺等维度归类
                        </p>
                      </div>

                      <div className="flex items-center rounded-xl border-2 border-[#F0E3D0] bg-[#FFF8EB] p-0.5 text-xs font-black">
                        <button
                          type="button"
                          onClick={() => setMistakeScope('today')}
                          className={`rounded-lg px-3 py-1 transition cursor-pointer ${
                            mistakeScope === 'today'
                              ? 'bg-[#4EA8DE] text-white'
                              : 'text-[#7D6B6E]'
                          }`}
                        >
                          仅看今天
                        </button>
                        <button
                          type="button"
                          onClick={() => setMistakeScope('all')}
                          className={`rounded-lg px-3 py-1 transition cursor-pointer ${
                            mistakeScope === 'all'
                              ? 'bg-[#4EA8DE] text-white'
                              : 'text-[#7D6B6E]'
                          }`}
                        >
                          全部累计
                        </button>
                      </div>
                    </div>

                    {rankedMistakeCategories.length === 0 ? (
                      <div className="rounded-2xl bg-[#EEFCF9] p-5 text-center">
                        <p className="text-sm font-black text-[#147A70]">
                          🎉 {mistakeScope === 'today' ? '今天还没有错题记录，表现超棒！' : '暂无错题记录，开始练习后这里会自动生成薄弱点分析。'}
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {rankedMistakeCategories.map((item, idx) => (
                          <div
                            key={item.category}
                            className="rounded-2xl border border-[#ececec] bg-[#fafafa] p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className="inline-block h-3 w-3 rounded-full"
                                  style={{ backgroundColor: item.meta.color }}
                                />
                                <span className="text-sm font-black text-[#3D2C2E]">
                                  {item.meta.label}
                                </span>
                                {idx === 0 && (
                                  <span className="rounded-full bg-[#FFE8E8] px-2 py-0.5 text-[10px] font-black text-[#E04F4F]">
                                    最需关注
                                  </span>
                                )}
                              </div>
                              <span className="font-mono text-sm font-black text-[#5C4749]">
                                {item.count} 次 ({item.pct}%)
                              </span>
                            </div>

                            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#F0E3D0]">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${Math.max(8, item.pct)}%`,
                                  backgroundColor: item.meta.color,
                                }}
                              />
                            </div>

                            <p className="mt-2 text-xs font-bold text-[#666666]">
                              💡 辅导建议：{item.meta.parentTip}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Recent Mistake Details Log */}
                  <div className="rounded-3xl border-2 border-[#F0E3D0] bg-white p-4">
                    <h3 className="mb-3 text-sm font-black text-[#3D2C2E]">
                      📝 最近错题明细（{filteredMistakes.length} 条）
                    </h3>

                    {filteredMistakes.length === 0 ? (
                      <p className="py-4 text-center text-xs font-bold text-[#A39294]">
                        暂无错题明细
                      </p>
                    ) : (
                      <div className="flex max-h-80 flex-col divide-y divide-[#F2E7D6] overflow-y-auto pr-1">
                        {filteredMistakes.slice(0, 40).map((m) => {
                          const meta = MISTAKE_CATEGORY_META[m.category];
                          return (
                            <div
                              key={m.id}
                              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="hanzi-serif flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF6D6] text-2xl text-[#3D2C2E]">
                                  {m.char}
                                </span>
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-black text-[#3D2C2E]">
                                      {m.word}（{m.targetPinyin}）
                                    </span>
                                    <span className="rounded-md bg-[#FBF3E4] px-1.5 py-0.5 text-[10px] font-black text-[#7D6B6E]">
                                      {MODE_LABELS[m.mode]}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-bold">
                                    <span
                                      className="rounded-md px-1.5 py-0.5 text-[10px] font-black text-white"
                                      style={{ backgroundColor: meta.color }}
                                    >
                                      {meta.shortLabel}
                                    </span>
                                    <span className="text-[#E04F4F]">误选：{m.actual}</span>
                                    <span className="text-[#A39294]">→</span>
                                    <span className="text-[#147A70]">正确：{m.expected}</span>
                                  </div>
                                </div>
                              </div>
                              <span className="font-mono text-[11px] font-bold text-[#A39294]">
                                {m.date}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : tab === 'stats' ? (
                <div className="flex flex-col gap-5">
                  {/* Summary Metrics */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-2xl border-2 border-[#F0E3D0] bg-white p-4">
                      <span className="text-xs font-extrabold text-[#7D6B6E]">最高连击</span>
                      <p className="mt-1 text-2xl font-black text-[#3D2C2E]">
                        {progress.bestTypingStreak}
                      </p>
                    </div>
                    <div className="rounded-2xl border-2 border-[#F0E3D0] bg-white p-4">
                      <span className="text-xs font-extrabold text-[#7D6B6E]">完成习字轮次</span>
                      <p className="mt-1 text-2xl font-black text-[#3D2C2E]">
                        {progress.dojoSessionsCompleted}
                      </p>
                    </div>
                    <div className="rounded-2xl border-2 border-[#F0E3D0] bg-white p-4">
                      <span className="text-xs font-extrabold text-[#7D6B6E]">已获勋章</span>
                      <p className="mt-1 text-2xl font-black text-[#3D2C2E]">
                        {progress.unlockedBadges.length} / 6
                      </p>
                    </div>
                  </div>

                  {/* Deck Selector & Sort Filter */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#F0E3D0] bg-white p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {allDecks.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setFilterDeckId(d.id)}
                          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-black transition cursor-pointer ${
                            filterDeckId === d.id
                              ? 'border-[#FFB703] bg-[#FFFDF0] text-[#3D2C2E]'
                              : 'border-[#F0E3D0] bg-[#FFF8EB] text-[#7D6B6E] hover:bg-[#eeeeee]'
                          }`}
                        >
                          <span>{d.icon}</span>
                          <span>{d.isCustom ? d.name : d.subtitle}</span>
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      {inspectedDeck.isCustom && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCustomDeck(inspectedDeck.id);
                            setFilterDeckId(allDecks[0].id);
                          }}
                          className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border-2 border-[#FFE8E8] bg-[#FFF2F2] px-3 text-xs font-black text-[#E04F4F] hover:bg-[#FFE8E8] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>删除词库</span>
                        </button>
                      )}
                      <select
                        value={sortBy}
                        onChange={(e) =>
                          setSortBy(e.target.value as 'order' | 'pinyinAsc' | 'writingAsc')
                        }
                        aria-label="排序方式"
                        className="min-h-[42px] rounded-xl border-2 border-[#F0E3D0] bg-[#FFF8EB] px-3 text-xs font-black text-[#5C4749]"
                      >
                        <option value="order">词库默认顺序</option>
                        <option value="pinyinAsc">拼音掌握度从低到高</option>
                        <option value="writingAsc">书写掌握度从低到高</option>
                      </select>
                    </div>
                  </div>

                  {/* Per-Character Pinyin vs Writing Table */}
                  <div className="overflow-hidden rounded-2xl border-2 border-[#F0E3D0] bg-white">
                    <div className="grid grid-cols-12 border-b-2 border-[#F0E3D0] bg-[#FFF8EB] px-4 py-2.5 text-xs font-black text-[#7D6B6E]">
                      <div className="col-span-4">汉字（简 / 繁）与例词</div>
                      <div className="col-span-4">拼音掌握度</div>
                      <div className="col-span-4">书写掌握度</div>
                    </div>

                    <div className="divide-y divide-[#F2E7D6]">
                      {sortedStatsRows.map((row) => {
                        const trad = getTraditionalCharInContext(row.entry.word, row.entry.char);
                        return (
                          <div
                            key={row.entry.char}
                            className="grid grid-cols-12 items-center gap-2 px-4 py-3 text-sm"
                          >
                            <div className="col-span-4 flex items-center gap-3">
                              <div className="flex flex-col items-center">
                                <span className="hanzi-serif text-3xl leading-none text-[#3D2C2E]">
                                  {row.entry.char}
                                </span>
                                {trad.differs && (
                                  <span className="hanzi-serif mt-0.5 text-xs font-bold text-[#DC6B23]">
                                    繁 {trad.char}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-col">
                                <span className="font-black text-[#3D2C2E]">{row.entry.word}</span>
                                <span className="font-mono text-xs text-[#7D6B6E]">
                                  {row.markedPinyin} · 难度{row.entry.writingTier}
                                </span>
                              </div>
                            </div>

                            <div className="col-span-4 pr-2">
                              <div className="mb-1 flex justify-between text-xs font-black">
                                <span className="text-[#1E9B8F]">{row.pinyinScore}%</span>
                                <span className="text-[#A39294]">
                                  {row.pinyinCorrect}/{row.pinyinAttempts}
                                </span>
                              </div>
                              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F0E3D0]">
                                <div
                                  className="h-full rounded-full bg-[#2EC4B6] transition-all"
                                  style={{ width: `${row.pinyinScore}%` }}
                                />
                              </div>
                            </div>

                            <div className="col-span-4 pr-2">
                              <div className="mb-1 flex justify-between text-xs font-black">
                                <span className="text-[#3282B8]">{row.writingScore}%</span>
                                <span className="text-[#A39294]">
                                  {row.writingCorrect}/{row.writingAttempts}
                                </span>
                              </div>
                              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F0E3D0]">
                                <div
                                  className="h-full rounded-full bg-[#4EA8DE] transition-all"
                                  style={{ width: `${row.writingScore}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Audio & Voice Quality Settings */}
                  <div className="flex flex-col gap-3 rounded-2xl border-2 border-[#F0E3D0] bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="flex items-center gap-1.5 text-sm font-black text-[#3D2C2E]">
                          <Volume2 className="h-4 w-4 text-[#4EA8DE]" />
                          <span>发音设置</span>
                        </h4>
                        <p className="text-xs font-bold text-[#7D6B6E]">
                          内置词库默认播放高质量神经语音 MP3（晓晓）。其他词使用下方浏览器语音。
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !useNeural;
                          setUseNeural(next);
                          setNeuralAudioEnabled(next);
                        }}
                        className={`min-h-[40px] rounded-xl border-2 px-3.5 text-xs font-black transition cursor-pointer ${
                          useNeural
                            ? 'border-[#2EC4B6] bg-[#D4F6F2] text-[#147A70]'
                            : 'border-[#F0E3D0] bg-[#FFF8EB] text-[#7D6B6E]'
                        }`}
                      >
                        {useNeural ? '神经语音：开' : '神经语音：关'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={selectedVoiceURI}
                        onChange={(e) => {
                          const uri = e.target.value;
                          setSelectedVoiceURI(uri);
                          setPreferredVoiceURI(uri);
                        }}
                        aria-label="备选中文浏览器语音"
                        className="min-h-[44px] min-w-[200px] flex-1 rounded-xl border-2 border-[#F0E3D0] bg-[#FFF8EB] px-3 text-xs font-bold text-[#5C4749]"
                      >
                        <option value="">自动选择最稳定的本地中文语音</option>
                        {zhVoices.map((v) => (
                          <option key={v.voiceURI} value={v.voiceURI}>
                            {v.name} ({v.lang}) {v.localService ? '[本地]' : '[在线]'}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => speakChinese('清楚')}
                        className="duo-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-b-4 border-[#3282B8] bg-[#4EA8DE] px-3.5 text-xs font-black text-white cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>试听内置</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          speakWithWebSpeech('你好，汉字工坊', 0.9, selectedVoiceURI || undefined)
                        }
                        className="duo-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-b-4 border-[#F0E3D0] border-b-[#DECBB0] bg-white px-3.5 text-xs font-black text-[#5C4749] cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>试听备选</span>
                      </button>
                    </div>
                  </div>

                  {/* Safe Reset Progress Section */}
                  <div className="flex items-center justify-between rounded-2xl border-2 border-[#F0E3D0] bg-white p-4">
                    <div>
                      <h4 className="text-sm font-black text-[#3D2C2E]">重置所有学习与错题记录</h4>
                      <p className="text-xs font-bold text-[#7D6B6E]">
                        清空本地保存的掌握度、错题分析、打卡记录和勋章。
                      </p>
                    </div>
                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-[#FFE8E8] bg-[#FFF2F2] px-4 text-xs font-black text-[#E04F4F] hover:bg-[#FFE8E8] cursor-pointer"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>重置记录</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onResetProgress();
                            setConfirmReset(false);
                          }}
                          className="min-h-[44px] rounded-xl bg-[#FF6B6B] px-4 text-xs font-black text-white hover:bg-[#E04F4F] cursor-pointer"
                        >
                          确认重置
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="min-h-[44px] rounded-xl border-2 border-[#F0E3D0] px-3 text-xs font-black text-[#7D6B6E] cursor-pointer"
                        >
                          取消
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Auto-Deck Generator via pinyin-pro */
                <form onSubmit={handleGenerateDeck} className="flex flex-col gap-4">
                  {createdBanner && (
                    <div className="flex items-center gap-2 rounded-2xl border-2 border-[#2EC4B6] bg-[#D4F6F2] px-4 py-3 text-sm font-black text-[#147A70]">
                      <Check className="h-5 w-5 text-[#2EC4B6]" />
                      <span>{createdBanner}</span>
                    </div>
                  )}

                  <div className="rounded-2xl border-2 border-[#F0E3D0] bg-white p-5">
                    <label className="block text-xs font-black text-[#5C4749]">词库名称</label>
                    <input
                      type="text"
                      value={deckTitle}
                      onChange={(e) => setDeckTitle(e.target.value)}
                      placeholder="例如：第四周阅读生词"
                      className="mt-1.5 min-h-[50px] w-full rounded-xl border-2 border-[#F0E3D0] px-4 text-base font-bold text-[#3D2C2E] focus:border-[#4EA8DE] focus:outline-none"
                    />

                    <label className="mt-4 block text-xs font-black text-[#5C4749]">
                      粘贴词语或句子
                    </label>
                    <p className="mt-0.5 text-xs font-bold text-[#7D6B6E]">
                      用空格或逗号分隔两字词语（如：森林 海洋 晴朗），这样每个字都会保留语境和多音字读音！
                    </p>
                    <textarea
                      rows={4}
                      value={rawChineseInput}
                      onChange={(e) => setRawChineseInput(e.target.value)}
                      placeholder="森林 海洋 晴朗 蜻蜓 梦想 科学"
                      className="mt-2 w-full rounded-xl border-2 border-[#F0E3D0] p-3.5 text-base font-bold text-[#3D2C2E] focus:border-[#4EA8DE] focus:outline-none"
                    />

                    <button
                      type="submit"
                      disabled={previewEntries.length === 0}
                      className="duo-btn mt-4 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-b-4 border-[#1E9B8F] bg-[#2EC4B6] px-6 text-base font-black text-white hover:bg-[#25b3a6] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles className="h-5 w-5" />
                      <span>一键生成并启用（{previewEntries.length} 字）</span>
                    </button>
                  </div>

                  {/* Live pinyin-pro Preview */}
                  <div className="rounded-2xl border-2 border-[#F0E3D0] bg-white p-5">
                    <h3 className="mb-3 text-xs font-black text-[#5C4749]">
                      拼音与繁体解析预览（共 {previewEntries.length} 个不重复汉字）
                    </h3>
                    {previewEntries.length === 0 ? (
                      <p className="text-sm font-bold text-[#A39294]">
                        在上方粘贴任意中文词语，即可实时预览拼音与繁体字形。
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {previewEntries.map(({ entry, pinyin }) => {
                          const trad = getTraditionalCharInContext(entry.word, entry.char);
                          return (
                            <div
                              key={entry.char}
                              className="flex items-center gap-3 rounded-xl border-2 border-[#F0E3D0] bg-[#FFF8EB] p-3"
                            >
                              <div className="flex flex-col items-center">
                                <span className="hanzi-serif text-3xl leading-none text-[#3D2C2E]">
                                  {entry.char}
                                </span>
                                {trad.differs && (
                                  <span className="hanzi-serif mt-0.5 text-[11px] font-bold text-[#DC6B23]">
                                    繁 {trad.char}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-col text-xs">
                                <span className="font-black text-[#3D2C2E]">{entry.word}</span>
                                <span className="font-mono font-black text-[#DC6B23]">
                                  {pinyin.marked} ({pinyin.keyboardCanonical})
                                </span>
                                <span className="text-[11px] font-bold text-[#7D6B6E]">
                                  {pinyin.syllableKind === 'whole'
                                    ? pinyin.wholeSyllable === 'er'
                                      ? '特殊音节 er'
                                      : `整体认读 ${pinyin.wholeSyllable}`
                                    : pinyin.syllableKind === 'yw_rewrite'
                                    ? `无声母改写 ${pinyin.ywStarter} + ${pinyin.ywTail}`
                                    : pinyin.syllableKind === 'pure_vowel'
                                    ? `无声母 ${pinyin.surfaceFinal}`
                                    : `${pinyin.initial} + ${pinyin.surfaceFinal}`}{' '}
                                  · {entry.layout}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
