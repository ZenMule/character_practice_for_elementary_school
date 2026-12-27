import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Grid2X2,
  Flame,
  Sparkles,
  Lightbulb,
} from 'lucide-react';
import { Deck, MasteryMap, MistakeCategory, QuestTab } from '../types';
import {
  ALL_FINALS,
  ALL_INITIALS,
  WHOLE_SYLLABLES,
  analyzeEntryPinyin,
  buildFinalChoices,
  buildInitialChoices,
  buildPinyinPracticeQueue,
  buildWholeSyllableChoices,
  buildYwStarterChoices,
  buildYwTailChoices,
  getYwCoachingMessage,
  isFinalMatch,
  synthesizePinyinPreview,
} from '../utils/pinyin';
import { classifyFinalMistake, classifyInitialMistake } from '../utils/mistakes';
import { speakChinese } from '../utils/speech';
import {
  playCelebrationFanfare,
  playCorrectChime,
  playTileTap,
  playWrongBuzz,
} from '../utils/soundEffects';
import { TONE_META, ToneContourIcon } from './ToneContourIcon';
import { ConfettiSpark } from './ConfettiSpark';
import { TraditionalFormBadge } from './TraditionalFormBadge';
import { DuoMascot, MascotMood } from './DuoMascot';
import { LessonCompleteCard } from './LessonCompleteCard';

interface PinyinSynthesizerProps {
  deck: Deck;
  mastery: MasteryMap;
  onRecordResult: (char: string, isCorrect: boolean) => void;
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

interface SlotCheckState {
  checked: boolean;
  wholeOk: boolean;
  initialOk: boolean;
  finalOk: boolean;
  ywStarterOk: boolean;
  ywTailOk: boolean;
  toneOk: boolean;
  allOk: boolean;
  coachingTip: string | null;
}

const PRAISE_PHRASES = [
  '太棒了！',
  '拼得真准！',
  '真厉害！',
  '满分！',
  '太聪明了！',
  '继续冲呀！',
];

export const PinyinSynthesizer: React.FC<PinyinSynthesizerProps> = ({
  deck,
  mastery,
  onRecordResult,
  onRecordMistake,
  onStartBonusBatch,
}) => {
  const [index, setIndex] = useState(0);
  const [shuffleEpoch, setShuffleEpoch] = useState(0);
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [firstTryCount, setFirstTryCount] = useState(0);
  const [bestSessionStreak, setBestSessionStreak] = useState(0);
  const [selectedWhole, setSelectedWhole] = useState<string | null>(null);
  const [selectedInitial, setSelectedInitial] = useState<string | null>(null);
  const [selectedFinal, setSelectedFinal] = useState<string | null>(null);
  const [selectedYwStarter, setSelectedYwStarter] = useState<string | null>(null);
  const [selectedYwTail, setSelectedYwTail] = useState<string | null>(null);
  const [selectedTone, setSelectedTone] = useState<number | null>(null);

  // Track already-tried wrong options so 1st graders don't repeat the same mistake
  const [wrongWholes, setWrongWholes] = useState<string[]>([]);
  const [wrongInitials, setWrongInitials] = useState<string[]>([]);
  const [wrongFinals, setWrongFinals] = useState<string[]>([]);
  const [wrongYwStarters, setWrongYwStarters] = useState<string[]>([]);
  const [wrongYwTails, setWrongYwTails] = useState<string[]>([]);
  const [wrongTones, setWrongTones] = useState<number[]>([]);
  const [showHint, setShowHint] = useState(false);

  const [showFullChart, setShowFullChart] = useState(false);
  const [checkState, setCheckState] = useState<SlotCheckState | null>(null);
  const [hadMistakeOnCurrent, setHadMistakeOnCurrent] = useState(false);
  const [sessionStreak, setSessionStreak] = useState(0);
  const [sparkTrigger, setSparkTrigger] = useState(0);
  const [sparkLabel, setSparkLabel] = useState<string>('+15 XP');
  const [sparkIntense, setSparkIntense] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const delayedSpeechRef = useRef<number | null>(null);
  const wholeSectionRef = useRef<HTMLDivElement | null>(null);
  const initialSectionRef = useRef<HTMLDivElement | null>(null);
  const finalSectionRef = useRef<HTMLDivElement | null>(null);
  const ywStarterSectionRef = useRef<HTMLDivElement | null>(null);
  const ywTailSectionRef = useRef<HTMLDivElement | null>(null);
  const toneSectionRef = useRef<HTMLDivElement | null>(null);

  const practiceItems = useMemo(
    () => buildPinyinPracticeQueue(deck.entries),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deck.id, deck.entries, shuffleEpoch]
  );

  useEffect(() => {
    setIndex(0);
    setSessionCompleted(false);
    setSessionStreak(0);
    setBestSessionStreak(0);
    setFirstTryCount(0);
  }, [deck.id]);

  useEffect(() => {
    return () => {
      if (delayedSpeechRef.current !== null) {
        window.clearTimeout(delayedSpeechRef.current);
      }
    };
  }, []);

  const entry = practiceItems[index % practiceItems.length];
  const analyzed = useMemo(
    () => analyzeEntryPinyin(entry.word, entry.char, entry.charIndex),
    [entry.word, entry.char, entry.charIndex]
  );

  const kind = analyzed.syllableKind;

  // Reset selections and wrong-option memory when moving to a new character
  useEffect(() => {
    setSelectedWhole(null);
    setSelectedInitial(null);
    setSelectedFinal(null);
    setSelectedYwStarter(null);
    setSelectedYwTail(null);
    setSelectedTone(null);
    setWrongWholes([]);
    setWrongInitials([]);
    setWrongFinals([]);
    setWrongYwStarters([]);
    setWrongYwTails([]);
    setWrongTones([]);
    setShowHint(false);
    setCheckState(null);
    setHadMistakeOnCurrent(false);
  }, [entry.char, entry.word, index]);

