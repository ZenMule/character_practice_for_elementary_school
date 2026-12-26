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
} from 'lucide-react';
import { Deck, DeckEntry, UserProgress } from '../types';
import { lookupCharStructure } from '../data/decks';
import { analyzeEntryPinyin, parseParentTextToPairs } from '../utils/pinyin';
import { getTraditionalCharInContext } from '../utils/traditional';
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
    const a = 6 + Math.floor(Math.random() * 8); // 6..13
    const b = 4 + Math.floor(Math.random() * 6); // 4..9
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
  onCreateCustomDeck,
  onDeleteCustomDeck,
  onSelectDeck,
  onResetProgress,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [challenge, setChallenge] = useState<MathChallenge>(() => generateMathChallenge());
  const [mathInput, setMathInput] = useState('');
  const [mathError, setMathError] = useState(false);

  const [tab, setTab] = useState<'stats' | 'generator'>('stats');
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

  // Re-lock whenever the drawer closes so the child stays protected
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
      <div className="flex h-full w-full max-w-2xl flex-col bg-stone-50 shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-stone-200 bg-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-amber-300">
              {unlocked ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                家长控制台
              </h2>
              <p className="text-xs text-slate-500">
                {unlocked
                  ? '查看拼音与书写掌握度，管理发音与自选词库'
                  : '请先完成简单的口算验证以进入家长设置'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭家长控制台"
            className="flex h-12 w-12 items-center justify-center rounded-2xl border border-stone-200 bg-stone-50 text-slate-700 transition hover:bg-stone-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Locked View: Simple Math Gate */}
        {!unlocked ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6">
            <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-sm">
              <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-900">
                家长验证
              </span>
              <p className="mt-3 text-sm text-slate-600">请答对下面这道题以解锁词库与统计功能：</p>
              <div className="my-5 rounded-2xl bg-stone-100 py-4 font-mono text-3xl font-extrabold text-slate-900">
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
                  className="min-h-[54px] w-full rounded-2xl border-2 border-stone-300 px-4 text-center font-mono text-2xl font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                {mathError && (
                  <p className="text-xs font-bold text-rose-600">
                    答案不对，再算一次试试！
                  </p>
                )}
                <button
                  type="submit"
                  className="min-h-[52px] w-full rounded-2xl bg-slate-900 font-extrabold text-amber-300 transition active:scale-98 hover:bg-slate-800 cursor-pointer"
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
            <div className="flex items-center gap-2 border-b border-stone-200 bg-white px-6 py-3">
              <button
                type="button"
                onClick={() => setTab('stats')}
                className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${
                  tab === 'stats'
                    ? 'bg-slate-900 text-white'
                    : 'bg-stone-100 text-slate-700 hover:bg-stone-200'
                }`}
              >
                <BarChart3 className="h-4 w-4" />
                <span>掌握度统计</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('generator')}
                className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${
                  tab === 'generator'
                    ? 'bg-slate-900 text-white'
                    : 'bg-stone-100 text-slate-700 hover:bg-stone-200'
                }`}
              >
                <PlusCircle className="h-4 w-4" />
                <span>导入生词</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {tab === 'stats' ? (
                <div className="flex flex-col gap-5">
                  {/* Summary Metrics */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-2xl border border-stone-200 bg-white p-4">
                      <span className="text-xs font-semibold text-slate-500">最高连击</span>
                      <p className="mt-1 text-2xl font-extrabold text-slate-900">
                        {progress.bestTypingStreak}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-stone-200 bg-white p-4">
                      <span className="text-xs font-semibold text-slate-500">完成习字轮次</span>
                      <p className="mt-1 text-2xl font-extrabold text-slate-900">
                        {progress.dojoSessionsCompleted}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-stone-200 bg-white p-4">
                      <span className="text-xs font-semibold text-slate-500">已获勋章</span>
                      <p className="mt-1 text-2xl font-extrabold text-slate-900">
                        {progress.unlockedBadges.length} / 6
                      </p>
                    </div>
                  </div>

                  {/* Deck Selector & Sort Filter */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {allDecks.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setFilterDeckId(d.id)}
                          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                            filterDeckId === d.id
                              ? 'border-amber-400 bg-amber-50 text-slate-900'
                              : 'border-stone-200 bg-stone-50 text-slate-600 hover:bg-stone-100'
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
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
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
                        className="min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-slate-700"
                      >
                        <option value="order">词库默认顺序</option>
                        <option value="pinyinAsc">拼音掌握度从低到高</option>
                        <option value="writingAsc">书写掌握度从低到高</option>
                      </select>
                    </div>
                  </div>

                  {/* Per-Character Pinyin vs Writing Table */}
                  <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
                    <div className="grid grid-cols-12 border-b border-stone-200 bg-stone-100 px-4 py-2.5 text-xs font-extrabold tracking-wider text-slate-600">
                      <div className="col-span-4">汉字（简 / 繁）与例词</div>
                      <div className="col-span-4">拼音掌握度</div>
                      <div className="col-span-4">书写掌握度</div>
                    </div>

                    <div className="divide-y divide-stone-100">
                      {sortedStatsRows.map((row) => {
                        const trad = getTraditionalCharInContext(row.entry.word, row.entry.char);
                        return (
                          <div
                            key={row.entry.char}
                            className="grid grid-cols-12 items-center gap-2 px-4 py-3 text-sm"
                          >
                            <div className="col-span-4 flex items-center gap-3">
                              <div className="flex flex-col items-center">
                                <span className="hanzi-serif text-3xl leading-none text-slate-900">
                                  {row.entry.char}
                                </span>
                                {trad.differs && (
                                  <span className="hanzi-serif mt-0.5 text-xs font-semibold text-amber-700">
                                    繁 {trad.char}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-col">
                                <span className="font-bold text-slate-800">{row.entry.word}</span>
                                <span className="font-mono text-xs text-slate-500">
                                  {row.markedPinyin} · 难度{row.entry.writingTier}
                                </span>
                              </div>
                            </div>

                            <div className="col-span-4 pr-2">
                              <div className="mb-1 flex justify-between text-xs font-bold">
                                <span className="text-emerald-700">{row.pinyinScore}%</span>
                                <span className="text-slate-400">
                                  {row.pinyinCorrect}/{row.pinyinAttempts}
                                </span>
                              </div>
                              <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
                                <div
                                  className="h-full rounded-full bg-emerald-500 transition-all"
                                  style={{ width: `${row.pinyinScore}%` }}
                                />
                              </div>
                            </div>

                            <div className="col-span-4 pr-2">
                              <div className="mb-1 flex justify-between text-xs font-bold">
                                <span className="text-indigo-700">{row.writingScore}%</span>
                                <span className="text-slate-400">
                                  {row.writingCorrect}/{row.writingAttempts}
                                </span>
                              </div>
                              <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
                                <div
                                  className="h-full rounded-full bg-indigo-500 transition-all"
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
                  <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
                          <Volume2 className="h-4 w-4 text-amber-600" />
                          <span>发音设置</span>
                        </h4>
                        <p className="text-xs text-slate-500">
                          内置词库默认播放高质量神经语音 MP3（晓晓）。自选新词自动使用下方浏览器语音。
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !useNeural;
                          setUseNeural(next);
                          setNeuralAudioEnabled(next);
                        }}
                        className={`min-h-[40px] rounded-xl border px-3.5 text-xs font-extrabold transition cursor-pointer ${
                          useNeural
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                            : 'border-stone-200 bg-stone-50 text-slate-600'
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
                        className="min-h-[44px] flex-1 min-w-[200px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-slate-700"
                      >
                        <option value="">自动选择质量最高的中文语音</option>
                        {zhVoices.map((v) => (
                          <option key={v.voiceURI} value={v.voiceURI}>
                            {v.name} ({v.lang})
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => speakChinese('清楚')}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-amber-300 hover:bg-slate-800 cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>试听内置</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          speakWithWebSpeech('你好，汉字工坊', 0.9, selectedVoiceURI || undefined)
                        }
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-xs font-bold text-slate-700 hover:bg-stone-100 cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>试听备选</span>
                      </button>
                    </div>
                  </div>

                  {/* Safe Reset Progress Section */}
                  <div className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white p-4">
                    <div>
                      <h4 className="text-sm font-bold text-slate-800">重置所有掌握度记录</h4>
                      <p className="text-xs text-slate-500">
                        清空本地保存的拼音与书写掌握度及勋章记录。
                      </p>
                    </div>
                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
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
                          className="min-h-[48px] rounded-xl bg-rose-600 px-4 text-xs font-extrabold text-white hover:bg-rose-700 cursor-pointer"
                        >
                          确认重置
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="min-h-[48px] rounded-xl border border-stone-200 px-3 text-xs font-bold text-slate-600 cursor-pointer"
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
                    <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">
                      <Check className="h-5 w-5 text-emerald-600" />
                      <span>{createdBanner}</span>
                    </div>
                  )}

                  <div className="rounded-2xl border border-stone-200 bg-white p-5">
                    <label className="block text-xs font-extrabold tracking-wider text-slate-600">
                      词库名称
                    </label>
                    <input
                      type="text"
                      value={deckTitle}
                      onChange={(e) => setDeckTitle(e.target.value)}
                      placeholder="例如：第四周阅读生词"
                      className="mt-1.5 min-h-[50px] w-full rounded-xl border border-stone-300 px-4 text-base font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                    />

                    <label className="mt-4 block text-xs font-extrabold tracking-wider text-slate-600">
                      粘贴词语或句子
                    </label>
                    <p className="mt-0.5 text-xs text-slate-500">
                      用空格或逗号分隔两字词语（如：森林 海洋 晴朗），这样每个字都会保留语境和多音字读音！
                    </p>
                    <textarea
                      rows={4}
                      value={rawChineseInput}
                      onChange={(e) => setRawChineseInput(e.target.value)}
                      placeholder="森林 海洋 晴朗 蜻蜓 梦想 科学"
                      className="mt-2 w-full rounded-xl border border-stone-300 p-3.5 text-base font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                    />

                    <button
                      type="submit"
                      disabled={previewEntries.length === 0}
                      className="mt-4 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 text-base font-extrabold text-slate-950 shadow-sm transition active:scale-98 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles className="h-5 w-5" />
                      <span>
                        一键生成并启用（{previewEntries.length} 字）
                      </span>
                    </button>
                  </div>

                  {/* Live pinyin-pro Preview */}
                  <div className="rounded-2xl border border-stone-200 bg-white p-5">
                    <h3 className="mb-3 text-xs font-extrabold tracking-wider text-slate-600">
                      拼音与繁体解析预览（共 {previewEntries.length} 个不重复汉字）
                    </h3>
                    {previewEntries.length === 0 ? (
                      <p className="text-sm text-slate-400">
                        在上方粘贴任意中文词语，即可实时预览拼音与繁体字形。
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {previewEntries.map(({ entry, pinyin }) => {
                          const trad = getTraditionalCharInContext(entry.word, entry.char);
                          return (
                            <div
                              key={entry.char}
                              className="flex items-center gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3"
                            >
                              <div className="flex flex-col items-center">
                                <span className="hanzi-serif text-3xl leading-none text-slate-900">
                                  {entry.char}
                                </span>
                                {trad.differs && (
                                  <span className="hanzi-serif mt-0.5 text-[11px] font-semibold text-amber-700">
                                    繁 {trad.char}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-col text-xs">
                                <span className="font-bold text-slate-800">{entry.word}</span>
                                <span className="font-mono font-bold text-amber-700">
                                  {pinyin.marked} ({pinyin.keyboardCanonical})
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  {pinyin.isWholeSyllable
                                    ? pinyin.wholeSyllable === 'er'
                                      ? '特殊音节 er'
                                      : `整体认读 ${pinyin.wholeSyllable}`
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
