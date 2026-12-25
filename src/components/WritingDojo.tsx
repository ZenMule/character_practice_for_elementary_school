import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import {
  Play,
  Volume2,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Brush,
  Award,
  SlidersHorizontal,
  Search,
} from 'lucide-react';
import { Deck, DeckEntry, MasteryMap } from '../types';
import { loadHanziCharData } from '../utils/hanziLoader';
import { analyzeEntryPinyin } from '../utils/pinyin';
import { speakChinese } from '../utils/speech';
import { ConfettiSpark } from './ConfettiSpark';
import { TraditionalFormBadge } from './TraditionalFormBadge';

interface WritingDojoProps {
  deck: Deck;
  mastery: MasteryMap;
  onRecordDojoChar: (char: string, totalMistakes: number) => void;
  onCompleteSession: () => string[]; // returns newly unlocked badge IDs
}

type DojoRep = 1 | 2 | 3;

const REP_INFO: Record<
  DojoRep,
  { title: string; zhTitle: string; subtitle: string; badgeColor: string }
> = {
  1: {
    title: '第一遍：描红引路',
    zhTitle: '第一遍 · 描红引路',
    subtitle: '完整轮廓可见 · 写错时立刻提示正确笔画',
    badgeColor: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  2: {
    title: '第二遍：首笔隐廓',
    zhTitle: '第二遍 · 首笔隐廓',
    subtitle: '写完第一笔后，轮廓会自动消失！',
    badgeColor: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  3: {
    title: '第三遍：默写挑战',
    zhTitle: '第三遍 · 默写挑战',
    subtitle: '无轮廓提示 · 凭记忆按笔顺写出完整汉字',
    badgeColor: 'bg-indigo-100 text-indigo-900 border-indigo-300',
  },
};

function pickDojoSessionChars(
  poolEntries: DeckEntry[],
  mastery: MasteryMap,
  includeTier3: boolean,
  count: number,
  sessionSeed: number,
  pinnedChars: string[]
): DeckEntry[] {
  if (pinnedChars.length > 0) {
    const byChar = new Map(poolEntries.map((e) => [e.char, e]));
    const pinnedEntries = pinnedChars
      .map((ch) => byChar.get(ch))
      .filter((e): e is DeckEntry => Boolean(e));
    if (pinnedEntries.length > 0) {
      return pinnedEntries;
    }
  }

  const tierFiltered = includeTier3
    ? poolEntries
    : poolEntries.filter((e) => e.writingTier <= 2);

  const pool = tierFiltered.length > 0 ? tierFiltered : poolEntries;

  // Sort primarily by lowest writing mastery so weak characters get prioritized,
  // with randomized tie-breaking on every session/app launch.
  const decorated = pool.map((entry) => ({
    entry,
    score: mastery[entry.char]?.writingScore ?? 0,
    rand: Math.random() + sessionSeed * 0,
  }));

  decorated.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    return a.rand - b.rand;
  });

  return decorated.slice(0, Math.min(count, decorated.length)).map((d) => d.entry);
}

