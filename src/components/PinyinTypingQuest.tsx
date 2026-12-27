import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Lightbulb,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Deck, MistakeCategory, QuestTab, UserProgress } from '../types';
import { analyzeEntryPinyin, buildPinyinPracticeQueue } from '../utils/pinyin';
import { classifyTypingMistake } from '../utils/mistakes';
import { speakChinese } from '../utils/speech';
import {
  playCelebrationFanfare,
  playCorrectChime,
  playTileTap,
  playWrongBuzz,
} from '../utils/soundEffects';
import { BADGES } from '../utils/storage';
import { ConfettiSpark } from './ConfettiSpark';
import { TraditionalFormBadge } from './TraditionalFormBadge';
import { DuoMascot, MascotMood } from './DuoMascot';
import { ToneContourIcon } from './ToneContourIcon';
import { LessonCompleteCard } from './LessonCompleteCard';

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
  }) => string[];
  onRecordMistake?: (event: {
    char: string;
    word: string;
    targetPinyin: string;
    mode: QuestTab;
    category: MistakeCategory;
    expected: string;
    actual: string;
  }) => void;
  onStartBonusBatch?: () => void;
}

type QuestMode = 'streak' | 'timed';

interface TypingDiagnosis {
  type: 'ok' | 'need_tone' | 'wrong_tone' | 'wrong_letters';
  headline: string;
  actionTip: string;
  lettersOk: boolean;
  toneOk: boolean;
  typedLetters: string;
  typedTone: string | null;
  expectedLetters: string;
}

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
  onRecordMistake,
  onStartBonusBatch,
}) => {
  const [mode, setMode] = useState<QuestMode>('streak');
  const [cardIndex, setCardIndex] = useState(0);
  const [inputVal, setInputVal] = useState('');
  const [streak, setStreak] = useState(0);
  const [bestSessionStreak, setBestSessionStreak] = useState(0);
  const [points, setPoints] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [diagnosis, setDiagnosis] = useState<TypingDiagnosis | null>(null);
  const [wrongTones, setWrongTones] = useState<number[]>([]);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [clearOnNextLetter, setClearOnNextLetter] = useState(false);

  // Default to physical keyboard (hide mouse touchpad by default; toggleable for iPad)
  const [showTouchPad, setShowTouchPad] = useState(false);
  const [sparkTrigger, setSparkTrigger] = useState(0);
  const [sparkLabel, setSparkLabel] = useState('+10 分');
  const [sparkIntense, setSparkIntense] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [badgeToast, setBadgeToast] = useState<string | null>(null);

  // Timed sprint state
  const [sprintRunning, setSprintRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(SPRINT_SECONDS);
  const [sprintFinished, setSprintFinished] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const advanceTimerRef = useRef<number | null>(null);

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

  const focusInput = useCallback(() => {
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
  }, []);

  // Reset on deck change
  useEffect(() => {
    setCardIndex(0);
    setSessionCompleted(false);
    setBestSessionStreak(0);
    setInputVal('');
    setDiagnosis(null);
    setWrongTones([]);
    setHintLevel(0);
    setClearOnNextLetter(false);
  }, [deck.id]);

  // Reset per-card helper states and auto-focus keyboard input
  useEffect(() => {
    setWrongTones([]);
    setHintLevel(0);
    setClearOnNextLetter(false);
    if (mode === 'streak' || sprintRunning) {
      focusInput();
    }
  }, [cardIndex, mode, sprintRunning, focusInput]);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  // Countdown timer for Timed mode
  useEffect(() => {
    if (mode !== 'timed' || !sprintRunning) return;
    if (secondsLeft <= 0) {
      setSprintRunning(false);
      setSprintFinished(true);
      playCelebrationFanfare();
      setSparkIntense(true);
      setSparkLabel(`🏆 冲刺 ${points} 分！`);
      setSparkTrigger((k) => k + 1);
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

  const startTimedSprint = () => {
    playTileTap();
    setPoints(0);
    setStreak(0);
    setSessionCorrect(0);
    setSecondsLeft(SPRINT_SECONDS);
    setSprintFinished(false);
    setSprintRunning(true);
    setInputVal('');
    setDiagnosis(null);
    setWrongTones([]);
    setHintLevel(0);
    setShuffleEpoch((e) => e + 1);
    setCardIndex(0);
    focusInput();
  };

  const switchMode = (nextMode: QuestMode) => {
    playTileTap();
    setMode(nextMode);
    setSessionCompleted(false);
    setSprintRunning(false);
    setSprintFinished(false);
    setSecondsLeft(SPRINT_SECONDS);
    setPoints(0);
    setStreak(0);
    setBestSessionStreak(0);
    setCardIndex(0);
    setInputVal('');
    setDiagnosis(null);
    setWrongTones([]);
    setHintLevel(0);
  };

  const handleRestartStreakSession = () => {
    playTileTap();
    setShuffleEpoch((e) => e + 1);
    setCardIndex(0);
    setSessionCompleted(false);
    setStreak(0);
    setBestSessionStreak(0);
    setPoints(0);
    setSessionCorrect(0);
    setInputVal('');
    setDiagnosis(null);
    setWrongTones([]);
    setHintLevel(0);
    focusInput();
  };

  const submitGuess = useCallback(
    (rawGuess?: string) => {
      if (mode === 'timed' && !sprintRunning) return;
      if (diagnosis?.type === 'ok') return;

      const cleaned = (rawGuess ?? inputVal).trim().toLowerCase();
      if (!cleaned) {
        speakChinese(entry.word);
        focusInput();
        return;
      }

      const expectedLetters = analyzed.plain.replace(/ü/g, 'v');
      const isMatch = analyzed.acceptedTypingInputs.includes(cleaned);

      if (isMatch) {
        const nextStreak = streak + 1;
        const gained = 10 + Math.min(nextStreak, 10) * 2;
        const nextPoints = points + gained;
        const nextCorrect = sessionCorrect + 1;

        setStreak(nextStreak);
        setBestSessionStreak((prev) => Math.max(prev, nextStreak));
        setPoints(nextPoints);
        setSessionCorrect(nextCorrect);
        setClearOnNextLetter(false);
        setDiagnosis({
          type: 'ok',
          headline: `太棒了！${entry.char} = ${analyzed.marked}`,
          actionTip: `按键 ${analyzed.keyboardCanonical} · +${gained} 分`,
          lettersOk: true,
          toneOk: true,
          typedLetters: expectedLetters,
          typedTone: String(analyzed.tone),
          expectedLetters,
        });

        const unlocked = onTypingResult({
          char: entry.char,
          isCorrect: true,
          newStreak: nextStreak,
          timedScore: mode === 'timed' ? nextPoints : undefined,
          usedUmlautRule: analyzed.hasUmlautRule,
          totalSessionCorrect: nextCorrect,
        });

        const isMilestone = unlocked.length > 0 || (nextStreak >= 5 && nextStreak % 5 === 0);
        setSparkIntense(isMilestone);
        setSparkLabel(
          nextStreak >= 3 ? `🔥 ${nextStreak}连击！+${gained} 分` : `✨ +${gained} 分`
        );
        setSparkTrigger((k) => k + 1);

        if (isMilestone) {
          playCelebrationFanfare();
        } else {
          playCorrectChime(nextStreak);
        }

        window.setTimeout(() => {
          speakChinese(entry.word, 0.95);
        }, 220);

        if (unlocked.length > 0) {
          const b = BADGES.find((item) => item.id === unlocked[0]);
          if (b) {
            setBadgeToast(`${b.icon} 解锁勋章：${b.chineseTitle}（${b.title}）！`);
            window.setTimeout(() => setBadgeToast(null), 4000);
          }
        }

        setInputVal('');
        if (advanceTimerRef.current !== null) {
          window.clearTimeout(advanceTimerRef.current);
        }
        const finishedStreakList = mode === 'streak' && cardIndex + 1 >= practiceItems.length;
        advanceTimerRef.current = window.setTimeout(() => {
          if (finishedStreakList) {
            setSessionCompleted(true);
            setSparkIntense(true);
            setSparkTrigger((k) => k + 1);
            playCelebrationFanfare();
          } else {
            setCardIndex((prev) => (prev + 1) % practiceItems.length);
          }
          setDiagnosis(null);
          advanceTimerRef.current = null;
        }, 800);
        return;
      }

      // Wrong answer: clear visual diagnosis + smart input cleanup so fixing takes 1 keystroke!
      playWrongBuzz();
      setShakeKey((k) => k + 1);
      setStreak(0);
      onTypingResult({
        char: entry.char,
        isCorrect: false,
        newStreak: 0,
        totalSessionCorrect: sessionCorrect,
      });

      const typedLetters = cleaned.replace(/[0-5]/g, '');
      const typedTone = cleaned.match(/[1-5]$/)?.[0] ?? null;
      const lettersOk = typedLetters === expectedLetters;
      const toneOk = typedTone !== null && Number(typedTone) === analyzed.tone;

      const classified = classifyTypingMistake(analyzed, typedLetters, typedTone);
      onRecordMistake?.({
        char: entry.char,
        word: entry.word,
        targetPinyin: analyzed.marked,
        mode: 'typing',
        category: classified.category,
        expected: classified.expected,
        actual: classified.actual,
      });

      if (!typedTone && lettersOk) {
        // Letters are 100% right — just forgot the tone number! Keep letters ready!
        setInputVal(typedLetters);
        setClearOnNextLetter(false);
        setDiagnosis({
          type: 'need_tone',
          headline: `字母「${typedLetters}」全对啦！还差声调数字`,
          actionTip: '直接在键盘按 1 / 2 / 3 / 4 / 5，再按回车键 ↵ 就行！',
          lettersOk: true,
          toneOk: false,
          typedLetters,
          typedTone: null,
          expectedLetters,
        });
        focusInput();
        return;
      }

      if (lettersOk && typedTone && !toneOk) {
        // Letters are 100% right, only tone is wrong -> strip the wrong digit so she just types the new tone digit!
        const wrongNum = Number(typedTone);
        setWrongTones((prev) => (prev.includes(wrongNum) ? prev : [...prev, wrongNum]));
        setInputVal(typedLetters);
        setClearOnNextLetter(false);
        setDiagnosis({
          type: 'wrong_tone',
          headline: `字母「${typedLetters}」全对啦！只是 ${typedTone} 声不对`,
          actionTip: `已经帮你删掉「${typedTone}」啦，直接按别的声调数字（1–5）再按回车 ↵！`,
          lettersOk: true,
          toneOk: false,
          typedLetters,
          typedTone,
          expectedLetters,
        });
        focusInput();
        return;
      }

      // Letters themselves are wrong -> highlight letter diff & auto-clear when she starts retyping!
      if (typedTone && !toneOk) {
        const wrongNum = Number(typedTone);
        setWrongTones((prev) => (prev.includes(wrongNum) ? prev : [...prev, wrongNum]));
      }

      let actionTip = '直接重新打字母 + 声调数字就行（不用按退格！），或按空格听发音。';
      if (analyzed.plain.includes('ü') && typedLetters === analyzed.plain.replace(/ü/g, 'u')) {
        actionTip = `小提示：键盘上要用「v」代替「ü」哦！（把 u 换成 v 试试）`;
      } else if (
        (['j', 'q', 'x'].includes(analyzed.initial) || analyzed.plain.startsWith('yu')) &&
        typedLetters.includes('v') &&
        typedLetters.replace(/v/g, 'u') === expectedLetters
      ) {
        actionTip = 'j、q、x、y 后面的 ü 要去掉两点，直接打「u」哦！';
      } else if (!typedTone) {
        actionTip = '字母不太对，也别忘了最后加声调数字（1–5），直接重打就行！';
      }

      setClearOnNextLetter(true);
      setDiagnosis({
        type: 'wrong_letters',
        headline: toneOk ? '声调对啦！字母再检查一下' : '字母不对，听一遍重新打吧！',
        actionTip,
        lettersOk: false,
        toneOk,
        typedLetters,
        typedTone,
        expectedLetters,
      });
      focusInput();
    },
    [
      mode,
      sprintRunning,
      diagnosis?.type,
      inputVal,
      entry.word,
      entry.char,
      analyzed,
      streak,
      points,
      sessionCorrect,
      onTypingResult,
      onRecordMistake,
      cardIndex,
      practiceItems.length,
      focusInput,
    ]
  );

  // Global keyboard-first handler: type ANYWHERE without clicking the input box!
  useEffect(() => {
    const isPlayable = (mode === 'streak' && !sessionCompleted) || sprintRunning;
    if (!isPlayable) return;

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const isOurInput = target === inputRef.current;
      // Ignore if typing in some other modal/input (e.g. Parent Dashboard)
      if (target && !isOurInput && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        return;
      }

      // Space ALWAYS replays audio (no spaces in Pinyin!)
      if (e.code === 'Space') {
        e.preventDefault();
        speakChinese(entry.word);
        focusInput();
        return;
      }

      // '?' or '/' shows progressive hint
      if (e.key === '?' || e.key === '/') {
        e.preventDefault();
        playTileTap();
        setHintLevel((h) => (h < 2 ? ((h + 1) as 1 | 2) : 2));
        focusInput();
        return;
      }

      // Enter when already outside input submits
      if (e.key === 'Enter' && !isOurInput) {
        e.preventDefault();
        submitGuess();
        return;
      }

      // Typing a letter or tone digit anywhere auto-focuses input & supports 1-keystroke retype after error
      if (/^[a-zA-Z1-5]$/.test(e.key)) {
        const keyLower = e.key.toLowerCase();
        if (clearOnNextLetter && /^[a-z]$/.test(keyLower)) {
          e.preventDefault();
          setClearOnNextLetter(false);
          setInputVal(keyLower);
          setDiagnosis(null);
          focusInput();
          return;
        }
        if (!isOurInput) {
          e.preventDefault();
          setClearOnNextLetter(false);
          setInputVal((prev) => (prev.length < 8 ? prev + keyLower : prev));
          if (diagnosis?.type === 'wrong_letters') setDiagnosis(null);
          focusInput();
        }
        return;
      }

      if (e.key === 'Backspace' && !isOurInput) {
        e.preventDefault();
        setClearOnNextLetter(false);
        setInputVal((prev) => prev.slice(0, -1));
        focusInput();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    mode,
    sprintRunning,
    entry.word,
    clearOnNextLetter,
    diagnosis?.type,
    focusInput,
    submitGuess,
  ]);

  const handleVirtualKey = (key: string) => {
    if (mode === 'timed' && !sprintRunning) return;
    if (key === 'BACKSPACE') {
      playTileTap();
      setClearOnNextLetter(false);
      setInputVal((prev) => prev.slice(0, -1));
      return;
    }
    if (key === 'ENTER') {
      submitGuess();
      return;
    }
    playTileTap();
    if (clearOnNextLetter && /^[a-z]$/.test(key)) {
      setClearOnNextLetter(false);
      setInputVal(key);
      return;
    }
    setClearOnNextLetter(false);
    setInputVal((prev) => (prev.length < 8 ? prev + key : prev));
  };

  const wordChars = Array.from(analyzed.word);
  const mascotMood: MascotMood =
    diagnosis?.type === 'ok'
      ? streak >= 3
        ? 'excited'
        : 'happy'
      : diagnosis
      ? 'encourage'
      : 'idle';

  const expectedLetters = analyzed.plain.replace(/ü/g, 'v');
  const hintText = useMemo(() => {
    if (hintLevel === 0) return null;
    if (hintLevel === 1) {
      const first = expectedLetters.slice(0, analyzed.initial && analyzed.initial !== '∅' ? analyzed.initial.length : 1);
      const restCount = Math.max(0, expectedLetters.length - first.length);
      return `提示：开头是「${first}」，一共 ${expectedLetters.length} 个字母（${first}${'_'.repeat(restCount)} + 声调）`;
    }
    return `答案：在键盘打「${analyzed.keyboardCanonical}」再按回车 ↵`;
  }, [hintLevel, expectedLetters, analyzed.initial, analyzed.keyboardCanonical]);

  if (mode === 'streak' && sessionCompleted) {
    return (
      <LessonCompleteCard
        sparkTrigger={sparkTrigger}
        title="🎉 哇塞！太棒啦！你完成了今天的打字任务！"
        subtitle={`一共亲手打出了 ${practiceItems.length} 个字的拼音，键盘小达人就是你！`}
        stats={[
          { label: '完成字数', value: `${practiceItems.length} 字`, accent: 'green' },
          { label: '本轮得分', value: `${points} 分`, accent: 'gold' },
          { label: '最高连击', value: `${bestSessionStreak} 连击`, accent: 'orange' },
        ]}
        buttonLabel="复习本组"
        onRestart={handleRestartStreakSession}
        secondaryButtonLabel={onStartBonusBatch ? '加练一组新字' : undefined}
        onSecondaryAction={onStartBonusBatch}
      />
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <ConfettiSpark
        triggerKey={sparkTrigger}
        label={sparkLabel}
        intense={sparkIntense}
      />

      {badgeToast && (
        <div
          role="alert"
          className="duo-slide-up flex items-center justify-center gap-2 rounded-2xl border-2 border-[#D99300] bg-[#FFF6D6] px-4 py-3 text-base font-black text-[#4A2E00] shadow-sm"
        >
          <Award className="h-5 w-5 text-[#D99300]" />
          <span>{badgeToast}</span>
        </div>
      )}

      {/* Mode Switcher + Scoreboard Bar */}
      <div className="duo-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
        <div className="flex items-center gap-1.5 rounded-2xl border-2 border-[#F0E3D0] bg-[#FFF8EB] p-1">
          <button
            type="button"
            onClick={() => switchMode('streak')}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-black transition cursor-pointer ${
              mode === 'streak'
                ? 'bg-[#FF8C42] text-white'
                : 'text-[#7D6B6E] hover:text-[#3D2C2E]'
            }`}
          >
            <Flame className="h-4 w-4" />
            <span>连击闯关</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode('timed')}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-black transition cursor-pointer ${
              mode === 'timed'
                ? 'bg-[#4EA8DE] text-white'
                : 'text-[#7D6B6E] hover:text-[#3D2C2E]'
            }`}
          >
            <Timer className="h-4 w-4" />
            <span>60秒冲刺</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {mode === 'timed' && (
            <div
              className={`flex min-h-[44px] items-center gap-2 rounded-2xl border-2 px-4 py-2 font-mono text-base font-black ${
                secondsLeft <= 10 && sprintRunning
                  ? 'border-[#FF6B6B] bg-[#FFE8E8] text-[#E04F4F]'
                  : 'border-[#99D2F2] bg-[#E6F4FD] text-[#3282B8]'
              }`}
            >
              <Timer className="h-4 w-4" />
              <span>{secondsLeft}s</span>
            </div>
          )}

          <div className="flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-[#FFD9B3] bg-[#FFF7EE] px-4 py-2 text-sm font-black text-[#FF8C42]">
            <Flame className="h-4 w-4 fill-[#FF8C42]" />
            <span>连击 {streak}</span>
          </div>

          <div className="flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-[#FFE999] bg-[#FFFDF0] px-4 py-2 text-sm font-black text-[#D49600]">
            <Trophy className="h-4 w-4 text-[#FFB703]" />
            <span>{points} 分</span>
          </div>

          <button
            type="button"
            onClick={() => {
              playTileTap();
              setShowTouchPad((v) => !v);
              focusInput();
            }}
            className={`duo-btn inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border-2 border-b-4 px-3 py-1.5 text-xs font-black cursor-pointer ${
              showTouchPad
                ? 'border-[#3282B8] bg-[#4EA8DE] text-white'
                : 'border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#7D6B6E] hover:bg-[#FFF8EB]'
            }`}
          >
            <Keyboard className="h-4 w-4" />
            <span>{showTouchPad ? '隐藏屏幕键盘' : '屏幕键盘'}</span>
          </button>
        </div>
      </div>

      {/* Main Keyboard-First Typing Arena */}
      <div
        className={`duo-card rounded-3xl p-6 sm:p-8 transition-colors ${
          diagnosis?.type === 'ok' ? 'duo-celebrate-bounce !border-[#2EC4B6] !bg-[#EEFCF9]' : ''
        }`}
      >
        {mode === 'timed' && !sprintRunning ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <DuoMascot mood={sprintFinished ? 'excited' : 'idle'} size={92} />
            <h2 className="mt-3 text-2xl font-black text-[#3D2C2E]">
              {sprintFinished ? `冲刺结束！共得 ${points} 分` : '60 秒键盘拼读冲刺'}
            </h2>
            <p className="mt-1 max-w-md text-sm font-bold text-[#7D6B6E]">
              {sprintFinished
                ? `历史最高分：${Math.max(points, progress.bestTimedScore)} 分，再来挑战一次吧！`
                : '直接用电脑键盘打「拼音 + 声调数字」按回车，按空格键可以听发音！'}
            </p>
            <button
              type="button"
              onClick={startTimedSprint}
              className="duo-btn mt-5 inline-flex min-h-[58px] items-center gap-2.5 rounded-2xl border-2 border-b-[5px] border-[#1E9B8F] bg-[#2EC4B6] px-9 py-3.5 text-lg font-black text-white hover:bg-[#25b3a6] cursor-pointer"
            >
              {sprintFinished ? <RotateCcw className="h-5 w-5" /> : <Play className="h-5 w-5 fill-white" />}
              <span>{sprintFinished ? '再来一局' : '开始冲刺'}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            {/* Big Keyboard Shortcut Pills (Zero Mouse Needed!) */}
            <div className="mb-4 flex flex-wrap items-center justify-center gap-2 text-xs font-black text-[#7D6B6E]">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#E6F4FD] px-3 py-1.5 text-[#3282B8]">
                <kbd className="rounded bg-white px-2 py-0.5 font-mono text-xs shadow-2xs">空格</kbd>
                <span>🔊 听发音</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4F6F2] px-3 py-1.5 text-[#147A70]">
                <kbd className="rounded bg-white px-2 py-0.5 font-mono text-xs shadow-2xs">回车 ↵</kbd>
                <span>提交答案</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF6D6] px-3 py-1.5 text-[#7A5200]">
                <kbd className="rounded bg-white px-2 py-0.5 font-mono text-xs shadow-2xs">v</kbd>
                <span>= ü</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#FBF3E4] px-3 py-1.5 text-[#555]">
                <kbd className="rounded bg-white px-2 py-0.5 font-mono text-xs shadow-2xs">?</kbd>
                <span>💡 提示</span>
              </span>
            </div>

            {/* Huge Context Word + Mascot + Speaker Button */}
            <div className="my-3 flex flex-wrap items-center justify-center gap-4 sm:gap-5">
              <DuoMascot mood={mascotMood} size={68} />

              {wordChars.map((ch, idx) => {
                const isTarget = idx === analyzed.charIndex;
                return (
                  <div
                    key={`${ch}-${idx}`}
                    className={`flex flex-col items-center rounded-3xl px-6 py-4 transition ${
                      isTarget
                        ? diagnosis?.type === 'ok'
                          ? 'bg-[#D4F6F2]'
                          : 'bg-[#FFF6D6] ring-3 ring-[#FFB703]/65'
                        : 'bg-[#FAF1E2]'
                    }`}
                  >
                    <span
                      className={`mb-1 h-7 font-mono text-xl font-black tracking-wider ${
                        isTarget
                          ? diagnosis?.type === 'ok'
                            ? 'text-[#1E9B8F]'
                            : 'text-[#DC6B23]'
                          : 'text-[#A39294]'
                      }`}
                    >
                      {isTarget
                        ? diagnosis?.type === 'ok'
                          ? analyzed.marked
                          : '打拼音'
                        : analyzed.wordPinyins[idx]}
                    </span>
                    <span
                      className={`hanzi-serif select-none text-7xl font-medium leading-none sm:text-8xl ${
                        isTarget ? 'text-[#3D2C2E]' : 'text-[#9a9a9a]'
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
                onClick={() => {
                  speakChinese(entry.word);
                  focusInput();
                }}
                aria-label={`听发音 ${entry.word}`}
                title="按空格键也可以听发音"
                className="duo-btn flex h-18 w-18 flex-col items-center justify-center rounded-3xl border-2 border-b-[5px] border-[#3282B8] bg-[#4EA8DE] text-white hover:bg-[#3E99D1] cursor-pointer"
              >
                <Volume2 className="h-7 w-7 stroke-[2.6]" />
                <span className="mt-0.5 text-[11px] font-black">空格</span>
              </button>
            </div>

            {/* Giant Focused Keyboard Input */}
            <form
              key={`form-${shakeKey}`}
              onSubmit={(e) => {
                e.preventDefault();
                submitGuess();
              }}
              className={`mt-4 flex w-full max-w-lg items-center gap-3 ${
                diagnosis && diagnosis.type !== 'ok' ? 'duo-shake' : ''
              }`}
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
                  const cleaned = e.target.value.replace(/[^a-zA-Z1-5]/g, '').slice(0, 8);
                  setClearOnNextLetter(false);
                  setInputVal(cleaned);
                  if (diagnosis?.type === 'wrong_letters') {
                    setDiagnosis(null);
                  }
                }}
                placeholder="直接打拼音 + 声调 (如 qing1)"
                aria-label="输入拼音和声调数字"
                className={`min-h-[72px] flex-1 rounded-3xl border-3 px-6 text-center font-mono text-3xl font-black tracking-widest text-[#3D2C2E] placeholder:font-sans placeholder:text-lg placeholder:font-bold placeholder:tracking-normal placeholder:text-[#b0b0b0] focus:outline-none ${
                  diagnosis?.type === 'ok'
                    ? 'border-[#2EC4B6] bg-[#D4F6F2]'
                    : diagnosis
                    ? 'border-[#FF6B6B] bg-[#FFF2F2] focus:border-[#4EA8DE] focus:bg-white'
                    : 'border-[#4EA8DE] bg-[#F5FAFF] focus:bg-white'
                }`}
              />
              <button
                type="submit"
                className="duo-btn inline-flex min-h-[72px] items-center justify-center gap-2 rounded-3xl border-2 border-b-[5px] border-[#1E9B8F] bg-[#2EC4B6] px-6 text-lg font-black text-white hover:bg-[#25b3a6] cursor-pointer"
              >
                <span>确认</span>
                <CornerDownLeft className="h-5 w-5 stroke-[2.8]" />
              </button>
            </form>

            {/* Crystal-Clear Visual Tone Key Reference Strip (Shows tried wrong tones crossed out!) */}
            <div
              className={`mt-4 grid w-full max-w-lg grid-cols-5 gap-2 rounded-2xl p-2 transition ${
                diagnosis?.type === 'need_tone' || diagnosis?.type === 'wrong_tone'
                  ? 'bg-[#FFF6D6] ring-3 ring-[#FFB703]'
                  : 'bg-[#FAF1E2]'
              }`}
            >
              {([1, 2, 3, 4, 5] as const).map((t) => {
                const isWrongTried = wrongTones.includes(t);
                return (
                  <div
                    key={t}
                    className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-center ${
                      isWrongTried
                        ? 'bg-[#FFE8E8] text-[#E04F4F] line-through opacity-60'
                        : 'bg-white text-[#3D2C2E]'
                    }`}
                  >
                    <span className="font-mono text-lg font-black leading-none">
                      {t}
                      {isWrongTried && ' ✗'}
                    </span>
                    <ToneContourIcon tone={t} className="mt-0.5 h-6 w-10" />
                  </div>
                );
              })}
            </div>

            {/* Structured Color-Coded Feedback Card so 1st Graders Know EXACTLY How to Fix Mistakes */}
            {diagnosis && (
              <div
                role="status"
                className={`duo-slide-up mt-4 w-full max-w-lg rounded-3xl border-2 p-4 ${
                  diagnosis.type === 'ok'
                    ? 'border-[#2EC4B6] bg-[#D4F6F2] text-[#147A70]'
                    : diagnosis.type === 'need_tone' || diagnosis.type === 'wrong_tone'
                    ? 'border-[#FFB703] bg-[#FFFDF0] text-[#664400]'
                    : 'border-[#FF6B6B] bg-[#FFE8E8] text-[#B83333]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {diagnosis.type === 'ok' ? (
                      <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-[#2EC4B6]" />
                    ) : (
                      <XCircle className="mt-0.5 h-7 w-7 shrink-0 text-[#FF6B6B]" />
                    )}
                    <div>
                      <div className="text-lg font-black">{diagnosis.headline}</div>
                      <p className="mt-0.5 text-sm font-extrabold opacity-90">
                        {diagnosis.actionTip}
                      </p>
                    </div>
                  </div>

                  {diagnosis.type !== 'ok' && (
                    <button
                      type="button"
                      onClick={() => {
                        playTileTap();
                        setHintLevel((h) => (h < 2 ? ((h + 1) as 1 | 2) : 2));
                        focusInput();
                      }}
                      className="duo-btn inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-2xl border-2 border-b-4 border-[#D99300] bg-[#FFB703] px-3 py-1.5 text-xs font-black text-[#4A2E00] cursor-pointer"
                    >
                      <Lightbulb className="h-4 w-4" />
                      <span>{hintLevel === 0 ? '提示' : '看答案'}</span>
                    </button>
                  )}
                </div>

                {/* Visual Letter-by-Letter Diff when letters didn't match */}
                {diagnosis.type === 'wrong_letters' && diagnosis.typedLetters && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-white/85 px-3.5 py-2.5">
                    <span className="text-xs font-black text-[#7D6B6E]">你打的字母：</span>
                    <div className="flex items-center gap-1.5">
                      {Array.from(diagnosis.typedLetters).map((ch, i) => {
                        const charMatches = diagnosis.expectedLetters[i] === ch;
                        return (
                          <span
                            key={`${ch}-${i}`}
                            className={`flex h-9 w-9 items-center justify-center rounded-xl font-mono text-xl font-black ${
                              charMatches
                                ? 'bg-[#D4F6F2] text-[#147A70]'
                                : 'bg-[#FFE8E8] text-[#E04F4F]'
                            }`}
                          >
                            {ch}
                          </span>
                        );
                      })}
                    </div>
                    <span className="ml-auto text-xs font-black text-[#7D6B6E]">
                      {diagnosis.toneOk
                        ? '声调 ✓ 对'
                        : diagnosis.typedTone
                        ? `声调 ${diagnosis.typedTone} ✗`
                        : '缺声调数字'}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Progressive Hint Pill */}
            {hintText && diagnosis?.type !== 'ok' && (
              <div className="duo-slide-up mt-3 inline-flex items-center gap-2 rounded-2xl border-2 border-[#FFB703] bg-[#FFF6D6] px-4 py-2 text-base font-black text-[#664400]">
                <Lightbulb className="h-5 w-5 text-[#D99300]" />
                <span>{hintText}</span>
              </div>
            )}

            {/* Optional Touch QWERTY Pad (Hidden by default so physical keyboard takes center stage) */}
            {showTouchPad && (
              <div className="mt-5 w-full max-w-2xl rounded-3xl border-2 border-[#F0E3D0] bg-[#FFF8EB] p-3">
                <div className="mb-2.5 grid grid-cols-6 gap-1.5 sm:gap-2">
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
                      className="duo-btn flex min-h-[50px] items-center justify-center gap-1 rounded-2xl border-2 border-b-4 border-[#99D2F2] border-b-[#4EA8DE] bg-[#E6F4FD] font-mono text-base font-black text-[#3282B8] hover:bg-[#cceeff] sm:text-lg cursor-pointer"
                    >
                      <span>{t.k}</span>
                      <span className="font-sans text-[11px] font-extrabold sm:text-xs">
                        {t.sub}
                      </span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleVirtualKey('BACKSPACE')}
                    aria-label="Backspace"
                    className="duo-btn flex min-h-[50px] items-center justify-center gap-1 rounded-2xl border-2 border-b-4 border-[#F0E3D0] border-b-[#DECBB0] bg-white text-sm font-black text-[#7D6B6E] hover:bg-[#F2E7D6] cursor-pointer"
                  >
                    <Delete className="h-5 w-5" />
                    <span className="hidden sm:inline">删</span>
                  </button>
                </div>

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
                            className={`duo-btn flex min-h-[50px] min-w-[32px] max-w-[58px] flex-1 flex-col items-center justify-center rounded-2xl border-2 border-b-4 font-mono text-lg font-black cursor-pointer ${
                              isV
                                ? 'border-[#FFB703] border-b-[#D99300] bg-[#FFF6D6] text-[#7A5200] hover:bg-[#ffefb3]'
                                : 'border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#3D2C2E] hover:bg-[#F2E7D6]'
                            }`}
                          >
                            <span>{letter}</span>
                            {isV && (
                              <span className="-mt-1 text-[10px] font-black text-[#DC6B23]">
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
                          className="duo-btn flex min-h-[50px] items-center justify-center gap-1 rounded-2xl border-2 border-b-4 border-[#1E9B8F] bg-[#2EC4B6] px-4 text-sm font-black text-white hover:bg-[#25b3a6] cursor-pointer"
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

      {/* Unlockable Badges Shelf */}
      <div className="duo-card rounded-3xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-black tracking-wide text-[#5C4749]">
            🏆 勋章墙（{progress.unlockedBadges.length} / {BADGES.length}）
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {BADGES.map((badge) => {
            const unlocked = progress.unlockedBadges.includes(badge.id);
            return (
              <div
                key={badge.id}
                title={badge.description}
                className={`flex flex-col items-center rounded-2xl border-2 p-3 text-center transition ${
                  unlocked
                    ? 'border-[#FFB703] bg-[#FFFDF0] text-[#3D2C2E]'
                    : 'border-[#F0E3D0] bg-[#FFF8EB] text-[#A39294] opacity-65'
                }`}
              >
                <span className={`text-2xl ${unlocked ? '' : 'grayscale'}`}>
                  {badge.icon}
                </span>
                <span className="mt-1 text-xs font-black">{badge.chineseTitle}</span>
                <span className="text-[11px] font-bold opacity-80">{badge.title}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
