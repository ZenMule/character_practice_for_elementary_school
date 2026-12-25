import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Timer,
  Trophy,
  Volume2,
  Keyboard,
  Delete,
  CornerDownLeft,
  Play,
  RotateCcw,
  Award,
} from 'lucide-react';
import { Deck, UserProgress } from '../types';
import { analyzeEntryPinyin, buildPinyinPracticeQueue } from '../utils/pinyin';
import { speakChinese } from '../utils/speech';
import { BADGES } from '../utils/storage';
import { ConfettiSpark } from './ConfettiSpark';
import { TraditionalFormBadge } from './TraditionalFormBadge';

interface PinyinTypingQuestProps {
  deck: Deck;
  progress: UserProgress;
  onTypingResult: (params: {
    char: string;
    isCorrect: boolean;
    newStreak: number;
    timedScore?: number;
    usedUmlautRule?: boolean;
    totalSessionCorrect: number;
  }) => string[]; // returns newly unlocked badge IDs
}

type QuestMode = 'streak' | 'timed';

const QWERTY_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const SPRINT_SECONDS = 60;

export const PinyinTypingQuest: React.FC<PinyinTypingQuestProps> = ({
  deck,
  progress,
  onTypingResult,
}) => {
  const [mode, setMode] = useState<QuestMode>('streak');
  const [cardIndex, setCardIndex] = useState(0);
  const [inputVal, setInputVal] = useState('');
  const [streak, setStreak] = useState(0);
  const [points, setPoints] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err' | 'hint';
    message: string;
  } | null>(null);
  const [showTouchPad, setShowTouchPad] = useState(true);
  const [sparkTrigger, setSparkTrigger] = useState(0);
  const [badgeToast, setBadgeToast] = useState<string | null>(null);

  // Timed sprint state
  const [sprintRunning, setSprintRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(SPRINT_SECONDS);
  const [sprintFinished, setSprintFinished] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCardIndex(0);
    setInputVal('');
    setFeedback(null);
  }, [deck.id]);

  // Countdown timer for Timed mode
  useEffect(() => {
    if (mode !== 'timed' || !sprintRunning) return;
    if (secondsLeft <= 0) {
      setSprintRunning(false);
      setSprintFinished(true);
      onTypingResult({
        char: '',
        isCorrect: true,
        newStreak: streak,
        timedScore: points,
        totalSessionCorrect: sessionCorrect,
      });
      return;
    }
    const id = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [mode, sprintRunning, secondsLeft, points, streak, sessionCorrect, onTypingResult]);

  const [shuffleEpoch, setShuffleEpoch] = useState(0);

  const practiceItems = useMemo(
    () => buildPinyinPracticeQueue(deck.entries),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deck.id, deck.entries, shuffleEpoch]
  );

  const entry = practiceItems[cardIndex % practiceItems.length];
  const analyzed = useMemo(
    () => analyzeEntryPinyin(entry.word, entry.char, entry.charIndex),
    [entry.word, entry.char, entry.charIndex]
  );

  const startTimedSprint = () => {
    setPoints(0);
    setStreak(0);
    setSessionCorrect(0);
    setSecondsLeft(SPRINT_SECONDS);
    setSprintFinished(false);
    setSprintRunning(true);
    setInputVal('');
    setFeedback(null);
    setShuffleEpoch((e) => e + 1);
    setCardIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  const switchMode = (nextMode: QuestMode) => {
    setMode(nextMode);
    setSprintRunning(false);
    setSprintFinished(false);
    setSecondsLeft(SPRINT_SECONDS);
    setPoints(0);
    setStreak(0);
    setInputVal('');
    setFeedback(null);
  };

  const submitGuess = (rawGuess?: string) => {
    if (mode === 'timed' && !sprintRunning) return;

    const cleaned = (rawGuess ?? inputVal).trim().toLowerCase();
    if (!cleaned) return;

    const isMatch = analyzed.acceptedTypingInputs.includes(cleaned);

    if (isMatch) {
      const nextStreak = streak + 1;
      const gained = 10 + Math.min(nextStreak, 10) * 2;
      const nextPoints = points + gained;
      const nextCorrect = sessionCorrect + 1;

      setStreak(nextStreak);
      setPoints(nextPoints);
      setSessionCorrect(nextCorrect);
      setFeedback({
        type: 'ok',
        message: `真棒！${entry.char} = ${analyzed.marked}（${analyzed.keyboardCanonical}） · +${gained} 分`,
      });
      setSparkTrigger((k) => k + 1);
      speakChinese(entry.word, 0.95);

      const unlocked = onTypingResult({
        char: entry.char,
        isCorrect: true,
        newStreak: nextStreak,
        timedScore: mode === 'timed' ? nextPoints : undefined,
        usedUmlautRule: analyzed.hasUmlautRule,
        totalSessionCorrect: nextCorrect,
      });

      if (unlocked.length > 0) {
        const b = BADGES.find((item) => item.id === unlocked[0]);
        if (b) {
          setBadgeToast(`${b.icon} 解锁勋章：${b.chineseTitle}（${b.title}）！`);
          window.setTimeout(() => setBadgeToast(null), 4000);
        }
      }

      setInputVal('');
      window.setTimeout(() => {
        setCardIndex((prev) => (prev + 1) % practiceItems.length);
        setFeedback(null);
      }, 650);
      return;
    }

    // Specific helpful error coaching without giving everything away on mild typos
    const expectedLetters = analyzed.plain.replace(/ü/g, 'v');
    const typedLetters = cleaned.replace(/[0-5]/g, '');
    const typedTone = cleaned.match(/[1-5]$/)?.[0];

    setStreak(0);
    onTypingResult({
      char: entry.char,
      isCorrect: false,
      newStreak: 0,
      totalSessionCorrect: sessionCorrect,
    });

    if (!typedTone) {
      setFeedback({
        type: 'hint',
        message: `别忘了在最后加上声调数字（1–4，轻声打 5 或不加数字），例如 ${expectedLetters}${analyzed.tone === 5 ? '5' : '?'}`,
      });
    } else if (typedLetters === expectedLetters && Number(typedTone) !== analyzed.tone) {
      setFeedback({
        type: 'err',
        message: `字母 “${typedLetters}” 对了！再检查声调数字（1=ˉ，2=ˊ，3=ˇ，4=ˋ，5=轻声）。`,
      });
    } else if (analyzed.plain.includes('ü') && typedLetters === analyzed.plain.replace(/ü/g, 'u')) {
      setFeedback({
        type: 'hint',
        message: `差一点！键盘上用 “v” 代替 “ü”（试试 “${expectedLetters}${analyzed.tone}”）。`,
      });
    } else if (
      (['j', 'q', 'x'].includes(analyzed.initial) || analyzed.plain.startsWith('yu')) &&
      typedLetters.includes('v') &&
      typedLetters.replace(/v/g, 'u') === expectedLetters
    ) {
      setFeedback({
        type: 'hint',
        message: `j、q、x、y 后面的 ü 要去掉两点，直接打 “u” 哦！`,
      });
    } else {
      setFeedback({
        type: 'err',
        message: `“${cleaned}” 不太对，听一下 “${entry.word}”，再拼写「${entry.char}」吧！`,
      });
    }
  };

  const handleVirtualKey = (key: string) => {
    if (mode === 'timed' && !sprintRunning) return;
    if (key === 'BACKSPACE') {
      setInputVal((prev) => prev.slice(0, -1));
      return;
    }
    if (key === 'ENTER') {
      submitGuess();
      return;
    }
    setInputVal((prev) => (prev.length < 8 ? prev + key : prev));
  };

  const wordChars = Array.from(analyzed.word);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <ConfettiSpark triggerKey={sparkTrigger} />

      {badgeToast && (
        <div
          role="alert"
          className="flex items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-extrabold text-amber-950 shadow-sm"
        >
          <Award className="h-5 w-5 text-amber-600" />
          <span>{badgeToast}</span>
        </div>
      )}

      {/* Mode Switcher + Scoreboard Bar */}
      <div className="forge-card flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2 rounded-2xl bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => switchMode('streak')}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${
              mode === 'streak'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Flame className="h-4 w-4 text-orange-500" />
            <span>连击闯关</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('timed')}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${
              mode === 'timed'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Timer className="h-4 w-4 text-indigo-600" />
            <span>60秒冲刺</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {mode === 'timed' && (
            <div
              className={`flex min-h-[48px] items-center gap-2 rounded-2xl px-4 py-2 font-mono text-base font-extrabold ${
                secondsLeft <= 10 && sprintRunning
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-indigo-50 text-indigo-900'
              }`}
            >
              <Timer className="h-4 w-4" />
              <span>{secondsLeft}s</span>
            </div>
          )}

          <div className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-orange-50 px-4 py-2 text-sm font-extrabold text-orange-900">
            <Flame className="h-4 w-4 text-orange-500" />
            <span>连击：{streak}</span>
            <span className="text-xs font-semibold text-orange-600/80">
              （最高 {progress.bestTypingStreak}）
            </span>
          </div>

          <div className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-amber-50 px-4 py-2 text-sm font-extrabold text-amber-900">
            <Trophy className="h-4 w-4 text-amber-600" />
            <span>{points} 分</span>
          </div>

          <button
            type="button"
            onClick={() => setShowTouchPad((v) => !v)}
            className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
              showTouchPad
                ? 'border-slate-800 bg-slate-900 text-white'
                : 'border-stone-200 bg-stone-50 text-slate-700 hover:bg-stone-100'
            }`}
          >
            <Keyboard className="h-4 w-4" />
            <span>{showTouchPad ? '隐藏键盘' : '屏幕键盘'}</span>
          </button>
        </div>
      </div>

      {/* Main Prompt & Typing Box */}
      <div className="forge-card rounded-3xl border-2 border-slate-200 bg-white p-6">
        {mode === 'timed' && !sprintRunning ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-3xl">
              ⚡
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              {sprintFinished ? `冲刺结束！共得 ${points} 分` : '60 秒拼音限时冲刺'}
            </h2>
            <p className="mt-1 max-w-md text-sm text-slate-600">
              {sprintFinished
                ? `历史最高分：${Math.max(points, progress.bestTimedScore)} 分，再来挑战一次吧！`
                : '在倒计时结束前，为高亮汉字输入「拼音 + 声调数字」（如 qing1、lv4）！'}
            </p>
            <button
              type="button"
              onClick={startTimedSprint}
              className="mt-5 inline-flex min-h-[54px] items-center gap-2.5 rounded-2xl bg-indigo-600 px-7 py-3.5 text-base font-extrabold text-white shadow-sm transition active:scale-[0.98] hover:bg-indigo-700 cursor-pointer"
            >
              {sprintFinished ? <RotateCcw className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              <span>{sprintFinished ? '再来一局' : '开始冲刺'}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5 text-xs font-semibold text-slate-500">
              <span>输入高亮汉字的「拼音 + 声调（1–4，轻声打 5 或不加数字）」· 用</span>
              <kbd className="rounded bg-stone-100 px-1.5 py-0.5 font-mono font-bold text-slate-800">
                v
              </kbd>
              <span>代替</span>
              <span className="font-mono font-bold text-slate-800">ü</span>
            </div>

            {/* Context Word Display */}
            <div className="my-3 flex items-center justify-center gap-4">
              {wordChars.map((ch, idx) => {
                const isTarget = idx === analyzed.charIndex;
                return (
                  <div
                    key={`${ch}-${idx}`}
                    className={`flex flex-col items-center rounded-2xl px-5 py-3.5 transition ${
                      isTarget
                        ? 'border-2 border-amber-400 bg-amber-50 shadow-sm ring-4 ring-amber-100'
                        : 'border border-stone-200 bg-stone-50 opacity-75'
                    }`}
                  >
                    <span
                      className={`mb-1 h-4 text-xs font-bold tracking-wider ${
                        isTarget ? 'text-amber-700' : 'text-slate-400'
                      }`}
                    >
                      {isTarget ? '输入拼音' : analyzed.wordPinyins[idx]}
                    </span>
                    <span
                      className={`hanzi-serif select-none text-6xl font-medium leading-none sm:text-7xl ${
                        isTarget ? 'text-slate-900' : 'text-slate-600'
                      }`}
                    >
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
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => speakChinese(entry.word)}
                aria-label={`Speak ${entry.word}`}
                className="ml-1 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-amber-300 shadow-sm transition active:scale-95 hover:bg-slate-800 cursor-pointer"
              >
                <Volume2 className="h-6 w-6" />
              </button>
            </div>

            {/* Pinyin Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitGuess();
              }}
              className="mt-3 flex w-full max-w-md items-center gap-2.5"
            >
              <input
                ref={inputRef}
                type="text"
                inputMode="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={inputVal}
                onChange={(e) => {
                  setInputVal(e.target.value.replace(/\s+/g, ''));
                  if (feedback) setFeedback(null);
                }}
                placeholder="例如：qing1 或 lv4"
                aria-label="输入拼音和声调数字"
                className="min-h-[56px] flex-1 rounded-2xl border-2 border-stone-300 bg-stone-50 px-5 font-mono text-2xl font-extrabold tracking-wider text-slate-900 placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="forge-btn inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border-b-4 border-amber-600 bg-amber-400 px-6 font-black text-slate-950 shadow-sm hover:bg-amber-300 cursor-pointer"
              >
                <span>提交</span>
                <CornerDownLeft className="h-5 w-5" />
              </button>
            </form>

            {/* Feedback Pill */}
            {feedback && (
              <div
                role="status"
                className={`mt-3 rounded-2xl px-4 py-2.5 text-sm font-bold ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : feedback.type === 'hint'
                    ? 'bg-amber-50 text-amber-900 border border-amber-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {feedback.message}
              </div>
            )}

            {/* Built-in Tablet-Friendly Touch QWERTY + Tone 1-4 Key Deck */}
            {showTouchPad && (
              <div className="mt-5 w-full max-w-2xl rounded-2xl border border-stone-200 bg-stone-100/90 p-3">
                {/* Tone Number Row (1-5 + Backspace) */}
                <div className="mb-2 grid grid-cols-6 gap-1.5 sm:gap-2">
                  {[
                    { k: '1', sub: 'ˉ 平' },
                    { k: '2', sub: 'ˊ 扬' },
                    { k: '3', sub: 'ˇ 拐' },
                    { k: '4', sub: 'ˋ 降' },
                    { k: '5', sub: '· 轻' },
                  ].map((t) => (
                    <button
                      key={t.k}
                      type="button"
                      onClick={() => handleVirtualKey(t.k)}
                      className="flex min-h-[50px] items-center justify-center gap-1 rounded-xl border border-teal-300 bg-teal-50 font-mono text-base sm:text-lg font-extrabold text-teal-950 shadow-2xs transition active:scale-95 hover:bg-teal-100 cursor-pointer"
                    >
                      <span>{t.k}</span>
                      <span className="font-sans text-[11px] sm:text-xs font-semibold text-teal-700">
                        {t.sub}
                      </span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleVirtualKey('BACKSPACE')}
                    aria-label="Backspace"
                    className="flex min-h-[50px] items-center justify-center gap-1 rounded-xl border border-stone-300 bg-white text-sm font-bold text-slate-700 shadow-2xs transition active:scale-95 hover:bg-stone-50 cursor-pointer"
                  >
                    <Delete className="h-5 w-5" />
                    <span className="hidden sm:inline">删</span>
                  </button>
                </div>

                {/* Letter Rows */}
                <div className="flex flex-col gap-2">
                  {QWERTY_ROWS.map((row, rIdx) => (
                    <div key={rIdx} className="flex justify-center gap-1.5 sm:gap-2">
                      {row.map((letter) => {
                        const isV = letter === 'v';
                        return (
                          <button
                            key={letter}
                            type="button"
                            onClick={() => handleVirtualKey(letter)}
                            className={`flex min-h-[50px] min-w-[32px] flex-1 max-w-[58px] flex-col items-center justify-center rounded-xl border font-mono text-lg font-bold shadow-2xs transition active:scale-95 cursor-pointer ${
                              isV
                                ? 'border-amber-400 bg-amber-50 text-amber-950 hover:bg-amber-100'
                                : 'border-stone-300 bg-white text-slate-900 hover:bg-stone-50'
                            }`}
                          >
                            <span>{letter}</span>
                            {isV && (
                              <span className="-mt-1 text-[10px] font-bold text-amber-700">
                                ü
                              </span>
                            )}
                          </button>
                        );
                      })}
                      {rIdx === 2 && (
                        <button
                          type="button"
                          onClick={() => handleVirtualKey('ENTER')}
                          className="flex min-h-[50px] px-4 items-center justify-center gap-1 rounded-xl bg-slate-900 text-sm font-extrabold text-amber-300 shadow-2xs transition active:scale-95 hover:bg-slate-800 cursor-pointer"
                        >
                          <span>确认</span>
                          <CornerDownLeft className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Unlockable Forge Badges Shelf */}
      <div className="forge-card rounded-3xl border-2 border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-extrabold tracking-wider text-slate-700">
            勋章墙（{progress.unlockedBadges.length} / {BADGES.length}）
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {BADGES.map((badge) => {
            const unlocked = progress.unlockedBadges.includes(badge.id);
            return (
              <div
                key={badge.id}
                title={badge.description}
                className={`flex flex-col items-center rounded-2xl border p-3 text-center transition ${
                  unlocked
                    ? 'border-amber-300 bg-amber-50/70 text-slate-900 shadow-2xs'
                    : 'border-stone-200 bg-stone-50 text-slate-400 opacity-65'
                }`}
              >
                <span className={`text-2xl ${unlocked ? '' : 'grayscale'}`}>
                  {badge.icon}
                </span>
                <span className="mt-1 text-xs font-extrabold">{badge.chineseTitle}</span>
                <span className="text-[11px] font-medium opacity-80">{badge.title}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