  // Keyboard shortcuts: Space replays word audio, Enter goes to next word when correct
  useEffect(() => {
    if (sessionCompleted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        speakChinese(entry.word);
      } else if (e.key === 'Enter' && checkState?.allOk) {
        e.preventDefault();
        playTileTap();
        if (index + 1 >= practiceItems.length) {
          setSessionCompleted(true);
          setSparkTrigger((k) => k + 1);
          playCelebrationFanfare();
        } else {
          setIndex((prev) => prev + 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sessionCompleted, entry.word, checkState?.allOk, index, practiceItems.length]);

  const seed = `${deck.id}-${entry.char}-${index}`;

  const wholeChoices = useMemo(() => {
    if (kind !== 'whole') return [];
    if (showFullChart) return [...WHOLE_SYLLABLES];
    return buildWholeSyllableChoices(analyzed, seed);
  }, [kind, showFullChart, analyzed, seed]);

  const initialChoices = useMemo(() => {
    if (kind !== 'regular') return [];
    if (showFullChart) return ALL_INITIALS;
    return buildInitialChoices(analyzed, seed);
  }, [kind, showFullChart, analyzed, seed]);

  const finalChoices = useMemo(() => {
    if (kind !== 'regular' && kind !== 'pure_vowel') return [];
    if (showFullChart) return ALL_FINALS;
    return buildFinalChoices(analyzed, seed);
  }, [kind, showFullChart, analyzed, seed]);

  const ywStarterChoices = useMemo(() => {
    if (kind !== 'yw_rewrite') return [];
    return buildYwStarterChoices(analyzed, seed);
  }, [kind, analyzed, seed]);

  const ywTailChoices = useMemo(() => {
    if (kind !== 'yw_rewrite') return [];
    return buildYwTailChoices(analyzed, seed);
  }, [kind, analyzed, seed]);

  const toneChoices: Array<1 | 2 | 3 | 4 | 5> = [1, 2, 3, 4, 5];

  const livePreview = synthesizePinyinPreview(
    kind === 'regular' ? selectedInitial : null,
    kind === 'regular' || kind === 'pure_vowel' ? selectedFinal : null,
    selectedTone,
    kind === 'whole' ? selectedWhole : null,
    kind === 'yw_rewrite' ? selectedYwStarter : null,
    kind === 'yw_rewrite' ? selectedYwTail : null
  );

  const charMastery = mastery[entry.char]?.pinyinScore ?? 0;

  const triggerSuccessEffects = () => {
    const nextStreak = hadMistakeOnCurrent ? 1 : sessionStreak + 1;
    setSessionStreak(nextStreak);
    setBestSessionStreak((prev) => Math.max(prev, nextStreak));
    if (!hadMistakeOnCurrent) {
      setFirstTryCount((c) => c + 1);
    }

    const isMilestone = nextStreak >= 3 && nextStreak % 3 === 0;
    setSparkIntense(isMilestone);
    setSparkLabel(
      nextStreak >= 3
        ? `🔥 ${nextStreak}连对！+15 XP`
        : `+15 XP · ${PRAISE_PHRASES[index % PRAISE_PHRASES.length]}`
    );
    setSparkTrigger((k) => k + 1);

    if (isMilestone) {
      playCelebrationFanfare();
    } else {
      playCorrectChime(nextStreak);
    }

    if (delayedSpeechRef.current !== null) {
      window.clearTimeout(delayedSpeechRef.current);
    }
    delayedSpeechRef.current = window.setTimeout(() => {
      speakChinese(entry.word);
      delayedSpeechRef.current = null;
    }, 280);
  };

  const evaluateSelection = (params: {
    whole: string | null;
    initial: string | null;
    final: string | null;
    ywStarter: string | null;
    ywTail: string | null;
    tone: number | null;
  }) => {
    // 1. Whole-recognition / special syllable (zhi/chi/shi/ri/zi/ci/si/er)
    if (kind === 'whole') {
      if (params.whole === null || params.tone === null) {
        setCheckState(null);
        return;
      }
      const wholeOk = params.whole === analyzed.wholeSyllable;
      const toneOk = params.tone === analyzed.tone;
      const allOk = wholeOk && toneOk;

      setCheckState({
        checked: true,
        wholeOk,
        initialOk: false,
        finalOk: false,
        ywStarterOk: false,
        ywTailOk: false,
        toneOk,
        allOk,
        coachingTip: null,
      });

      if (allOk) {
        if (!hadMistakeOnCurrent) onRecordResult(entry.char, true);
        triggerSuccessEffects();
      } else {
        setSessionStreak(0);
        setShakeKey((k) => k + 1);
        playWrongBuzz();
        if (!wholeOk) {
          setWrongWholes((prev) => (prev.includes(params.whole!) ? prev : [...prev, params.whole!]));
          setSelectedWhole(null);
          onRecordMistake?.({
            char: entry.char,
            word: entry.word,
            targetPinyin: analyzed.marked,
            mode: 'synthesizer',
            category: classifyInitialMistake(analyzed.wholeSyllable ?? '', params.whole!),
            expected: analyzed.wholeSyllable ?? '',
            actual: params.whole!,
          });
        }
        if (!toneOk) {
          setWrongTones((prev) => (prev.includes(params.tone!) ? prev : [...prev, params.tone!]));
          setSelectedTone(null);
          onRecordMistake?.({
            char: entry.char,
            word: entry.word,
            targetPinyin: analyzed.marked,
            mode: 'synthesizer',
            category: 'tone_error',
            expected: analyzed.tone === 5 ? '轻声' : `${analyzed.tone}声`,
            actual: params.tone === 5 ? '轻声' : `${params.tone}声`,
          });
        }
        if (!hadMistakeOnCurrent) {
          onRecordResult(entry.char, false);
          setHadMistakeOnCurrent(true);
        }
      }
      return;
    }

    // 2. Pure-vowel zero-initial syllable (a/o/e/ai/an/ang/ao/en/ou)
    if (kind === 'pure_vowel') {
      if (params.final === null || params.tone === null) {
        setCheckState(null);
        return;
      }
      const finalOk = isFinalMatch(params.final, analyzed);
      const toneOk = params.tone === analyzed.tone;
      const allOk = finalOk && toneOk;

      setCheckState({
        checked: true,
        wholeOk: false,
        initialOk: false,
        finalOk,
        ywStarterOk: false,
        ywTailOk: false,
        toneOk,
        allOk,
        coachingTip: null,
      });

      if (allOk) {
        if (!hadMistakeOnCurrent) onRecordResult(entry.char, true);
        triggerSuccessEffects();
      } else {
        setSessionStreak(0);
        setShakeKey((k) => k + 1);
        playWrongBuzz();
        if (!finalOk) {
          setWrongFinals((prev) => (prev.includes(params.final!) ? prev : [...prev, params.final!]));
          setSelectedFinal(null);
          onRecordMistake?.({
            char: entry.char,
            word: entry.word,
            targetPinyin: analyzed.marked,
            mode: 'synthesizer',
            category: classifyFinalMistake(analyzed.surfaceFinal, params.final!),
            expected: analyzed.surfaceFinal,
            actual: params.final!,
          });
        }
        if (!toneOk) {
          setWrongTones((prev) => (prev.includes(params.tone!) ? prev : [...prev, params.tone!]));
          setSelectedTone(null);
          onRecordMistake?.({
            char: entry.char,
            word: entry.word,
            targetPinyin: analyzed.marked,
            mode: 'synthesizer',
            category: 'tone_error',
            expected: analyzed.tone === 5 ? '轻声' : `${analyzed.tone}声`,
            actual: params.tone === 5 ? '轻声' : `${params.tone}声`,
          });
        }
        if (!hadMistakeOnCurrent) {
          onRecordResult(entry.char, false);
          setHadMistakeOnCurrent(true);
        }
      }
      return;
    }

    // 3. i/u/ü zero-initial y/w rewrite syllable (NEVER calls y/w initials!)
    if (kind === 'yw_rewrite') {
      if (params.ywStarter === null || params.ywTail === null || params.tone === null) {
        setCheckState(null);
        return;
      }
      const ywStarterOk = params.ywStarter === analyzed.ywStarter;
      const ywTailOk = params.ywTail === analyzed.ywTail;
      const toneOk = params.tone === analyzed.tone;
      const allOk = ywStarterOk && ywTailOk && toneOk;

      const coachingTip = allOk
        ? null
        : getYwCoachingMessage(
            analyzed,
            ywStarterOk ? null : params.ywStarter,
            ywTailOk ? null : params.ywTail
          );

      setCheckState({
        checked: true,
        wholeOk: false,
        initialOk: false,
        finalOk: false,
        ywStarterOk,
        ywTailOk,
        toneOk,
        allOk,
        coachingTip,
      });

      if (allOk) {
        if (!hadMistakeOnCurrent) onRecordResult(entry.char, true);
        triggerSuccessEffects();
      } else {
        setSessionStreak(0);
        setShakeKey((k) => k + 1);
        playWrongBuzz();
        if (!ywStarterOk) {
          setWrongYwStarters((prev) =>
            prev.includes(params.ywStarter!) ? prev : [...prev, params.ywStarter!]
          );
          setSelectedYwStarter(null);
          onRecordMistake?.({
            char: entry.char,
            word: entry.word,
            targetPinyin: analyzed.marked,
            mode: 'synthesizer',
            category: params.ywStarter === 'ü' ? 'umlaut_rule' : 'yw_rewrite',
            expected: `${analyzed.ywStarter} (开头)`,
            actual: params.ywStarter!,
          });
        }
        if (!ywTailOk) {
          setWrongYwTails((prev) =>
            prev.includes(params.ywTail!) ? prev : [...prev, params.ywTail!]
          );
          setSelectedYwTail(null);
          onRecordMistake?.({
            char: entry.char,
            word: entry.word,
            targetPinyin: analyzed.marked,
            mode: 'synthesizer',
            category: params.ywTail!.includes('ü') ? 'umlaut_rule' : 'yw_rewrite',
            expected: `${analyzed.ywStarter} + ${analyzed.ywTail}`,
            actual: `${params.ywStarter} + ${params.ywTail}`,
          });
        }
        if (!toneOk) {
          setWrongTones((prev) => (prev.includes(params.tone!) ? prev : [...prev, params.tone!]));
          setSelectedTone(null);
          onRecordMistake?.({
            char: entry.char,
            word: entry.word,
            targetPinyin: analyzed.marked,
            mode: 'synthesizer',
            category: 'tone_error',
            expected: analyzed.tone === 5 ? '轻声' : `${analyzed.tone}声`,
            actual: params.tone === 5 ? '轻声' : `${params.tone}声`,
          });
        }
        if (!hadMistakeOnCurrent) {
          onRecordResult(entry.char, false);
          setHadMistakeOnCurrent(true);
        }
      }
      return;
    }

    // 4. Regular true Initial (21 initials) + Final + Tone
    if (params.initial === null || params.final === null || params.tone === null) {
      setCheckState(null);
      return;
    }
    const initialOk = params.initial === analyzed.initial;
    const finalOk = isFinalMatch(params.final, analyzed);
    const toneOk = params.tone === analyzed.tone;
    const allOk = initialOk && finalOk && toneOk;

    setCheckState({
      checked: true,
      wholeOk: false,
      initialOk,
      finalOk,
      ywStarterOk: false,
      ywTailOk: false,
      toneOk,
      allOk,
      coachingTip: null,
    });

    if (allOk) {
      if (!hadMistakeOnCurrent) onRecordResult(entry.char, true);
      triggerSuccessEffects();
    } else {
      setSessionStreak(0);
      setShakeKey((k) => k + 1);
      playWrongBuzz();
      if (!initialOk) {
        setWrongInitials((prev) =>
          prev.includes(params.initial!) ? prev : [...prev, params.initial!]
        );
        setSelectedInitial(null);
        onRecordMistake?.({
          char: entry.char,
          word: entry.word,
          targetPinyin: analyzed.marked,
          mode: 'synthesizer',
          category: classifyInitialMistake(analyzed.initial, params.initial!),
          expected: analyzed.initial,
          actual: params.initial!,
        });
      }
      if (!finalOk) {
        setWrongFinals((prev) => (prev.includes(params.final!) ? prev : [...prev, params.final!]));
        setSelectedFinal(null);
        onRecordMistake?.({
          char: entry.char,
          word: entry.word,
          targetPinyin: analyzed.marked,
          mode: 'synthesizer',
          category: classifyFinalMistake(analyzed.surfaceFinal, params.final!),
          expected: analyzed.surfaceFinal,
          actual: params.final!,
        });
      }
      if (!toneOk) {
        setWrongTones((prev) => (prev.includes(params.tone!) ? prev : [...prev, params.tone!]));
        setSelectedTone(null);
        onRecordMistake?.({
          char: entry.char,
          word: entry.word,
          targetPinyin: analyzed.marked,
          mode: 'synthesizer',
          category: 'tone_error',
          expected: analyzed.tone === 5 ? '轻声' : `${analyzed.tone}声`,
          actual: params.tone === 5 ? '轻声' : `${params.tone}声`,
        });
      }
      if (!hadMistakeOnCurrent) {
        onRecordResult(entry.char, false);
        setHadMistakeOnCurrent(true);
      }
    }
  };

  const handleSelectWhole = (syl: string) => {
    if (checkState?.allOk) return;
    playTileTap();
    setSelectedWhole(syl);
    evaluateSelection({
      whole: syl,
      initial: null,
      final: null,
      ywStarter: null,
      ywTail: null,
      tone: selectedTone,
    });
  };

  const handleSelectInitial = (init: string) => {
    if (checkState?.allOk) return;
    playTileTap();
    setSelectedInitial(init);
    evaluateSelection({
      whole: null,
      initial: init,
      final: selectedFinal,
      ywStarter: null,
      ywTail: null,
      tone: selectedTone,
    });
  };

  const handleSelectFinal = (fin: string) => {
    if (checkState?.allOk) return;
    playTileTap();
    setSelectedFinal(fin);
    evaluateSelection({
      whole: null,
      initial: selectedInitial,
      final: fin,
      ywStarter: null,
      ywTail: null,
      tone: selectedTone,
    });
  };

  const handleSelectYwStarter = (starter: string) => {
    if (checkState?.allOk) return;
    playTileTap();
    setSelectedYwStarter(starter);
    evaluateSelection({
      whole: null,
      initial: null,
      final: null,
      ywStarter: starter,
      ywTail: selectedYwTail,
      tone: selectedTone,
    });
  };

  const handleSelectYwTail = (tail: string) => {
    if (checkState?.allOk) return;
    playTileTap();
    setSelectedYwTail(tail);
    evaluateSelection({
      whole: null,
      initial: null,
      final: null,
      ywStarter: selectedYwStarter,
      ywTail: tail,
      tone: selectedTone,
    });
  };

  const handleSelectTone = (tone: number) => {
    if (checkState?.allOk) return;
    playTileTap();
    setSelectedTone(tone);
    evaluateSelection({
      whole: selectedWhole,
      initial: selectedInitial,
      final: selectedFinal,
      ywStarter: selectedYwStarter,
      ywTail: selectedYwTail,
      tone,
    });
  };

  const handleNext = () => {
    playTileTap();
    if (index + 1 >= practiceItems.length) {
      setSessionCompleted(true);
      setSparkTrigger((k) => k + 1);
      playCelebrationFanfare();
    } else {
      setIndex((prev) => prev + 1);
    }
  };

  const handleRestartSession = () => {
    playTileTap();
    setShuffleEpoch((e) => e + 1);
    setIndex(0);
    setSessionCompleted(false);
    setSessionStreak(0);
    setBestSessionStreak(0);
    setFirstTryCount(0);
  };

  // Active step spotlight so a 1st grader sees instantly where to tap next
  const activeStep:
    | 'whole'
    | 'initial'
    | 'final'
    | 'yw_starter'
    | 'yw_tail'
    | 'tone'
    | 'done' = useMemo(() => {
    if (checkState?.allOk) return 'done';
    if (kind === 'whole') {
      if (!selectedWhole) return 'whole';
      if (!selectedTone) return 'tone';
      return 'done';
    }
    if (kind === 'pure_vowel') {
      if (!selectedFinal) return 'final';
      if (!selectedTone) return 'tone';
      return 'done';
    }
    if (kind === 'yw_rewrite') {
      if (!selectedYwStarter) return 'yw_starter';
      if (!selectedYwTail) return 'yw_tail';
      if (!selectedTone) return 'tone';
      return 'done';
    }
    if (!selectedInitial) return 'initial';
    if (!selectedFinal) return 'final';
    if (!selectedTone) return 'tone';
    return 'done';
  }, [
    checkState?.allOk,
    kind,
    selectedWhole,
    selectedInitial,
    selectedFinal,
    selectedYwStarter,
    selectedYwTail,
    selectedTone,
  ]);

  const wholeNeedsFix = Boolean(
    kind === 'whole' && checkState?.checked && !checkState.allOk && !checkState.wholeOk && !selectedWhole
  );
  const initialNeedsFix = Boolean(
    kind === 'regular' && checkState?.checked && !checkState.allOk && !checkState.initialOk && !selectedInitial
  );
  const finalNeedsFix = Boolean(
    (kind === 'regular' || kind === 'pure_vowel') &&
      checkState?.checked &&
      !checkState.allOk &&
      !checkState.finalOk &&
      !selectedFinal
  );
  const ywStarterNeedsFix = Boolean(
    kind === 'yw_rewrite' &&
      checkState?.checked &&
      !checkState.allOk &&
      !checkState.ywStarterOk &&
      !selectedYwStarter
  );
  const ywTailNeedsFix = Boolean(
    kind === 'yw_rewrite' &&
      checkState?.checked &&
      !checkState.allOk &&
      !checkState.ywTailOk &&
      !selectedYwTail
  );
  const toneNeedsFix = Boolean(
    checkState?.checked && !checkState.allOk && !checkState.toneOk && !selectedTone
  );

  const wholeIsCorrect = Boolean(selectedWhole && checkState?.checked && checkState.wholeOk);
  const initialIsCorrect = Boolean(selectedInitial && checkState?.checked && checkState.initialOk);
  const finalIsCorrect = Boolean(selectedFinal && checkState?.checked && checkState.finalOk);
  const ywStarterIsCorrect = Boolean(selectedYwStarter && checkState?.checked && checkState.ywStarterOk);
  const ywTailIsCorrect = Boolean(selectedYwTail && checkState?.checked && checkState.ywTailOk);
  const toneIsCorrect = Boolean(selectedTone && checkState?.checked && checkState.toneOk);

  const mascotMood: MascotMood = checkState?.allOk
    ? sessionStreak >= 3
      ? 'excited'
      : 'happy'
    : checkState?.checked && !checkState.allOk
    ? 'encourage'
    : 'idle';

  const praiseTitle = PRAISE_PHRASES[index % PRAISE_PHRASES.length];

  const wrongSectionLabels: string[] = [];
  if (wholeNeedsFix) wrongSectionLabels.push('整体音节');
  if (initialNeedsFix) wrongSectionLabels.push('声母');
  if (finalNeedsFix) wrongSectionLabels.push('韵母');
  if (ywStarterNeedsFix) wrongSectionLabels.push('开头字母');
  if (ywTailNeedsFix) wrongSectionLabels.push('后面部分');
  if (toneNeedsFix) wrongSectionLabels.push('声调');

  const wordChars = Array.from(analyzed.word);
  const progressPercent = Math.min(
    100,
    Math.round(
      (((index % practiceItems.length) + (checkState?.allOk ? 1 : 0)) / practiceItems.length) * 100
    )
  );

  const scrollToRef = (ref: React.RefObject<HTMLDivElement | null>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const toneStepNumber = kind === 'whole' || kind === 'pure_vowel' ? '2' : '3';
  const isLastItem = index + 1 >= practiceItems.length;

  if (sessionCompleted) {
    const accuracy = Math.round((firstTryCount / Math.max(1, practiceItems.length)) * 100);
    return (
      <LessonCompleteCard
        sparkTrigger={sparkTrigger}
        title="🎉 哇塞！太棒啦！你完成了今天的全部任务！"
        subtitle={`今天一共闯过了 ${practiceItems.length} 个字的拼音大关，你真是个超级拼读小天才！`}
        stats={[
          { label: '完成字数', value: `${practiceItems.length} 字`, accent: 'green' },
          { label: '一次拼对率', value: `${accuracy}%`, accent: 'blue' },
          { label: '最高连对', value: `${bestSessionStreak} 连击`, accent: 'orange' },
        ]}
        buttonLabel="复习本组"
        onRestart={handleRestartSession}
        secondaryButtonLabel={onStartBonusBatch ? '加练一组新字' : undefined}
        onSecondaryAction={onStartBonusBatch}
      />
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <ConfettiSpark triggerKey={sparkTrigger} label={sparkLabel} intense={sparkIntense} />

      {/* Slim Duolingo Progress Bar */}
      <div className="duo-card flex items-center gap-3 rounded-3xl px-4 py-3">
        <span className="shrink-0 text-sm font-black text-[#7D6B6E]">
          {(index % practiceItems.length) + 1} / {practiceItems.length}
        </span>

        <div className="h-4 flex-1 overflow-hidden rounded-full bg-[#F0E3D0]">
          <div
            className="duo-progress-bar h-full rounded-full bg-gradient-to-r from-[#FF8C42] via-[#FFB703] to-[#2EC4B6]"
            style={{ width: `${Math.max(6, progressPercent)}%` }}
          />
        </div>

        {sessionStreak >= 2 && (
          <span className="forge-pop inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFF3E8] px-3 py-1 text-xs font-black text-[#FF8C42]">
            <Flame className="h-4 w-4 fill-[#FF8C42]" />
            {sessionStreak} 连对
          </span>
        )}

        <div className="hidden items-center gap-1.5 sm:flex" title={`掌握度 ${charMastery}%`}>
          <div className="h-2.5 w-14 overflow-hidden rounded-full bg-[#F0E3D0]">
            <div
              className="h-full rounded-full bg-[#FFB703] transition-all duration-300"
              style={{ width: `${charMastery}%` }}
            />
          </div>
        </div>
      </div>

      {/* Unified Target Word & Recessed Answer Bar */}
      <div
        key={`prompt-${index}-${checkState?.allOk ? 'ok' : 'play'}`}
        className={`duo-card rounded-3xl p-5 sm:p-6 transition-colors ${
          checkState?.allOk ? 'duo-celebrate-bounce !border-[#2EC4B6] !bg-[#EEFCF9]' : ''
        }`}
      >
        <div className="flex flex-col items-center justify-between gap-5 sm:flex-row">
          {/* Mascot + Big Context Word (Flat display, clearly NOT buttons) */}
          <div className="flex items-center gap-4 sm:gap-5">
            <DuoMascot mood={mascotMood} size={68} />

            <div className="flex items-center gap-3 sm:gap-4">
              {wordChars.map((ch, idx) => {
                const isTarget = idx === analyzed.charIndex;
                return (
                  <div
                    key={`${ch}-${idx}`}
                    className={`flex flex-col items-center rounded-3xl px-4 py-3 sm:px-6 sm:py-4 ${
                      isTarget
                        ? checkState?.allOk
                          ? 'bg-[#D4F6F2]'
                          : 'bg-[#FFF6D6] ring-3 ring-[#FFB703]/60'
                        : 'bg-[#FAF1E2]'
                    }`}
                  >
                    <span
                      className={`mb-1 h-8 font-mono text-2xl font-black tracking-wide sm:text-3xl ${
                        isTarget
                          ? checkState?.allOk
                            ? 'text-[#1E9B8F]'
                            : 'text-[#3282B8]'
                          : 'text-[#A39294]'
                      }`}
                    >
                      {isTarget
                        ? checkState?.allOk
                          ? analyzed.marked
                          : livePreview === '···'
                          ? '?'
                          : livePreview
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
            </div>
          </div>

          {/* Unmistakable Giant 3D Speaker Button */}
          <div className="flex w-full flex-row items-center justify-center gap-2.5 sm:w-auto sm:flex-col">
            <button
              type="button"
              onClick={() => speakChinese(entry.word)}
              className="duo-btn inline-flex min-h-[68px] flex-1 items-center justify-center gap-2.5 rounded-3xl border-2 border-b-[5px] border-[#3282B8] bg-[#4EA8DE] px-7 py-3 text-xl font-black text-white shadow-sm hover:bg-[#3E99D1] sm:w-44 sm:flex-none cursor-pointer"
            >
              <Volume2 className="h-7 w-7 stroke-[2.6]" />
              <span>听发音</span>
            </button>

            {analyzed.tone !== 5 && (
              <button
                type="button"
                onClick={() => speakChinese(entry.char, 0.8)}
                className="duo-btn inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#F0E3D0] border-b-[#DECBB0] bg-white px-4 py-2 text-sm font-black text-[#5C4749] hover:bg-[#FFF8EB] sm:w-44 cursor-pointer"
              >
                <Volume2 className="h-4 w-4 text-[#4EA8DE]" />
                <span>慢读「{entry.char}」</span>
              </button>
            )}
          </div>
        </div>

        {/* Zero-initial note badge (never calls y/w initials!) */}
        {(kind === 'yw_rewrite' || kind === 'pure_vowel') && (
          <div className="mt-4 flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F8F5] px-4 py-1 text-xs font-black text-[#0F766E]">
              <span>✨</span>
              <span>
                {kind === 'yw_rewrite'
                  ? '无声母音节 · 用 y / w 改写开头'
                  : '无声母音节 · 直接选韵母和声调'}
              </span>
            </span>
          </div>
        )}

        {/* Recessed Fill-in-the-Blank Answer Strip (Flat sunken look — visually distinct from clickable buttons) */}
        <div
          key={`slots-${shakeKey}`}
          className={`mt-3 flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-[#FBF3E4] p-3 ${
            checkState?.checked && !checkState.allOk ? 'duo-shake' : ''
          }`}
        >
          {kind === 'whole' && (
            <>
              <div
                onClick={() => wholeNeedsFix && scrollToRef(wholeSectionRef)}
                className={`flex min-w-[130px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-center ${
                  wholeIsCorrect
                    ? 'bg-[#D4F6F2] text-[#147A70]'
                    : wholeNeedsFix
                    ? 'bg-[#FFE8E8] text-[#E04F4F] ring-2 ring-[#FF6B6B] cursor-pointer'
                    : selectedWhole
                    ? 'bg-white text-[#674099] shadow-2xs'
                    : 'border-2 border-dashed border-[#cbd5e1] text-[#94a3b8]'
                }`}
              >
                <span className="text-xs font-black">① 整体音节</span>
                <span className="font-mono text-2xl font-black">
                  {selectedWhole ?? (wholeNeedsFix ? '换一个' : '___')}
                </span>
                {wholeIsCorrect && <span className="text-lg">✓</span>}
              </div>

              <span className="text-xl font-black text-[#cbd5e1]">+</span>
            </>
          )}

          {kind === 'pure_vowel' && (
            <>
              <div
                onClick={() => finalNeedsFix && scrollToRef(finalSectionRef)}
                className={`flex min-w-[130px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-center ${
                  finalIsCorrect
                    ? 'bg-[#D4F6F2] text-[#147A70]'
                    : finalNeedsFix
                    ? 'bg-[#FFE8E8] text-[#E04F4F] ring-2 ring-[#FF6B6B] cursor-pointer'
                    : selectedFinal
                    ? 'bg-white text-[#DC6B23] shadow-2xs'
                    : 'border-2 border-dashed border-[#cbd5e1] text-[#94a3b8]'
                }`}
              >
                <span className="text-xs font-black">① 韵母</span>
                <span className="font-mono text-2xl font-black">
                  {selectedFinal ?? (finalNeedsFix ? '重选' : '___')}
                </span>
                {finalIsCorrect && <span className="text-lg">✓</span>}
              </div>

              <span className="text-xl font-black text-[#cbd5e1]">+</span>
            </>
          )}

          {kind === 'yw_rewrite' && (
            <>
              <div
                onClick={() => ywStarterNeedsFix && scrollToRef(ywStarterSectionRef)}
                className={`flex min-w-[105px] flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 ${
                  ywStarterIsCorrect
                    ? 'bg-[#D4F6F2] text-[#147A70]'
                    : ywStarterNeedsFix
                    ? 'bg-[#FFE8E8] text-[#E04F4F] ring-2 ring-[#FF6B6B] cursor-pointer'
                    : selectedYwStarter
                    ? 'bg-white text-[#0F766E] shadow-2xs'
                    : 'border-2 border-dashed border-[#cbd5e1] text-[#94a3b8]'
                }`}
              >
                <span className="text-xs font-black">① 开头字母</span>
                <span className="font-mono text-2xl font-black">
                  {selectedYwStarter ?? (ywStarterNeedsFix ? '重选' : '___')}
                </span>
                {ywStarterIsCorrect && <span className="text-lg">✓</span>}
              </div>

              <span className="text-xl font-black text-[#cbd5e1]">+</span>

              <div
                onClick={() => ywTailNeedsFix && scrollToRef(ywTailSectionRef)}
                className={`flex min-w-[105px] flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 ${
                  ywTailIsCorrect
                    ? 'bg-[#D4F6F2] text-[#147A70]'
                    : ywTailNeedsFix
                    ? 'bg-[#FFE8E8] text-[#E04F4F] ring-2 ring-[#FF6B6B] cursor-pointer'
                    : selectedYwTail
                    ? 'bg-white text-[#DC6B23] shadow-2xs'
                    : 'border-2 border-dashed border-[#cbd5e1] text-[#94a3b8]'
                }`}
              >
                <span className="text-xs font-black">② 后面部分</span>
                <span className="font-mono text-2xl font-black">
                  {selectedYwTail ?? (ywTailNeedsFix ? '重选' : '___')}
                </span>
                {ywTailIsCorrect && <span className="text-lg">✓</span>}
              </div>

              <span className="text-xl font-black text-[#cbd5e1]">+</span>
            </>
          )}

          {kind === 'regular' && (
            <>
              <div
                onClick={() => initialNeedsFix && scrollToRef(initialSectionRef)}
                className={`flex min-w-[100px] flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 ${
                  initialIsCorrect
                    ? 'bg-[#D4F6F2] text-[#147A70]'
                    : initialNeedsFix
                    ? 'bg-[#FFE8E8] text-[#E04F4F] ring-2 ring-[#FF6B6B] cursor-pointer'
                    : selectedInitial
                    ? 'bg-white text-[#3282B8] shadow-2xs'
                    : 'border-2 border-dashed border-[#cbd5e1] text-[#94a3b8]'
                }`}
              >
                <span className="text-xs font-black">① 声母</span>
                <span className="font-mono text-2xl font-black">
                  {selectedInitial ?? (initialNeedsFix ? '重选' : '___')}
                </span>
                {initialIsCorrect && <span className="text-lg">✓</span>}
              </div>

              <span className="text-xl font-black text-[#cbd5e1]">+</span>

              <div
                onClick={() => finalNeedsFix && scrollToRef(finalSectionRef)}
                className={`flex min-w-[100px] flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 ${
                  finalIsCorrect
                    ? 'bg-[#D4F6F2] text-[#147A70]'
                    : finalNeedsFix
                    ? 'bg-[#FFE8E8] text-[#E04F4F] ring-2 ring-[#FF6B6B] cursor-pointer'
                    : selectedFinal
                    ? 'bg-white text-[#DC6B23] shadow-2xs'
                    : 'border-2 border-dashed border-[#cbd5e1] text-[#94a3b8]'
                }`}
              >
                <span className="text-xs font-black">② 韵母</span>
                <span className="font-mono text-2xl font-black">
                  {selectedFinal ?? (finalNeedsFix ? '重选' : '___')}
                </span>
                {finalIsCorrect && <span className="text-lg">✓</span>}
              </div>

              <span className="text-xl font-black text-[#cbd5e1]">+</span>
            </>
          )}

          {/* Final Tone Slot (common to all 4 modes) */}
          <div
            onClick={() => toneNeedsFix && scrollToRef(toneSectionRef)}
            className={`flex min-w-[100px] flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 ${
              toneIsCorrect
                ? 'bg-[#D4F6F2] text-[#147A70]'
                : toneNeedsFix
                ? 'bg-[#FFE8E8] text-[#E04F4F] ring-2 ring-[#FF6B6B] cursor-pointer'
                : selectedTone
                ? 'bg-white text-[#1E9B8F] shadow-2xs'
                : 'border-2 border-dashed border-[#cbd5e1] text-[#94a3b8]'
            }`}
          >
            <span className="text-xs font-black">
              {toneStepNumber === '2' ? '② 声调' : '③ 声调'}
            </span>
            {selectedTone ? (
              <ToneContourIcon tone={selectedTone as 1 | 2 | 3 | 4 | 5} className="h-7 w-12" />
            ) : (
              <span className="font-mono text-2xl font-black">
                {toneNeedsFix ? '重选' : '___'}
              </span>
            )}
            {toneIsCorrect && <span className="text-lg">✓</span>}
          </div>
        </div>

        {/* Big Clear Feedback Banner (Success OR Guided Mistake Fix) */}
        {checkState?.allOk && (
          <div
            role="status"
            className="duo-slide-up mt-4 flex flex-col items-center justify-between gap-3 rounded-3xl border-2 border-[#2EC4B6] bg-[#D4F6F2] p-4 sm:flex-row"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#2EC4B6] text-white">
                <CheckCircle2 className="h-7 w-7 stroke-[2.8]" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xl font-black text-[#147A70]">{praiseTitle}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFB703] px-3 py-0.5 text-sm font-black text-[#4A2E00]">
                    <Sparkles className="h-4 w-4" />
                    +15 XP
                  </span>
                </div>
                <p className="mt-0.5 text-sm font-extrabold text-[#147A70]/90">
                  {entry.word}（{analyzed.wordPinyins.join(' ')}）
                  {analyzed.ywRuleSummary
                    ? ` · ${analyzed.ywRuleSummary}`
                    : analyzed.hasUmlautRule
                    ? ' · j/q/x 遇 ü 去掉两点！'
                    : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="duo-btn duo-next-pulse inline-flex min-h-[60px] w-full shrink-0 items-center justify-center gap-2 rounded-2xl border-2 border-b-[5px] border-[#1E9B8F] bg-[#2EC4B6] px-8 py-3 text-xl font-black text-white hover:bg-[#25b3a6] sm:w-auto cursor-pointer"
            >
              <span>{isLastItem ? '完成任务 🎉' : '下一个'}</span>
              <ArrowRight className="h-6 w-6 stroke-[3]" />
            </button>
          </div>
        )}

        {checkState?.checked && !checkState.allOk && wrongSectionLabels.length > 0 && (
          <div
            role="status"
            className="duo-slide-up mt-4 flex flex-col items-center justify-between gap-3 rounded-3xl border-2 border-[#FF6B6B] bg-[#FFE8E8] p-4 sm:flex-row"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FF6B6B] text-white">
                <XCircle className="h-6 w-6 stroke-[2.8]" />
              </div>
              <div>
                <div className="text-lg font-black text-[#B83333]">
                  {checkState.coachingTip
                    ? checkState.coachingTip
                    : `👇 下面红框里的「${wrongSectionLabels.join('、')}」不对，换一个点点看！`}
                </div>
                <p className="text-xs font-extrabold text-[#B83333]/80">
                  选对的部分已经帮你留着啦，灰掉的是刚才试错的，直接点亮的按钮就行！
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playTileTap();
                setShowHint(true);
              }}
              className="duo-btn inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#D99300] bg-[#FFB703] px-4 py-2 text-sm font-black text-[#4A2E00] hover:bg-[#EEA800] cursor-pointer"
            >
              <Lightbulb className="h-4 w-4" />
              <span>帮帮我</span>
            </button>
          </div>
        )}
      </div>

      {/* HUGE Clickable Step Trays — Cleanly Separated by Syllable Kind */}
      <div className="flex flex-col gap-4">
        {/* MODE 1: Whole-Recognition / Special Syllable ONLY */}
        {kind === 'whole' && (
          <div
            ref={wholeSectionRef}
            className={`duo-card rounded-3xl p-5 transition-all ${
              wholeNeedsFix
                ? '!border-[#FF6B6B] !bg-[#FFF2F2] duo-step-error'
                : activeStep === 'whole'
                ? '!border-[#9B72CF] duo-step-active'
                : wholeIsCorrect
                ? '!border-[#2EC4B6]/60 opacity-85'
                : ''
            }`}
          >
            <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-lg font-black text-white ${
                  wholeNeedsFix ? 'bg-[#FF6B6B]' : wholeIsCorrect ? 'bg-[#2EC4B6]' : 'bg-[#9B72CF]'
                }`}
              >
                {wholeIsCorrect ? '✓' : '1'}
              </span>
              <span className="text-lg font-black text-[#3D2C2E]">点选整体认读音节</span>
              {(activeStep === 'whole' || wholeNeedsFix) && (
                <span
                  className={`duo-pointer-bounce inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-black text-white ${
                    wholeNeedsFix ? 'bg-[#FF6B6B]' : 'bg-[#9B72CF]'
                  }`}
                >
                  👇 {wholeNeedsFix ? '点这里换一个' : '点这里选'}
                </span>
              )}
              {wholeIsCorrect && (
                <span className="rounded-full bg-[#D4F6F2] px-3 py-0.5 text-sm font-black text-[#147A70]">
                  ✓ 已选对
                </span>
              )}
            </div>

            <div
              className={`grid gap-3.5 ${
                showFullChart ? 'grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              {wholeChoices.map((syl) => {
                const isSelected = selectedWhole === syl;
                const isTriedWrong = wrongWholes.includes(syl);
                const isHintTarget = showHint && syl === analyzed.wholeSyllable;

                return (
                  <button
                    key={syl}
                    type="button"
                    disabled={isTriedWrong || Boolean(checkState?.allOk)}
                    onClick={() => handleSelectWhole(syl)}
                    className={`duo-btn relative flex min-h-[82px] items-center justify-center rounded-3xl border-2 border-b-[6px] font-mono text-4xl font-black cursor-pointer ${
                      isSelected && wholeIsCorrect
                        ? 'border-[#1E9B8F] bg-[#2EC4B6] text-white'
                        : isSelected
                        ? 'border-[#7B52B0] bg-[#9B72CF] text-white'
                        : isTriedWrong
                        ? 'border-[#f3c6c6] border-b-[#f3c6c6] bg-[#fafafa] text-[#d1a3a3] line-through opacity-55 cursor-not-allowed'
                        : isHintTarget
                        ? 'border-[#D99300] bg-[#FFF6D6] text-[#674099] ring-4 ring-[#FFB703]'
                        : 'border-[#DFCEF5] border-b-[#BFA2E6] bg-white text-[#5A3A85] hover:bg-[#F4EEFF]'
                    }`}
                  >
                    <span>{syl}</span>
                    {isTriedWrong && (
                      <span className="absolute right-2.5 top-2 font-sans text-sm font-black text-[#FF6B6B]">
                        ✗
                      </span>
                    )}
                    {isHintTarget && !isSelected && (
                      <span className="absolute right-2.5 top-2 font-sans text-lg">⭐</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* MODE 2: Pure-Vowel Zero-Initial (a/o/e — just Final + Tone, NO ∅, NO y/w) */}
        {kind === 'pure_vowel' && (
          <div
            ref={finalSectionRef}
            className={`duo-card rounded-3xl p-5 transition-all ${
              finalNeedsFix
                ? '!border-[#FF6B6B] !bg-[#FFF2F2] duo-step-error'
                : activeStep === 'final'
                ? '!border-[#FF8C42] duo-step-active'
                : finalIsCorrect
                ? '!border-[#2EC4B6]/60 opacity-85'
                : ''
            }`}
          >
            <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-lg font-black text-white ${
                  finalNeedsFix ? 'bg-[#FF6B6B]' : finalIsCorrect ? 'bg-[#2EC4B6]' : 'bg-[#FF8C42]'
                }`}
              >
                {finalIsCorrect ? '✓' : '1'}
              </span>
              <span className="text-lg font-black text-[#3D2C2E]">选韵母（无声母）</span>
              {(activeStep === 'final' || finalNeedsFix) && (
                <span
                  className={`duo-pointer-bounce inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-black text-white ${
                    finalNeedsFix ? 'bg-[#FF6B6B]' : 'bg-[#FF8C42]'
                  }`}
                >
                  👇 {finalNeedsFix ? '换一个韵母' : '先点这里'}
                </span>
              )}
              {finalIsCorrect && (
                <span className="rounded-full bg-[#D4F6F2] px-3 py-0.5 text-sm font-black text-[#147A70]">
                  ✓ 对啦
                </span>
              )}
            </div>

            <div
              className={`grid gap-3.5 ${
                showFullChart ? 'grid-cols-4 sm:grid-cols-6' : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              {finalChoices.map((fin) => {
                const isSelected = selectedFinal === fin;
                const isTriedWrong = wrongFinals.includes(fin);
                const isHintTarget = showHint && isFinalMatch(fin, analyzed);

                return (
                  <button
                    key={fin}
                    type="button"
                    disabled={isTriedWrong || Boolean(checkState?.allOk)}
                    onClick={() => handleSelectFinal(fin)}
                    className={`duo-btn relative flex min-h-[82px] items-center justify-center rounded-3xl border-2 border-b-[6px] font-mono text-4xl font-black cursor-pointer ${
                      isSelected && finalIsCorrect
                        ? 'border-[#1E9B8F] bg-[#2EC4B6] text-white'
                        : isSelected
                        ? 'border-[#DC6B23] bg-[#FF8C42] text-white'
                        : isTriedWrong
                        ? 'border-[#f3c6c6] border-b-[#f3c6c6] bg-[#fafafa] text-[#d1a3a3] line-through opacity-55 cursor-not-allowed'
                        : isHintTarget
                        ? 'border-[#D99300] bg-[#FFF6D6] text-[#DC6B23] ring-4 ring-[#FFB703]'
                        : 'border-[#ffe0b2] border-b-[#ffcc80] bg-white text-[#3D2C2E] hover:bg-[#FFF7EE]'
                    }`}
                  >
                    <span>{fin}</span>
                    {isTriedWrong && (
                      <span className="absolute right-3 top-2 font-sans text-sm font-black text-[#FF6B6B]">
                        ✗
                      </span>
                    )}
                    {isHintTarget && !isSelected && (
                      <span className="absolute right-3 top-2 font-sans text-lg">⭐</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* MODE 3: Design A — i/u/ü Zero-Initial Rewrite (y/w starter + rewritten tail — NEVER calls y/w initials!) */}
        {kind === 'yw_rewrite' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Step 1: Orthographic Starter (y / w vs raw i / u / ü) */}
            <div
              ref={ywStarterSectionRef}
              className={`duo-card rounded-3xl p-5 transition-all ${
                ywStarterNeedsFix
                  ? '!border-[#FF6B6B] !bg-[#FFF2F2] duo-step-error'
                  : activeStep === 'yw_starter'
                  ? '!border-[#14B8A6] duo-step-active'
                  : ywStarterIsCorrect
                  ? '!border-[#2EC4B6]/60 opacity-85'
                  : ''
              }`}
            >
              <div className="mb-3.5 flex flex-wrap items-center gap-2">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-lg font-black text-white ${
                    ywStarterNeedsFix
                      ? 'bg-[#FF6B6B]'
                      : ywStarterIsCorrect
                      ? 'bg-[#2EC4B6]'
                      : 'bg-[#14B8A6]'
                  }`}
                >
                  {ywStarterIsCorrect ? '✓' : '1'}
                </span>
                <span className="text-lg font-black text-[#3D2C2E]">选开头字母</span>
                {(activeStep === 'yw_starter' || ywStarterNeedsFix) && (
                  <span
                    className={`duo-pointer-bounce inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-black text-white ${
                      ywStarterNeedsFix ? 'bg-[#FF6B6B]' : 'bg-[#14B8A6]'
                    }`}
                  >
                    👇 {ywStarterNeedsFix ? '换一个开头' : '先点这里'}
                  </span>
                )}
                {ywStarterIsCorrect && (
                  <span className="rounded-full bg-[#D4F6F2] px-3 py-0.5 text-sm font-black text-[#147A70]">
                    ✓ 对啦
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {ywStarterChoices.map((starter) => {
                  const isSelected = selectedYwStarter === starter;
                  const isTriedWrong = wrongYwStarters.includes(starter);
                  const isHintTarget = showHint && starter === analyzed.ywStarter;

                  return (
                    <button
                      key={starter}
                      type="button"
                      disabled={isTriedWrong || Boolean(checkState?.allOk)}
                      onClick={() => handleSelectYwStarter(starter)}
                      className={`duo-btn relative flex min-h-[82px] items-center justify-center rounded-3xl border-2 border-b-[6px] font-mono text-4xl font-black cursor-pointer ${
                        isSelected && ywStarterIsCorrect
                          ? 'border-[#1E9B8F] bg-[#2EC4B6] text-white'
                          : isSelected
                          ? 'border-[#0F766E] bg-[#14B8A6] text-white'
                          : isTriedWrong
                          ? 'border-[#f3c6c6] border-b-[#f3c6c6] bg-[#fafafa] text-[#d1a3a3] line-through opacity-55 cursor-not-allowed'
                          : isHintTarget
                          ? 'border-[#D99300] bg-[#FFF6D6] text-[#0F766E] ring-4 ring-[#FFB703]'
                          : 'border-[#b2ece4] border-b-[#7cdbd0] bg-white text-[#3D2C2E] hover:bg-[#E8F8F5]'
                      }`}
                    >
                      <span>{starter}</span>
                      {isTriedWrong && (
                        <span className="absolute right-3 top-2 font-sans text-sm font-black text-[#FF6B6B]">
                          ✗
                        </span>
                      )}
                      {isHintTarget && !isSelected && (
                        <span className="absolute right-3 top-2 font-sans text-lg">⭐</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Rewritten Spelling Tail */}
            <div
              ref={ywTailSectionRef}
              className={`duo-card rounded-3xl p-5 transition-all ${
                ywTailNeedsFix
                  ? '!border-[#FF6B6B] !bg-[#FFF2F2] duo-step-error'
                  : activeStep === 'yw_tail'
                  ? '!border-[#FF8C42] duo-step-active'
                  : ywTailIsCorrect
                  ? '!border-[#2EC4B6]/60 opacity-85'
                  : ''
              }`}
            >
              <div className="mb-3.5 flex flex-wrap items-center gap-2">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-lg font-black text-white ${
                    ywTailNeedsFix
                      ? 'bg-[#FF6B6B]'
                      : ywTailIsCorrect
                      ? 'bg-[#2EC4B6]'
                      : 'bg-[#FF8C42]'
                  }`}
                >
                  {ywTailIsCorrect ? '✓' : '2'}
                </span>
                <span className="text-lg font-black text-[#3D2C2E]">选后面部分</span>
                {(activeStep === 'yw_tail' || ywTailNeedsFix) && (
                  <span
                    className={`duo-pointer-bounce inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-black text-white ${
                      ywTailNeedsFix ? 'bg-[#FF6B6B]' : 'bg-[#FF8C42]'
                    }`}
                  >
                    👇 {ywTailNeedsFix ? '换一个试试' : '点这里'}
                  </span>
                )}
                {ywTailIsCorrect && (
                  <span className="rounded-full bg-[#D4F6F2] px-3 py-0.5 text-sm font-black text-[#147A70]">
                    ✓ 对啦
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {ywTailChoices.map((tail) => {
                  const isSelected = selectedYwTail === tail;
                  const isTriedWrong = wrongYwTails.includes(tail);
                  const isHintTarget = showHint && tail === analyzed.ywTail;

                  return (
                    <button
                      key={tail}
                      type="button"
                      disabled={isTriedWrong || Boolean(checkState?.allOk)}
                      onClick={() => handleSelectYwTail(tail)}
                      className={`duo-btn relative flex min-h-[82px] items-center justify-center rounded-3xl border-2 border-b-[6px] font-mono text-4xl font-black cursor-pointer ${
                        isSelected && ywTailIsCorrect
                          ? 'border-[#1E9B8F] bg-[#2EC4B6] text-white'
                          : isSelected
                          ? 'border-[#DC6B23] bg-[#FF8C42] text-white'
                          : isTriedWrong
                          ? 'border-[#f3c6c6] border-b-[#f3c6c6] bg-[#fafafa] text-[#d1a3a3] line-through opacity-55 cursor-not-allowed'
                          : isHintTarget
                          ? 'border-[#D99300] bg-[#FFF6D6] text-[#DC6B23] ring-4 ring-[#FFB703]'
                          : 'border-[#ffe0b2] border-b-[#ffcc80] bg-white text-[#3D2C2E] hover:bg-[#FFF7EE]'
                      }`}
                    >
                      <span>{tail}</span>
                      {isTriedWrong && (
                        <span className="absolute right-3 top-2 font-sans text-sm font-black text-[#FF6B6B]">
                          ✗
                        </span>
                      )}
                      {isHintTarget && !isSelected && (
                        <span className="absolute right-3 top-2 font-sans text-lg">⭐</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* MODE 4: Regular True Initial (21 initials only!) + Final */}
        {kind === 'regular' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Step 1: True Initials */}
            <div
              ref={initialSectionRef}
              className={`duo-card rounded-3xl p-5 transition-all ${
                initialNeedsFix
                  ? '!border-[#FF6B6B] !bg-[#FFF2F2] duo-step-error'
                  : activeStep === 'initial'
                  ? '!border-[#4EA8DE] duo-step-active'
                  : initialIsCorrect
                  ? '!border-[#2EC4B6]/60 opacity-85'
                  : ''
              }`}
            >
              <div className="mb-3.5 flex flex-wrap items-center gap-2">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-lg font-black text-white ${
                    initialNeedsFix
                      ? 'bg-[#FF6B6B]'
                      : initialIsCorrect
                      ? 'bg-[#2EC4B6]'
                      : 'bg-[#4EA8DE]'
                  }`}
                >
                  {initialIsCorrect ? '✓' : '1'}
                </span>
                <span className="text-lg font-black text-[#3D2C2E]">选声母</span>
                {(activeStep === 'initial' || initialNeedsFix) && (
                  <span
                    className={`duo-pointer-bounce inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-black text-white ${
                      initialNeedsFix ? 'bg-[#FF6B6B]' : 'bg-[#4EA8DE]'
                    }`}
                  >
                    👇 {initialNeedsFix ? '换一个声母' : '先点这里'}
                  </span>
                )}
                {initialIsCorrect && (
                  <span className="rounded-full bg-[#D4F6F2] px-3 py-0.5 text-sm font-black text-[#147A70]">
                    ✓ 对啦
                  </span>
                )}
              </div>

              <div
                className={`grid gap-3 ${
                  showFullChart ? 'grid-cols-4 sm:grid-cols-5' : 'grid-cols-2'
                }`}
              >
                {initialChoices.map((init) => {
                  const isSelected = selectedInitial === init;
                  const isTriedWrong = wrongInitials.includes(init);
                  const isHintTarget = showHint && init === analyzed.initial;

                  return (
                    <button
                      key={init}
                      type="button"
                      disabled={isTriedWrong || Boolean(checkState?.allOk)}
                      onClick={() => handleSelectInitial(init)}
                      className={`duo-btn relative flex min-h-[82px] items-center justify-center rounded-3xl border-2 border-b-[6px] font-mono text-4xl font-black cursor-pointer ${
                        isSelected && initialIsCorrect
                          ? 'border-[#1E9B8F] bg-[#2EC4B6] text-white'
                          : isSelected
                          ? 'border-[#3282B8] bg-[#4EA8DE] text-white'
                          : isTriedWrong
                          ? 'border-[#f3c6c6] border-b-[#f3c6c6] bg-[#fafafa] text-[#d1a3a3] line-through opacity-55 cursor-not-allowed'
                          : isHintTarget
                          ? 'border-[#D99300] bg-[#FFF6D6] text-[#3282B8] ring-4 ring-[#FFB703]'
                          : 'border-[#d4e9f7] border-b-[#9fd4f5] bg-white text-[#3D2C2E] hover:bg-[#F2F9FF]'
                      }`}
                    >
                      <span>{init}</span>
                      {isTriedWrong && (
                        <span className="absolute right-3 top-2 font-sans text-sm font-black text-[#FF6B6B]">
                          ✗
                        </span>
                      )}
                      {isHintTarget && !isSelected && (
                        <span className="absolute right-3 top-2 font-sans text-lg">⭐</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Finals */}
            <div
              ref={finalSectionRef}
              className={`duo-card rounded-3xl p-5 transition-all ${
                finalNeedsFix
                  ? '!border-[#FF6B6B] !bg-[#FFF2F2] duo-step-error'
                  : activeStep === 'final'
                  ? '!border-[#FF8C42] duo-step-active'
                  : finalIsCorrect
                  ? '!border-[#2EC4B6]/60 opacity-85'
                  : ''
              }`}
            >
              <div className="mb-3.5 flex flex-wrap items-center gap-2">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-lg font-black text-white ${
                    finalNeedsFix
                      ? 'bg-[#FF6B6B]'
                      : finalIsCorrect
                      ? 'bg-[#2EC4B6]'
                      : 'bg-[#FF8C42]'
                  }`}
                >
                  {finalIsCorrect ? '✓' : '2'}
                </span>
                <span className="text-lg font-black text-[#3D2C2E]">选韵母</span>
                {(activeStep === 'final' || finalNeedsFix) && (
                  <span
                    className={`duo-pointer-bounce inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-black text-white ${
                      finalNeedsFix ? 'bg-[#FF6B6B]' : 'bg-[#FF8C42]'
                    }`}
                  >
                    👇 {finalNeedsFix ? '换一个韵母' : '点这里'}
                  </span>
                )}
                {finalIsCorrect && (
                  <span className="rounded-full bg-[#D4F6F2] px-3 py-0.5 text-sm font-black text-[#147A70]">
                    ✓ 对啦
                  </span>
                )}
              </div>

              <div
                className={`grid gap-3 ${
                  showFullChart ? 'grid-cols-4 sm:grid-cols-5' : 'grid-cols-2'
                }`}
              >
                {finalChoices.map((fin) => {
                  const isSelected = selectedFinal === fin;
                  const isTriedWrong = wrongFinals.includes(fin);
                  const isHintTarget = showHint && isFinalMatch(fin, analyzed);

                  return (
                    <button
                      key={fin}
                      type="button"
                      disabled={isTriedWrong || Boolean(checkState?.allOk)}
                      onClick={() => handleSelectFinal(fin)}
                      className={`duo-btn relative flex min-h-[82px] items-center justify-center rounded-3xl border-2 border-b-[6px] font-mono text-4xl font-black cursor-pointer ${
                        isSelected && finalIsCorrect
                          ? 'border-[#1E9B8F] bg-[#2EC4B6] text-white'
                          : isSelected
                          ? 'border-[#DC6B23] bg-[#FF8C42] text-white'
                          : isTriedWrong
                          ? 'border-[#f3c6c6] border-b-[#f3c6c6] bg-[#fafafa] text-[#d1a3a3] line-through opacity-55 cursor-not-allowed'
                          : isHintTarget
                          ? 'border-[#D99300] bg-[#FFF6D6] text-[#DC6B23] ring-4 ring-[#FFB703]'
                          : 'border-[#ffe0b2] border-b-[#ffcc80] bg-white text-[#3D2C2E] hover:bg-[#FFF7EE]'
                      }`}
                    >
                      <span>{fin}</span>
                      {isTriedWrong && (
                        <span className="absolute right-3 top-2 font-sans text-sm font-black text-[#FF6B6B]">
                          ✗
                        </span>
                      )}
                      {isHintTarget && !isSelected && (
                        <span className="absolute right-3 top-2 font-sans text-lg">⭐</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Final Step: HUGE Visual Tone Picker (Common to all 4 modes) */}
        <div
          ref={toneSectionRef}
          className={`duo-card rounded-3xl p-5 transition-all ${
            toneNeedsFix
              ? '!border-[#FF6B6B] !bg-[#FFF2F2] duo-step-error'
              : activeStep === 'tone'
              ? '!border-[#2EC4B6] duo-step-active'
              : toneIsCorrect
              ? '!border-[#2EC4B6]/60 opacity-85'
              : ''
          }`}
        >
          <div className="mb-3.5 flex flex-wrap items-center gap-2">
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full text-lg font-black text-white ${
                toneNeedsFix ? 'bg-[#FF6B6B]' : 'bg-[#2EC4B6]'
              }`}
            >
              {toneIsCorrect ? '✓' : toneStepNumber}
            </span>
            <span className="text-lg font-black text-[#3D2C2E]">选声调</span>
            {(activeStep === 'tone' || toneNeedsFix) && (
              <span
                className={`duo-pointer-bounce inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-black text-white ${
                  toneNeedsFix ? 'bg-[#FF6B6B]' : 'bg-[#2EC4B6]'
                }`}
              >
                👇 {toneNeedsFix ? '换一个声调' : '最后点这里'}
              </span>
            )}
            {toneIsCorrect && (
              <span className="rounded-full bg-[#D4F6F2] px-3 py-0.5 text-sm font-black text-[#147A70]">
                ✓ 对啦
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {toneChoices.map((tone) => {
              const isSelected = selectedTone === tone;
              const isTriedWrong = wrongTones.includes(tone);
              const isHintTarget = showHint && tone === analyzed.tone;
              const meta = TONE_META[tone];

              return (
                <button
                  key={tone}
                  type="button"
                  disabled={isTriedWrong || Boolean(checkState?.allOk)}
                  onClick={() => handleSelectTone(tone)}
                  className={`duo-btn relative flex min-h-[88px] flex-col items-center justify-center gap-1 rounded-3xl border-2 border-b-[6px] px-3 py-3 cursor-pointer ${
                    isSelected && toneIsCorrect
                      ? 'border-[#1E9B8F] bg-[#2EC4B6] text-white'
                      : isSelected
                      ? 'border-[#3282B8] bg-[#4EA8DE] text-white'
                      : isTriedWrong
                      ? 'border-[#f3c6c6] border-b-[#f3c6c6] bg-[#fafafa] text-[#d1a3a3] opacity-55 cursor-not-allowed'
                      : isHintTarget
                      ? 'border-[#D99300] bg-[#FFF6D6] text-[#147A70] ring-4 ring-[#FFB703]'
                      : 'border-[#B7EBE5] border-b-[#7EDCD2] bg-white text-[#3D2C2E] hover:bg-[#EEFCF9]'
                  }`}
                >
                  <ToneContourIcon
                    tone={tone}
                    active={isSelected}
                    className="h-10 w-16 shrink-0"
                  />
                  <span className="text-lg font-black leading-none">{meta.label}</span>
                  {isTriedWrong && (
                    <span className="absolute right-2.5 top-2 text-sm font-black text-[#FF6B6B]">
                      ✗
                    </span>
                  )}
                  {isHintTarget && !isSelected && (
                    <span className="absolute right-2.5 top-2 text-lg">⭐</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quiet parent/advanced toggle tucked unobtrusively at the bottom (only for regular/whole/pure_vowel) */}
        {kind !== 'yw_rewrite' && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                playTileTap();
                setShowFullChart((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-[#A39294] hover:bg-white hover:text-[#7D6B6E] cursor-pointer"
            >
              <Grid2X2 className="h-3.5 w-3.5" />
              <span>{showFullChart ? '切回易混4选1' : '家长选项：展开完整声韵表'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