export const WritingDojo: React.FC<WritingDojoProps> = ({
  deck,
  mastery,
  onRecordDojoChar,
  onCompleteSession,
}) => {
  const [pinnedChars, setPinnedChars] = useState<string[]>([]);
  const [showCharPicker, setShowCharPicker] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');

  const [includeTier3, setIncludeTier3] = useState(false);
  const [sessionSize, setSessionSize] = useState<3 | 4 | 5>(4);
  const [sessionSeed, setSessionSeed] = useState(0);

  // Freeze the selected session characters while a session is in progress
  // so mid-session mastery updates don't reshuffle the active queue!
  const [sessionEntries, setSessionEntries] = useState<DeckEntry[]>(() =>
    pickDojoSessionChars(deck.entries, mastery, false, 4, 0, [])
  );

  const [charIdx, setCharIdx] = useState(0);
  const [rep, setRep] = useState<DojoRep>(1);
  const [repMistakes, setRepMistakes] = useState(0);
  const [strokesDone, setStrokesDone] = useState(0);
  const [totalStrokes, setTotalStrokes] = useState<number | null>(null);
  const [statusNote, setStatusNote] = useState<string>('按正确笔顺书写每一笔！');
  const [isAnimating, setIsAnimating] = useState(false);
  const [repCompletedHold, setRepCompletedHold] = useState(false);
  const [sessionComplete, setSessionComplete] = useState(false);
  const [sparkTrigger, setSparkTrigger] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);

  const writerContainerRef = useRef<HTMLDivElement | null>(null);
  const writerInstanceRef = useRef<HanziWriter | null>(null);
  const activeRunIdRef = useRef(0);
  const charMistakesRef = useRef(0);

  const startFreshSession = useCallback(
    (
      nextIncludeTier3: boolean,
      nextSize: 3 | 4 | 5,
      nextSeed: number,
      overridePinned?: string[]
    ) => {
      const activePinned = overridePinned ?? pinnedChars;
      const picked = pickDojoSessionChars(
        deck.entries,
        mastery,
        nextIncludeTier3,
        nextSize,
        nextSeed,
        activePinned
      );
      setSessionEntries(picked);
      setCharIdx(0);
      setRep(1);
      setRepMistakes(0);
      charMistakesRef.current = 0;
      setStrokesDone(0);
      setSessionComplete(false);
      setRepCompletedHold(false);
    },
    [deck.entries, mastery, pinnedChars]
  );

  const handleTogglePinnedChar = (char: string) => {
    setPinnedChars((prev) =>
      prev.includes(char) ? prev.filter((c) => c !== char) : [...prev, char]
    );
  };

  // Reset session when active deck or grade selection changes
  useEffect(() => {
    setPinnedChars([]);
    setPickerQuery('');
    startFreshSession(includeTier3, sessionSize, 0, []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id]);

  const filteredPickerPool = useMemo(() => {
    const q = pickerQuery.trim();
    if (!q) return deck.entries.slice(0, 120);
    return deck.entries
      .filter((e) => e.char.includes(q) || e.word.includes(q))
      .slice(0, 120);
  }, [deck.entries, pickerQuery]);

  const currentEntry = sessionEntries[charIdx] ?? deck.entries[0];
  const analyzed = useMemo(
    () => analyzeEntryPinyin(currentEntry.word, currentEntry.char),
    [currentEntry.word, currentEntry.char]
  );

  const launchQuizForRep = useCallback(
    (writer: HanziWriter, targetRep: DojoRep, runId: number) => {
      if (activeRunIdRef.current !== runId) return;

      setRepMistakes(0);
      setStrokesDone(0);
      setRepCompletedHold(false);
      setIsAnimating(false);

      writer.hideCharacter();
      if (targetRep === 1 || targetRep === 2) {
        writer.showOutline();
      } else {
        writer.hideOutline();
      }

      setStatusNote(
        targetRep === 1
          ? '跟着轮廓描红 · 写错时会立刻闪烁提示'
          : targetRep === 2
          ? '写完第一笔后，轮廓会自动消失！'
          : '默写挑战！凭记忆写出整个汉字'
      );

      writer.quiz({
        leniency: 1.28,
        showHintAfterMisses: targetRep === 1 ? 1 : targetRep === 2 ? 2 : 3,
        highlightOnComplete: true,
        onCorrectStroke: (data) => {
          if (activeRunIdRef.current !== runId) return;
          setStrokesDone(data.strokeNum + 1);
          if (targetRep === 2 && data.strokeNum === 0) {
            writer.hideOutline({ duration: 240 });
            setStatusNote('轮廓已隐藏！继续凭记忆写出剩下的笔画。');
          }
        },
        onMistake: (data) => {
          if (activeRunIdRef.current !== runId) return;
          setRepMistakes(data.totalMistakes);
          setStatusNote(
            targetRep === 1
              ? `检查第 ${data.strokeNum + 1} 笔的方向和位置！`
              : `第 ${data.strokeNum + 1} 笔不太对，加油再试一次！`
          );
        },
        onComplete: (summary) => {
          if (activeRunIdRef.current !== runId) return;
          setRepCompletedHold(true);
          setSparkTrigger((k) => k + 1);

          if (targetRep < 3) {
            const nextRep = (targetRep + 1) as DojoRep;
            charMistakesRef.current += summary.totalMistakes;
            setStatusNote(`第 ${targetRep} 遍完成！即将进入第 ${nextRep} 遍…`);
            window.setTimeout(() => {
              if (activeRunIdRef.current !== runId) return;
              setRep(nextRep);
            }, 900);
          } else {
            // Finished all 3 progressive reps for this character!
            const combinedMistakes = charMistakesRef.current + summary.totalMistakes;
            charMistakesRef.current = combinedMistakes;
            onRecordDojoChar(currentEntry.char, combinedMistakes);
            speakChinese(currentEntry.word);
            setStatusNote(`太棒了！完成「${currentEntry.char}」的三阶习字！`);
          }
        },
      });
    },
    [currentEntry.char, currentEntry.word, onRecordDojoChar]
  );

  // Mount / re-mount HanziWriter cleanly whenever current character or rep changes
  useEffect(() => {
    if (sessionComplete || !writerContainerRef.current) return;

    const runId = ++activeRunIdRef.current;
    const container = writerContainerRef.current;
    container.innerHTML = '';
    setLoadError(null);
    setTotalStrokes(null);

    const writer = HanziWriter.create(container, currentEntry.char, {
      width: 276,
      height: 276,
      padding: 16,
      showCharacter: false,
      showOutline: rep !== 3,
      strokeColor: '#0f172a',
      radicalColor: '#d97706',
      outlineColor: '#d6d3d1',
      drawingColor: '#4f46e5',
      highlightColor: '#f59e0b',
      highlightCompleteColor: '#10b981',
      drawingWidth: 22,
      strokeAnimationSpeed: 1.15,
      delayBetweenStrokes: 220,
      charDataLoader: (char, onLoad, onError) => {
        loadHanziCharData(char)
          .then((data) => {
            if (activeRunIdRef.current === runId) {
              setTotalStrokes(data.strokes.length);
            }
            onLoad(data);
          })
          .catch((err) => {
            if (activeRunIdRef.current === runId) {
              setLoadError('当前离线环境暂无该字的笔顺数据。');
            }
            onError(err);
          });
      },
    });

    writerInstanceRef.current = writer;
    launchQuizForRep(writer, rep, runId);

    return () => {
      activeRunIdRef.current++;
      try {
        writer.cancelQuiz();
      } catch {
        // Ignore teardown
      }
      container.innerHTML = '';
    };
  }, [currentEntry.char, rep, sessionComplete, launchQuizForRep]);

  const handlePlayStrokeOrder = () => {
    const writer = writerInstanceRef.current;
    if (!writer || isAnimating) return;

    const runId = activeRunIdRef.current;
    setIsAnimating(true);
    setStatusNote('正在演示标准笔顺…');
    writer.cancelQuiz();
    writer.showOutline();
    writer.animateCharacter({
      onComplete: () => {
        if (activeRunIdRef.current !== runId) return;
        window.setTimeout(() => {
          if (activeRunIdRef.current !== runId) return;
          launchQuizForRep(writer, rep, runId);
        }, 550);
      },
    });
  };

  const handleRestartRep = () => {
    const writer = writerInstanceRef.current;
    if (!writer) return;
    launchQuizForRep(writer, rep, activeRunIdRef.current);
  };

  const handleAdvanceCharacter = () => {
    if (charIdx + 1 < sessionEntries.length) {
      setCharIdx((i) => i + 1);
      setRep(1);
      charMistakesRef.current = 0;
      setRepCompletedHold(false);
    } else {
      setSessionComplete(true);
      setSparkTrigger((k) => k + 1);
      onCompleteSession();
    }
  };

  const wordChars = Array.from(analyzed.word);
  const repMeta = REP_INFO[rep];

  if (sessionComplete) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-sm">
        <ConfettiSpark triggerKey={sparkTrigger} />
        <div className="mb-3 flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-100 text-4xl">
          🖌️
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900">
          本轮习字圆满完成！
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          你已通过描红、隐廓、默写三阶练习，掌握了以下 {sessionEntries.length} 个字：
        </p>

        <div className="my-6 flex flex-wrap justify-center gap-3">
          {sessionEntries.map((item) => (
            <div
              key={item.char}
              className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-3"
            >
              <span className="hanzi-serif text-5xl text-slate-900">{item.char}</span>
              <TraditionalFormBadge word={item.word} char={item.char} className="mt-1.5" />
              <span className="mt-1 text-xs font-bold text-emerald-800">{item.word}</span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            const nextSeed = sessionSeed + 1;
            setSessionSeed(nextSeed);
            startFreshSession(includeTier3, sessionSize, nextSeed);
          }}
          className="inline-flex min-h-[54px] items-center gap-2 rounded-2xl bg-slate-900 px-7 py-3.5 text-base font-extrabold text-amber-300 shadow-sm transition active:scale-95 hover:bg-slate-800 cursor-pointer"
        >
          <Sparkles className="h-5 w-5" />
          <span>再练一组</span>
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <ConfettiSpark triggerKey={sparkTrigger} />

      {/* Active Scope Summary + Custom Character Picker */}
      <div className="forge-card flex flex-col gap-3 rounded-3xl border-2 border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-slate-600">
            <span className="rounded-xl bg-emerald-50 px-3 py-1.5 text-emerald-900 border border-emerald-200">
              {deck.icon} {deck.name}（共 {deck.entries.length} 字）
            </span>
            <span className="text-slate-400">可在顶部随时切换 小一上 ~ 小六下 年级</span>
          </div>

          <button
            type="button"
            onClick={() => setShowCharPicker((v) => !v)}
            className={`forge-btn inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border-2 border-b-4 px-3.5 py-1.5 text-xs font-extrabold cursor-pointer ${
              showCharPicker || pinnedChars.length > 0
                ? 'border-indigo-700 bg-indigo-600 text-white'
                : 'border-slate-200 border-b-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>
              {pinnedChars.length > 0
                ? `自选汉字（已选 ${pinnedChars.length} 字）`
                : '自选专项汉字'}
            </span>
          </button>
        </div>

        {/* Expandable Character Picker Grid with Search */}
        {showCharPicker && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder="搜索汉字或词语…"
                  className="min-h-[38px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs font-bold text-slate-800 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                {pinnedChars.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPinnedChars([]);
                      startFreshSession(includeTier3, sessionSize, sessionSeed + 1, []);
                    }}
                    className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    清空自选
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    startFreshSession(includeTier3, sessionSize, sessionSeed + 1, pinnedChars);
                    setShowCharPicker(false);
                  }}
                  className="forge-btn min-h-[38px] rounded-xl border-b-2 border-amber-600 bg-amber-400 px-4 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                >
                  {pinnedChars.length > 0
                    ? `开始练习这 ${pinnedChars.length} 字`
                    : '应用并随机抽取'}
                </button>
              </div>
            </div>

            <div className="grid max-h-56 grid-cols-6 gap-2 overflow-y-auto pr-1 sm:grid-cols-8 md:grid-cols-10">
              {filteredPickerPool.map((item) => {
                const picked = pinnedChars.includes(item.char);
                const score = mastery[item.char]?.writingScore ?? 0;
                return (
                  <button
                    key={item.char}
                    type="button"
                    onClick={() => handleTogglePinnedChar(item.char)}
                    title={`${item.word} · 书写掌握度 ${score}%`}
                    className={`flex min-h-[54px] flex-col items-center justify-center rounded-xl border-2 transition cursor-pointer ${
                      picked
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50'
                    }`}
                  >
                    <span className="hanzi-serif text-2xl leading-none">{item.char}</span>
                    <span
                      className={`mt-1 text-[10px] font-bold ${
                        picked ? 'text-indigo-100' : 'text-slate-400'
                      }`}
                    >
                      {score > 0 ? `${score}%` : item.word}
                    </span>
                  </button>
                );
              })}
            </div>
            {deck.entries.length > 120 && !pickerQuery.trim() && (
              <p className="mt-2 text-center text-[11px] font-semibold text-slate-400">
                当前显示前 120 字（共 {deck.entries.length} 字），输入汉字或词语可快速定位
              </p>
            )}
          </div>
        )}
      </div>

      {/* Top Dojo Controls: Session Character Strip + Tier/Count Options */}
      <div className="forge-card flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          {sessionEntries.map((item, idx) => {
            const isCurrent = idx === charIdx;
            const isDone = idx < charIdx;
            return (
              <div
                key={`${item.char}-${idx}`}
                className={`flex min-h-[48px] items-center gap-2 rounded-2xl border px-3.5 py-1.5 text-sm font-bold transition ${
                  isCurrent
                    ? 'border-amber-400 bg-amber-50 text-slate-900 shadow-2xs'
                    : isDone
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-stone-200 bg-stone-50 text-slate-400'
                }`}
              >
                <span className="hanzi-serif text-xl">
                  {isCurrent && rep === 3 && !repCompletedHold ? '？' : item.char}
                </span>
                <span className="text-xs">
                  {isDone ? '✓' : isCurrent ? `第${rep}/3遍` : `难度${item.writingTier}`}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl bg-stone-100 p-1 text-xs font-bold">
            {([3, 4, 5] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  setSessionSize(sz);
                  startFreshSession(includeTier3, sz, sessionSeed);
                }}
                className={`min-h-[40px] min-w-[44px] rounded-lg px-2.5 transition cursor-pointer ${
                  sessionSize === sz
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sz}字
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !includeTier3;
              setIncludeTier3(next);
              startFreshSession(next, sessionSize, sessionSeed);
            }}
            className={`min-h-[48px] rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
              includeTier3
                ? 'border-indigo-300 bg-indigo-50 text-indigo-900'
                : 'border-stone-200 bg-stone-50 text-slate-700 hover:bg-stone-100'
            }`}
          >
            {includeTier3 ? '全部难度 (1–3)' : '进阶优先 (≤2)'}
          </button>
        </div>
      </div>

      {/* Main Dojo Arena */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Context & Rep Progress Card */}
        <div className="forge-card flex flex-col justify-between rounded-3xl border-2 border-slate-200 bg-white p-5 lg:col-span-5">
          <div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold ${repMeta.badgeColor}`}
            >
              <Brush className="h-3.5 w-3.5" />
              {repMeta.zhTitle}
            </span>
            <h2 className="mt-2 text-lg font-extrabold text-slate-900">{repMeta.title}</h2>
            <p className="text-xs text-slate-500">{repMeta.subtitle}</p>
          </div>

          {/* Context Word Card (hides target glyph during Rep 3 Blind Recall until completed!) */}
          <div className="my-5 flex items-center justify-center gap-4">
            {wordChars.map((ch, idx) => {
              const isTarget = idx === analyzed.charIndex;
              const hideGlyphForBlindQuiz = isTarget && rep === 3 && !repCompletedHold;
              return (
                <div
                  key={`${ch}-${idx}`}
                  className={`flex flex-col items-center rounded-2xl px-5 py-3.5 ${
                    isTarget
                      ? 'border-2 border-amber-400 bg-amber-50/70'
                      : 'border border-stone-200 bg-stone-50'
                  }`}
                >
                  <span
                    className={`mb-1 h-6 text-base font-bold ${
                      isTarget ? 'text-amber-800' : 'text-slate-500'
                    }`}
                  >
                    {analyzed.wordPinyins[idx]}
                  </span>
                  {hideGlyphForBlindQuiz ? (
                    <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-white text-3xl font-extrabold text-indigo-600 shadow-inner">
                      默
                    </div>
                  ) : (
                    <>
                      <span className="hanzi-serif text-6xl font-medium leading-none text-slate-900">
                        {ch}
                      </span>
                      {isTarget && (
                        <TraditionalFormBadge
                          word={analyzed.word}
                          char={ch}
                          charIndex={idx}
                          className="mt-2"
                        />
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* 3-Step Rep Stepper */}
          <div className="mb-4 grid grid-cols-3 gap-2">
            {([1, 2, 3] as DojoRep[]).map((stepNum) => {
              const done = rep > stepNum || (rep === 3 && stepNum === 3 && repCompletedHold);
              const active = rep === stepNum && !done;
              return (
                <div
                  key={stepNum}
                  className={`flex flex-col items-center rounded-xl border px-2 py-2 text-center text-xs font-bold ${
                    done
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : active
                      ? 'border-amber-400 bg-amber-50 text-amber-950'
                      : 'border-stone-200 bg-stone-50 text-slate-400'
                  }`}
                >
                  <span>第 {stepNum} 遍</span>
                  <span className="text-[11px] font-medium">
                    {done ? '✓ 完成' : stepNum === 1 ? '描红' : stepNum === 2 ? '隐廓' : '默写'}
                  </span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => speakChinese(currentEntry.word)}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-base font-semibold text-white shadow-sm transition active:scale-[0.98] hover:bg-slate-800 cursor-pointer"
          >
            <Volume2 className="h-5 w-5 text-amber-300" />
            <span>听发音 “{currentEntry.word}”（{analyzed.marked}）</span>
          </button>
        </div>

        {/* Right Writing Pad Card (Mi-Zi-Ge Calligraphy Grid + HanziWriter) */}
        <div className="forge-card flex flex-col items-center justify-between rounded-3xl border-2 border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs font-bold text-slate-600">
              <span className="rounded-xl bg-stone-100 px-3 py-1.5">
                笔画：{strokesDone} / {totalStrokes ?? '·'}
              </span>
              <span className="rounded-xl bg-stone-100 px-3 py-1.5">
                失误：{repMistakes}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePlayStrokeOrder}
                disabled={isAnimating}
                className="forge-btn inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-b-4 border-amber-400 bg-amber-100 px-4 py-2 text-xs font-black text-amber-950 hover:bg-amber-200 disabled:opacity-50 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-amber-600 text-amber-600" />
                <span>笔顺演示</span>
              </button>

              <button
                type="button"
                onClick={handleRestartRep}
                aria-label="重写本遍"
                className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-slate-600 transition hover:bg-stone-100 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Mi-Zi-Ge Rice-Paper Grid + HanziWriter Target */}
          <div className="relative my-4 flex h-[284px] w-[284px] items-center justify-center rounded-3xl border-2 border-stone-300 bg-[#fdfbf7] shadow-inner">
            {/* Traditional Calligraphy Guide Lines */}
            <svg
              viewBox="0 0 280 280"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <line
                x1="140"
                y1="0"
                x2="140"
                y2="280"
                stroke="#e7e5e4"
                strokeWidth="1.5"
                strokeDasharray="5 5"
              />
              <line
                x1="0"
                y1="140"
                x2="280"
                y2="140"
                stroke="#e7e5e4"
                strokeWidth="1.5"
                strokeDasharray="5 5"
              />
              <line
                x1="0"
                y1="0"
                x2="280"
                y2="280"
                stroke="#f5f5f4"
                strokeWidth="1.2"
                strokeDasharray="4 6"
              />
              <line
                x1="280"
                y1="0"
                x2="0"
                y2="280"
                stroke="#f5f5f4"
                strokeWidth="1.2"
                strokeDasharray="4 6"
              />
            </svg>

            <div
              ref={writerContainerRef}
              className="relative z-10 h-[276px] w-[276px] touch-none select-none cursor-crosshair"
            />
          </div>

          {/* Status & Next Character Button */}
          <div className="flex w-full flex-col items-center gap-2.5">
            {loadError ? (
              <p className="text-xs font-bold text-rose-600">{loadError}</p>
            ) : (
              <p className="text-center text-sm font-semibold text-slate-600">{statusNote}</p>
            )}

            {rep === 3 && repCompletedHold && (
              <button
                type="button"
                onClick={handleAdvanceCharacter}
                className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-base font-extrabold text-white shadow-sm transition active:scale-95 hover:bg-emerald-700 cursor-pointer"
              >
                {charIdx + 1 < sessionEntries.length ? (
                  <>
                    <CheckCircle2 className="h-5 w-5" />
                    <span>下一字（{charIdx + 2}/{sessionEntries.length}）</span>
                    <ArrowRight className="h-5 w-5" />
                  </>
                ) : (
                  <>
                    <Award className="h-5 w-5" />
                    <span>完成本轮习字</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
