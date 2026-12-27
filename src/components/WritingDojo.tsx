import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import {
  Play,
  Volume2,
  RotateCcw,
  CheckCircle2,
  ArrowRight,
  Brush,
  Award,
  SlidersHorizontal,
  Search,
} from 'lucide-react';
import { Deck, DeckEntry, MasteryMap, MistakeCategory, QuestTab } from '../types';
import { loadHanziCharData } from '../utils/hanziLoader';
import { analyzeEntryPinyin } from '../utils/pinyin';
import { speakChinese } from '../utils/speech';
import {
  playCelebrationFanfare,
  playCorrectChime,
  playStrokeDing,
  playTileTap,
  playWrongBuzz,
} from '../utils/soundEffects';
import { ConfettiSpark } from './ConfettiSpark';
import { TraditionalFormBadge } from './TraditionalFormBadge';
import { DuoMascot, MascotMood } from './DuoMascot';
import { LessonCompleteCard } from './LessonCompleteCard';

interface WritingDojoProps {
  deck: Deck;
  mastery: MasteryMap;
  onRecordDojoChar: (char: string, totalMistakes: number) => void;
  onRecordMistake?: (event: {
    char: string;
    word: string;
    targetPinyin: string;
    mode: QuestTab;
    category: MistakeCategory;
    expected: string;
    actual: string;
  }) => void;
  onCompleteSession: () => string[];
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
    badgeColor: 'bg-[#D4F6F2] text-[#147A70] border-[#2EC4B6]',
  },
  2: {
    title: '第二遍：首笔隐廓',
    zhTitle: '第二遍 · 首笔隐廓',
    subtitle: '写完第一笔后，轮廓会自动消失！',
    badgeColor: 'bg-[#FFF6D6] text-[#7A5200] border-[#FFB703]',
  },
  3: {
    title: '第三遍：默写挑战',
    zhTitle: '第三遍 · 默写挑战',
    subtitle: '无轮廓提示 · 凭记忆按笔顺写出完整汉字',
    badgeColor: 'bg-[#E6F4FD] text-[#3282B8] border-[#4EA8DE]',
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
  onRecordMistake,
  onCompleteSession,
}) => {
  const [pinnedChars, setPinnedChars] = useState<string[]>([]);
  const [showCharPicker, setShowCharPicker] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');

  const [includeTier3, setIncludeTier3] = useState(false);
  const [sessionSize, setSessionSize] = useState<3 | 4 | 5>(4);
  const [sessionSeed, setSessionSeed] = useState(0);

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
  const [sparkLabel, setSparkLabel] = useState('+15 XP');
  const [sparkIntense, setSparkIntense] = useState(false);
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
    playTileTap();
    setPinnedChars((prev) =>
      prev.includes(char) ? prev.filter((c) => c !== char) : [...prev, char]
    );
  };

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
          playStrokeDing(data.strokeNum);
          setStrokesDone(data.strokeNum + 1);
          if (targetRep === 2 && data.strokeNum === 0) {
            writer.hideOutline({ duration: 240 });
            setStatusNote('轮廓已隐藏！继续凭记忆写出剩下的笔画。');
          }
        },
        onMistake: (data) => {
          if (activeRunIdRef.current !== runId) return;
          playWrongBuzz();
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

          if (targetRep < 3) {
            const nextRep = (targetRep + 1) as DojoRep;
            charMistakesRef.current += summary.totalMistakes;
            setSparkIntense(false);
            setSparkLabel(`第 ${targetRep} 遍完成！`);
            setSparkTrigger((k) => k + 1);
            playCorrectChime(targetRep);
            setStatusNote(`第 ${targetRep} 遍完成！即将进入第 ${nextRep} 遍…`);
            window.setTimeout(() => {
              if (activeRunIdRef.current !== runId) return;
              setRep(nextRep);
            }, 900);
          } else {
            const combinedMistakes = charMistakesRef.current + summary.totalMistakes;
            charMistakesRef.current = combinedMistakes;
            onRecordDojoChar(currentEntry.char, combinedMistakes);
            if (combinedMistakes >= 3) {
              onRecordMistake?.({
                char: currentEntry.char,
                word: currentEntry.word,
                targetPinyin: analyzed.marked,
                mode: 'dojo',
                category: 'stroke_order',
                expected: '按标准笔顺书写',
                actual: `三遍共失误 ${combinedMistakes} 笔`,
              });
            }
            setSparkIntense(true);
            setSparkLabel(`🎉 掌握「${currentEntry.char}」！+25 XP`);
            setSparkTrigger((k) => k + 1);
            playCelebrationFanfare();
            window.setTimeout(() => speakChinese(currentEntry.word), 340);
            setStatusNote(`太棒了！完成「${currentEntry.char}」的三阶习字！`);
          }
        },
      });
    },
    [currentEntry.char, currentEntry.word, analyzed.marked, onRecordDojoChar, onRecordMistake]
  );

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
      strokeColor: '#3D2C2E',
      radicalColor: '#FF8C42',
      outlineColor: '#d9d9d9',
      drawingColor: '#4EA8DE',
      highlightColor: '#FFB703',
      highlightCompleteColor: '#2EC4B6',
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

    playTileTap();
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
    playTileTap();
    const writer = writerInstanceRef.current;
    if (!writer) return;
    launchQuizForRep(writer, rep, activeRunIdRef.current);
  };

  const handleAdvanceCharacter = () => {
    playTileTap();
    if (charIdx + 1 < sessionEntries.length) {
      setCharIdx((i) => i + 1);
      setRep(1);
      charMistakesRef.current = 0;
      setRepCompletedHold(false);
    } else {
      setSessionComplete(true);
      setSparkIntense(true);
      setSparkLabel('🏆 习字大满贯！+50 XP');
      setSparkTrigger((k) => k + 1);
      playCelebrationFanfare();
      onCompleteSession();
    }
  };

  const wordChars = Array.from(analyzed.word);
  const repMeta = REP_INFO[rep];

  const totalSteps = sessionEntries.length * 3;
  const completedSteps = charIdx * 3 + (rep - 1) + (repCompletedHold ? 1 : 0);
  const progressPercent = Math.min(100, Math.round((completedSteps / Math.max(1, totalSteps)) * 100));

  const mascotMood: MascotMood = repCompletedHold
    ? rep === 3
      ? 'excited'
      : 'happy'
    : repMistakes > 0
    ? 'encourage'
    : 'idle';

  if (sessionComplete) {
    return (
      <LessonCompleteCard
        sparkTrigger={sparkTrigger}
        title="🎉 哇塞！太棒啦！你完成了今天的写字任务！"
        subtitle={`你已经通过描红、隐廓、默写三关，稳稳掌握了下面 ${sessionEntries.length} 个汉字！`}
        stats={[
          { label: '掌握汉字', value: `${sessionEntries.length} 字`, accent: 'green' },
          { label: '完成遍数', value: `${sessionEntries.length * 3} 遍`, accent: 'blue' },
          { label: '奖励经验', value: '+50 XP', accent: 'gold' },
        ]}
        buttonLabel="再练一组"
        onRestart={() => {
          playTileTap();
          const nextSeed = sessionSeed + 1;
          setSessionSeed(nextSeed);
          startFreshSession(includeTier3, sessionSize, nextSeed);
        }}
      >
        <div className="flex flex-wrap justify-center gap-3">
          {sessionEntries.map((item) => (
            <div
              key={item.char}
              className="duo-celebrate-bounce flex flex-col items-center rounded-3xl border-2 border-[#2EC4B6] bg-[#EEFCF9] px-5 py-3"
            >
              <span className="hanzi-serif text-5xl text-[#3D2C2E]">{item.char}</span>
              <TraditionalFormBadge word={item.word} char={item.char} className="mt-1.5" />
              <span className="mt-1 text-xs font-black text-[#1E9B8F]">{item.word}</span>
            </div>
          ))}
        </div>
      </LessonCompleteCard>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <ConfettiSpark
        triggerKey={sparkTrigger}
        label={sparkLabel}
        intense={sparkIntense}
      />

      {/* Duolingo Progress Bar + Scope Picker */}
      <div className="duo-card flex flex-col gap-3 rounded-3xl p-4">
        <div className="flex items-center gap-3">
          <span className="shrink-0 text-xs font-black text-[#7D6B6E]">
            习字进度 {completedSteps}/{totalSteps}
          </span>
          <div className="h-4 flex-1 overflow-hidden rounded-full bg-[#F0E3D0]">
            <div
              className="duo-progress-bar h-full rounded-full bg-gradient-to-r from-[#FF8C42] via-[#FFB703] to-[#2EC4B6]"
              style={{ width: `${Math.max(6, progressPercent)}%` }}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              playTileTap();
              setShowCharPicker((v) => !v);
            }}
            className={`duo-btn inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl border-2 border-b-4 px-3.5 py-1.5 text-xs font-black cursor-pointer ${
              showCharPicker || pinnedChars.length > 0
                ? 'border-[#3282B8] bg-[#4EA8DE] text-white'
                : 'border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#7D6B6E] hover:bg-[#FFF8EB]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>
              {pinnedChars.length > 0
                ? `自选汉字（${pinnedChars.length}字）`
                : '自选汉字'}
            </span>
          </button>
        </div>

        {/* Expandable Character Picker Grid with Search */}
        {showCharPicker && (
          <div className="rounded-2xl border-2 border-[#F0E3D0] bg-[#FFF8EB] p-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="relative min-w-[180px] max-w-xs flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A39294]" />
                <input
                  type="text"
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder="搜索汉字或词语…"
                  className="min-h-[40px] w-full rounded-xl border-2 border-[#F0E3D0] bg-white pl-9 pr-3 text-xs font-bold text-[#3D2C2E] focus:border-[#4EA8DE] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                {pinnedChars.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      playTileTap();
                      setPinnedChars([]);
                      startFreshSession(includeTier3, sessionSize, sessionSeed + 1, []);
                    }}
                    className="min-h-[40px] rounded-xl border-2 border-[#F0E3D0] bg-white px-3 text-xs font-black text-[#7D6B6E] hover:bg-[#F2E7D6] cursor-pointer"
                  >
                    清空自选
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playTileTap();
                    startFreshSession(includeTier3, sessionSize, sessionSeed + 1, pinnedChars);
                    setShowCharPicker(false);
                  }}
                  className="duo-btn min-h-[40px] rounded-xl border-2 border-b-4 border-[#1E9B8F] bg-[#2EC4B6] px-4 text-xs font-black text-white hover:bg-[#25b3a6] cursor-pointer"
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
                    className={`flex min-h-[54px] flex-col items-center justify-center rounded-2xl border-2 transition cursor-pointer ${
                      picked
                        ? 'border-[#3282B8] bg-[#4EA8DE] text-white'
                        : 'border-[#F0E3D0] bg-white text-[#3D2C2E] hover:border-[#99D2F2] hover:bg-[#F2F9FF]'
                    }`}
                  >
                    <span className="hanzi-serif text-2xl leading-none">{item.char}</span>
                    <span
                      className={`mt-1 text-[10px] font-bold ${
                        picked ? 'text-white/90' : 'text-[#A39294]'
                      }`}
                    >
                      {score > 0 ? `${score}%` : item.word}
                    </span>
                  </button>
                );
              })}
            </div>
            {deck.entries.length > 120 && !pickerQuery.trim() && (
              <p className="mt-2 text-center text-[11px] font-bold text-[#A39294]">
                当前显示前 120 字（共 {deck.entries.length} 字），输入汉字或词语可快速定位
              </p>
            )}
          </div>
        )}
      </div>

      {/* Top Dojo Controls: Session Character Strip + Tier/Count Options */}
      <div className="duo-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          {sessionEntries.map((item, idx) => {
            const isCurrent = idx === charIdx;
            const isDone = idx < charIdx;
            return (
              <div
                key={`${item.char}-${idx}`}
                className={`flex min-h-[46px] items-center gap-2 rounded-2xl border-2 px-3.5 py-1.5 text-sm font-black transition ${
                  isCurrent
                    ? 'border-[#FFB703] bg-[#FFFDF0] text-[#4A2E00]'
                    : isDone
                    ? 'border-[#2EC4B6] bg-[#D4F6F2] text-[#147A70]'
                    : 'border-[#F0E3D0] bg-[#FFF8EB] text-[#A39294]'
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
          <div className="flex items-center rounded-2xl border-2 border-[#F0E3D0] bg-[#FFF8EB] p-1 text-xs font-black">
            {([3, 4, 5] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  playTileTap();
                  setSessionSize(sz);
                  startFreshSession(includeTier3, sz, sessionSeed);
                }}
                className={`min-h-[36px] min-w-[42px] rounded-xl px-2.5 transition cursor-pointer ${
                  sessionSize === sz
                    ? 'bg-[#2EC4B6] text-white'
                    : 'text-[#7D6B6E] hover:text-[#3D2C2E]'
                }`}
              >
                {sz}字
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              playTileTap();
              const next = !includeTier3;
              setIncludeTier3(next);
              startFreshSession(next, sessionSize, sessionSeed);
            }}
            className={`duo-btn min-h-[44px] rounded-2xl border-2 border-b-4 px-3.5 py-2 text-xs font-black cursor-pointer ${
              includeTier3
                ? 'border-[#3282B8] bg-[#4EA8DE] text-white'
                : 'border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#7D6B6E] hover:bg-[#FFF8EB]'
            }`}
          >
            {includeTier3 ? '全部难度 (1–3)' : '进阶优先 (≤2)'}
          </button>
        </div>
      </div>

      {/* Main Dojo Arena */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Context & Rep Progress Card */}
        <div
          className={`duo-card flex flex-col justify-between rounded-3xl p-5 transition-colors lg:col-span-5 ${
            repCompletedHold && rep === 3
              ? 'duo-celebrate-bounce !border-[#2EC4B6] !bg-[#EEFCF9]'
              : ''
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1 text-xs font-black ${repMeta.badgeColor}`}
              >
                <Brush className="h-3.5 w-3.5" />
                {repMeta.zhTitle}
              </span>
              <h2 className="mt-2 text-lg font-black text-[#3D2C2E]">{repMeta.title}</h2>
              <p className="text-xs font-bold text-[#7D6B6E]">{repMeta.subtitle}</p>
            </div>
            <DuoMascot mood={mascotMood} size={56} />
          </div>

          {/* Context Word Card */}
          <div className="my-5 flex items-center justify-center gap-4">
            {wordChars.map((ch, idx) => {
              const isTarget = idx === analyzed.charIndex;
              const hideGlyphForBlindQuiz = isTarget && rep === 3 && !repCompletedHold;
              return (
                <div
                  key={`${ch}-${idx}`}
                  className={`flex flex-col items-center rounded-3xl px-5 py-3.5 ${
                    isTarget
                      ? repCompletedHold && rep === 3
                        ? 'border-2 border-[#2EC4B6] bg-[#D4F6F2]'
                        : 'border-2 border-[#99D2F2] bg-[#E6F4FD]/70'
                      : 'border-2 border-transparent bg-[#FFF8EB]'
                  }`}
                >
                  <span
                    className={`mb-1 h-6 font-mono text-base font-black ${
                      isTarget ? 'text-[#3282B8]' : 'text-[#A39294]'
                    }`}
                  >
                    {analyzed.wordPinyins[idx]}
                  </span>
                  {hideGlyphForBlindQuiz ? (
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-3xl font-black text-[#4EA8DE] shadow-inner">
                      默
                    </div>
                  ) : (
                    <>
                      <span className="hanzi-serif text-6xl font-medium leading-none text-[#3D2C2E]">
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
                  className={`flex flex-col items-center rounded-2xl border-2 px-2 py-2 text-center text-xs font-black ${
                    done
                      ? 'border-[#2EC4B6] bg-[#D4F6F2] text-[#147A70]'
                      : active
                      ? 'border-[#FFB703] bg-[#FFFDF0] text-[#7A5200]'
                      : 'border-[#F0E3D0] bg-[#FFF8EB] text-[#A39294]'
                  }`}
                >
                  <span>第 {stepNum} 遍</span>
                  <span className="text-[11px] font-bold">
                    {done ? '✓ 完成' : stepNum === 1 ? '描红' : stepNum === 2 ? '隐廓' : '默写'}
                  </span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => speakChinese(currentEntry.word)}
            className="duo-btn inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-b-4 border-[#3282B8] bg-[#4EA8DE] px-5 py-3 text-base font-black text-white hover:bg-[#3E99D1] cursor-pointer"
          >
            <Volume2 className="h-5 w-5" />
            <span>听发音 “{currentEntry.word}”（{analyzed.marked}）</span>
          </button>
        </div>

        {/* Right Writing Pad Card */}
        <div className="duo-card flex flex-col items-center justify-between rounded-3xl p-5 lg:col-span-7">
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-black text-[#7D6B6E]">
              <span className="rounded-xl bg-[#FFF8EB] border border-[#F0E3D0] px-3 py-1.5">
                笔画：{strokesDone} / {totalStrokes ?? '·'}
              </span>
              <span className="rounded-xl bg-[#FFF8EB] border border-[#F0E3D0] px-3 py-1.5">
                失误：{repMistakes}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePlayStrokeOrder}
                disabled={isAnimating}
                className="duo-btn inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-b-4 border-[#D99300] bg-[#FFB703] px-4 py-2 text-xs font-black text-[#4A2E00] hover:bg-[#EEA800] disabled:opacity-50 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-[#4A2E00]" />
                <span>笔顺演示</span>
              </button>

              <button
                type="button"
                onClick={handleRestartRep}
                aria-label="重写本遍"
                className="duo-btn inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl border-2 border-b-4 border-[#F0E3D0] border-b-[#DECBB0] bg-white px-3 text-xs font-black text-[#7D6B6E] hover:bg-[#FFF8EB] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Mi-Zi-Ge Rice-Paper Grid + HanziWriter Target */}
          <div className="relative my-4 flex h-[284px] w-[284px] items-center justify-center rounded-3xl border-2 border-[#F0E3D0] bg-[#fffef9] shadow-inner">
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
                stroke="#F0E3D0"
                strokeWidth="1.5"
                strokeDasharray="5 5"
              />
              <line
                x1="0"
                y1="140"
                x2="280"
                y2="140"
                stroke="#F0E3D0"
                strokeWidth="1.5"
                strokeDasharray="5 5"
              />
              <line
                x1="0"
                y1="0"
                x2="280"
                y2="280"
                stroke="#F2E7D6"
                strokeWidth="1.2"
                strokeDasharray="4 6"
              />
              <line
                x1="280"
                y1="0"
                x2="0"
                y2="280"
                stroke="#F2E7D6"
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
              <p className="text-xs font-black text-[#E04F4F]">{loadError}</p>
            ) : (
              <p className="text-center text-sm font-extrabold text-[#7D6B6E]">{statusNote}</p>
            )}

            {rep === 3 && repCompletedHold && (
              <button
                type="button"
                onClick={handleAdvanceCharacter}
                className="duo-btn duo-slide-up inline-flex min-h-[52px] items-center gap-2 rounded-2xl border-2 border-b-4 border-[#1E9B8F] bg-[#2EC4B6] px-7 py-3 text-base font-black text-white hover:bg-[#25b3a6] cursor-pointer"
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
