import React, { useEffect, useMemo, useState } from 'react';
import { Volume2, CheckCircle2, AlertCircle, ArrowRight, Grid2X2, RotateCcw } from 'lucide-react';
import { Deck, MasteryMap } from '../types';
import {
  ALL_FINALS,
  ALL_INITIALS,
  ZERO_INITIAL,
  analyzeEntryPinyin,
  buildFinalChoices,
  buildInitialChoices,
  buildPinyinPracticeQueue,
  isFinalMatch,
  synthesizePinyinPreview,
} from '../utils/pinyin';
import { speakChinese } from '../utils/speech';
import { TONE_META, ToneContourIcon } from './ToneContourIcon';
import { ConfettiSpark } from './ConfettiSpark';
import { TraditionalFormBadge } from './TraditionalFormBadge';

interface PinyinSynthesizerProps {
  deck: Deck;
  mastery: MasteryMap;
  onRecordResult: (char: string, isCorrect: boolean) => void;
}

interface SlotCheckState {
  checked: boolean;
  initialOk: boolean;
  finalOk: boolean;
  toneOk: boolean;
  allOk: boolean;
}

export const PinyinSynthesizer: React.FC<PinyinSynthesizerProps> = ({
  deck,
  mastery,
  onRecordResult,
}) => {
  const [index, setIndex] = useState(0);
  const [selectedInitial, setSelectedInitial] = useState<string | null>(null);
  const [selectedFinal, setSelectedFinal] = useState<string | null>(null);
  const [selectedTone, setSelectedTone] = useState<number | null>(null);
  const [showFullChart, setShowFullChart] = useState(false);
  const [checkState, setCheckState] = useState<SlotCheckState | null>(null);
  const [hadMistakeOnCurrent, setHadMistakeOnCurrent] = useState(false);
  const [sparkTrigger, setSparkTrigger] = useState(0);

  const practiceItems = useMemo(
    () => buildPinyinPracticeQueue(deck.entries),
    [deck.id, deck.entries]
  );

  // Reset index when switching decks
  useEffect(() => {
    setIndex(0);
  }, [deck.id]);

  const entry = practiceItems[index % practiceItems.length];
  const analyzed = useMemo(
    () => analyzeEntryPinyin(entry.word, entry.char, entry.charIndex),
    [entry.word, entry.char, entry.charIndex]
  );

  // Reset selections when moving to a new character
  useEffect(() => {
    setSelectedInitial(null);
    setSelectedFinal(null);
    setSelectedTone(null);
    setCheckState(null);
    setHadMistakeOnCurrent(false);
  }, [entry.char, entry.word, index]);

  const initialChoices = useMemo(() => {
    if (showFullChart) {
      return ALL_INITIALS;
    }
    return buildInitialChoices(analyzed.initial, `${deck.id}-${entry.char}-${index}`, 10);
  }, [showFullChart, analyzed.initial, deck.id, entry.char, index]);

  const finalChoices = useMemo(() => {
    if (showFullChart) return ALL_FINALS;
    return buildFinalChoices(analyzed.surfaceFinal, `${deck.id}-${entry.char}-${index}`, 10);
  }, [showFullChart, analyzed.surfaceFinal, deck.id, entry.char, index]);

  const toneChoices: Array<1 | 2 | 3 | 4 | 5> = [1, 2, 3, 4, 5];

  const livePreview = synthesizePinyinPreview(selectedInitial, selectedFinal, selectedTone);

  const charMastery = mastery[entry.char]?.pinyinScore ?? 0;

  const evaluateSelection = (
    nextInitial: string | null,
    nextFinal: string | null,
    nextTone: number | null
  ) => {
    if (nextInitial === null || nextFinal === null || nextTone === null) {
      setCheckState(null);
      return;
    }

    const initialOk = nextInitial === analyzed.initial;
    const finalOk = isFinalMatch(nextFinal, analyzed);
    const toneOk = nextTone === analyzed.tone;
    const allOk = initialOk && finalOk && toneOk;

    setCheckState({
      checked: true,
      initialOk,
      finalOk,
      toneOk,
      allOk,
    });

    if (allOk) {
      if (!hadMistakeOnCurrent) {
        onRecordResult(entry.char, true);
      }
      setSparkTrigger((k) => k + 1);
      speakChinese(entry.word);
    } else if (!hadMistakeOnCurrent) {
      onRecordResult(entry.char, false);
      setHadMistakeOnCurrent(true);
    }
  };

  const handleSelectInitial = (init: string) => {
    if (checkState?.allOk) return;
    setSelectedInitial(init);
    evaluateSelection(init, selectedFinal, selectedTone);
  };

  const handleSelectFinal = (fin: string) => {
    if (checkState?.allOk) return;
    setSelectedFinal(fin);
    evaluateSelection(selectedInitial, fin, selectedTone);
  };

  const handleSelectTone = (tone: number) => {
    if (checkState?.allOk) return;
    setSelectedTone(tone);
    evaluateSelection(selectedInitial, selectedFinal, tone);
  };

  const handleNext = () => {
    setIndex((prev) => (prev + 1) % practiceItems.length);
  };

  const diagnosticMessage = useMemo(() => {
    if (!checkState?.checked) return null;
    if (checkState.allOk) {
      const umlautTip = analyzed.hasUmlautRule
        ? ' · 小贴士：j、q、x、y 遇到 ü 要去掉两点！'
        : '';
      return {
        tone: 'success' as const,
        text: `锻造成功！${entry.word}（${analyzed.wordPinyins.join(' ')}）${umlautTip}`,
      };
    }

    const wrongParts: string[] = [];
    if (!checkState.initialOk) wrongParts.push('声母');
    if (!checkState.finalOk) wrongParts.push('韵母');
    if (!checkState.toneOk) wrongParts.push('声调');

    if (wrongParts.length === 1) {
      if (!checkState.toneOk) {
        return {
          tone: 'error' as const,
          text: '声母和韵母都对了！再仔细听一下音高走势（也要留意是不是轻声哦）。',
        };
      }
      if (!checkState.initialOk) {
        return {
          tone: 'error' as const,
          text: '韵母和声调都对了！再检查一下开头的声母吧。',
        };
      }
      return {
        tone: 'error' as const,
        text: '声母和声调都对了！再检查一下韵母（如 -in 和 -ing、-en 和 -eng）。',
      };
    }

    return {
      tone: 'error' as const,
      text: `就差一点点！再检查标红的${wrongParts.join('和')}吧。`,
    };
  }, [checkState, analyzed, entry.word]);

  const wordChars = Array.from(analyzed.word);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <ConfettiSpark triggerKey={sparkTrigger} />

      {/* Top Target Card + Anvil Synthesis Preview */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Character in 2-character Context Word Card */}
        <div className="forge-card flex flex-col justify-between rounded-3xl border-2 border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-slate-600">
              第 {(index % practiceItems.length) + 1} / {practiceItems.length} 字
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">拼音掌握度</span>
              <div className="h-2.5 w-20 overflow-hidden rounded-full bg-stone-200">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${charMastery}%` }}
                />
              </div>
            </div>
          </div>

          <div className="my-4 flex items-center justify-center gap-4">
            {wordChars.map((ch, idx) => {
              const isTarget = idx === analyzed.charIndex;
              return (
                <div
                  key={`${ch}-${idx}`}
                  className={`flex flex-col items-center rounded-2xl px-4 py-3 transition-all ${
                    isTarget
                      ? 'border-2 border-amber-400 bg-amber-50/70 shadow-sm'
                      : 'border border-transparent bg-stone-50 opacity-85'
                  }`}
                >
                  <span
                    className={`mb-1 h-6 text-base font-semibold tracking-wide ${
                      isTarget
                        ? checkState?.allOk
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                        : 'text-slate-400'
                    }`}
                  >
                    {isTarget
                      ? checkState?.allOk
                        ? analyzed.marked
                        : '?'
                      : analyzed.wordPinyins[idx]}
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
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => speakChinese(entry.word)}
              className="forge-btn inline-flex min-h-[52px] flex-1 items-center justify-center gap-2.5 rounded-2xl border-b-4 border-slate-950 bg-slate-900 px-5 py-3 text-base font-black text-white shadow-sm hover:bg-slate-800 cursor-pointer"
            >
              <Volume2 className="h-5 w-5 text-amber-300" />
              <span>读词 “{entry.word}”</span>
            </button>
            {analyzed.tone === 5 ? (
              <span
                title="轻声字需在词语中连读，单读会变成原调"
                className="inline-flex min-h-[52px] items-center justify-center rounded-2xl border-2 border-dashed border-teal-200 bg-teal-50/70 px-3 text-xs font-bold text-teal-700"
              >
                轻声随词读
              </span>
            ) : (
              <button
                type="button"
                onClick={() => speakChinese(entry.char, 0.8)}
                title="朗读单个目标字"
                className="forge-btn inline-flex min-h-[52px] min-w-[58px] items-center justify-center rounded-2xl border-2 border-b-4 border-slate-300 bg-slate-50 px-3.5 py-3 text-sm font-black text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                单字
              </button>
            )}
          </div>
        </div>

        {/* 3-Slot Syllable Anvil ([Initial] + [Final] + [Tone]) */}
        <div className="forge-card flex flex-col justify-between rounded-3xl border-2 border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-800">
                拼音合成台
              </h2>
              <p className="text-xs text-slate-500">
                拼出 “{entry.word}” 中 <strong className="text-slate-800">「{entry.char}」</strong> 的拼音
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedInitial(null);
                setSelectedFinal(null);
                setSelectedTone(null);
                setCheckState(null);
              }}
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-stone-200 px-3.5 text-xs font-semibold text-slate-600 transition hover:bg-stone-100 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              清空
            </button>
          </div>

          {/* Three visual slots + Live preview */}
          <div className="my-3 grid grid-cols-3 gap-2.5 sm:gap-3">
            {/* Slot 1: Initial */}
            <div
              className={`flex flex-col items-center justify-center rounded-2xl border-2 px-2 py-3 transition ${
                checkState?.checked
                  ? checkState.initialOk
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                    : 'border-rose-500 bg-rose-50 text-rose-900'
                  : selectedInitial
                  ? 'border-indigo-400 bg-indigo-50/60 text-indigo-950'
                  : 'border-dashed border-stone-300 bg-stone-50 text-slate-400'
              }`}
            >
              <span className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
                1. 声母
              </span>
              <span className="mt-1 font-mono text-2xl font-bold sm:text-3xl">
                {selectedInitial === ZERO_INITIAL
                  ? '∅ (零)'
                  : selectedInitial ?? '—'}
              </span>
              {checkState?.checked && (
                <span className="mt-0.5 text-xs font-bold">
                  {checkState.initialOk ? '✓ 正确' : '✗ 重试'}
                </span>
              )}
            </div>

            {/* Slot 2: Final */}
            <div
              className={`flex flex-col items-center justify-center rounded-2xl border-2 px-2 py-3 transition ${
                checkState?.checked
                  ? checkState.finalOk
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                    : 'border-rose-500 bg-rose-50 text-rose-900'
                  : selectedFinal
                  ? 'border-amber-400 bg-amber-50/60 text-amber-950'
                  : 'border-dashed border-stone-300 bg-stone-50 text-slate-400'
              }`}
            >
              <span className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
                2. 韵母
              </span>
              <span className="mt-1 font-mono text-2xl font-bold sm:text-3xl">
                {selectedFinal ?? '—'}
              </span>
              {checkState?.checked && (
                <span className="mt-0.5 text-xs font-bold">
                  {checkState.finalOk ? '✓ 正确' : '✗ 重试'}
                </span>
              )}
            </div>

            {/* Slot 3: Tone */}
            <div
              className={`flex flex-col items-center justify-center rounded-2xl border-2 px-2 py-3 transition ${
                checkState?.checked
                  ? checkState.toneOk
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                    : 'border-rose-500 bg-rose-50 text-rose-900'
                  : selectedTone
                  ? 'border-teal-500 bg-teal-50/60 text-teal-950'
                  : 'border-dashed border-stone-300 bg-stone-50 text-slate-400'
              }`}
            >
              <span className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
                3. 声调
              </span>
              <div className="mt-1 flex h-9 items-center justify-center">
                {selectedTone ? (
                  <ToneContourIcon
                    tone={selectedTone as 1 | 2 | 3 | 4 | 5}
                    className="h-8 w-14"
                  />
                ) : (
                  <span className="font-mono text-2xl font-bold">—</span>
                )}
              </div>
              {checkState?.checked && (
                <span className="mt-0.5 text-xs font-bold">
                  {checkState.toneOk ? '✓ 正确' : '✗ 重试'}
                </span>
              )}
            </div>
          </div>

          {/* Live Synthesized Syllable + Check/Next Action */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 rounded-2xl bg-stone-100 px-4 py-2.5">
              <span className="text-xs font-semibold tracking-wider text-slate-500">
                合成预览
              </span>
              <span className="font-mono text-2xl font-extrabold tracking-wide text-slate-900">
                {livePreview}
              </span>
            </div>

            {checkState?.allOk ? (
              <button
                type="button"
                onClick={handleNext}
                className="forge-btn forge-pop inline-flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border-b-4 border-emerald-800 bg-emerald-500 px-6 py-3 text-base font-black text-white shadow-sm hover:bg-emerald-600 cursor-pointer"
              >
                <span>下一字</span>
                <ArrowRight className="h-5 w-5" />
              </button>
            ) : (
              <div className="inline-flex min-h-[50px] items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-500">
                {checkState?.checked
                  ? '点选下方部件修正标红项'
                  : '选齐声母、韵母、声调自动验证'}
              </div>
            )}
          </div>

          {/* Diagnostic Feedback Banner */}
          {diagnosticMessage && (
            <div
              role="status"
              className={`mt-3 flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold ${
                diagnosticMessage.tone === 'success'
                  ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                  : 'bg-rose-50 text-rose-900 border border-rose-200'
              }`}
            >
              {diagnosticMessage.tone === 'success' ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
              )}
              <span>{diagnosticMessage.text}</span>
            </div>
          )}
        </div>
      </div>

      {/* Selection Trays: Initials, Finals, and Visual Pitch Contour Tones */}
      <div className="forge-card rounded-3xl border-2 border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-700">
            点选下方部件，拼出 <span className="font-bold text-slate-900">声母 + 韵母 + 声调</span>
          </p>
          <button
            type="button"
            onClick={() => setShowFullChart((v) => !v)}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition cursor-pointer ${
              showFullChart
                ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                : 'border-stone-200 bg-stone-50 text-slate-700 hover:bg-stone-100'
            }`}
          >
            <Grid2X2 className="h-4 w-4" />
            <span>{showFullChart ? '精选对比' : '完整声韵表'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Initials Bank */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-indigo-700">
                1. 选择声母
              </span>
              {analyzed.initial === ZERO_INITIAL && (
                <span className="text-xs font-medium text-slate-500">
                  提示：∅ 表示零声母（y、w 不是声母）
                </span>
              )}
            </div>
            <div className="grid grid-cols-5 gap-2">
              {initialChoices.map((init) => {
                const isSelected = selectedInitial === init;
                const isWrongChecked =
                  isSelected && checkState?.checked && !checkState.initialOk;
                const isRightChecked =
                  isSelected && checkState?.checked && checkState.initialOk;

                return (
                  <button
                    key={init}
                    type="button"
                    onClick={() => handleSelectInitial(init)}
                    className={`forge-btn flex min-h-[54px] items-center justify-center rounded-xl border-2 border-b-4 font-mono text-lg font-black cursor-pointer ${
                      isRightChecked
                        ? 'border-emerald-700 bg-emerald-500 text-white shadow-sm'
                        : isWrongChecked
                        ? 'border-rose-700 bg-rose-500 text-white'
                        : isSelected
                        ? 'border-indigo-800 bg-indigo-600 text-white shadow-sm'
                        : 'border-slate-200 border-b-slate-300 bg-slate-50 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50'
                    }`}
                  >
                    {init === ZERO_INITIAL ? '∅' : init}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Finals Bank */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-amber-700">
                2. 选择韵母
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {finalChoices.map((fin) => {
                const isSelected = selectedFinal === fin;
                const isWrongChecked =
                  isSelected && checkState?.checked && !checkState.finalOk;
                const isRightChecked =
                  isSelected && checkState?.checked && checkState.finalOk;

                return (
                  <button
                    key={fin}
                    type="button"
                    onClick={() => handleSelectFinal(fin)}
                    className={`forge-btn flex min-h-[54px] items-center justify-center rounded-xl border-2 border-b-4 font-mono text-lg font-black cursor-pointer ${
                      isRightChecked
                        ? 'border-emerald-700 bg-emerald-500 text-white shadow-sm'
                        : isWrongChecked
                        ? 'border-rose-700 bg-rose-500 text-white'
                        : isSelected
                        ? 'border-amber-600 bg-amber-400 text-slate-950 shadow-sm'
                        : 'border-slate-200 border-b-slate-300 bg-slate-50 text-slate-800 hover:border-amber-300 hover:bg-amber-50'
                    }`}
                  >
                    {fin}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tone Pitch Contour Picker */}
        <div className="mt-5 border-t border-stone-100 pt-4">
          <span className="mb-2.5 block text-xs font-bold tracking-wider text-teal-700">
            3. 选择声调走势（含轻声）
          </span>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {toneChoices.map((tone) => {
              const isSelected = selectedTone === tone;
              const isWrongChecked =
                isSelected && checkState?.checked && !checkState.toneOk;
              const isRightChecked =
                isSelected && checkState?.checked && checkState.toneOk;
              const meta = TONE_META[tone];

              return (
                <button
                  key={tone}
                  type="button"
                  onClick={() => handleSelectTone(tone)}
                  className={`forge-btn flex min-h-[70px] items-center justify-between gap-1.5 rounded-2xl border-2 border-b-4 px-3 py-2.5 cursor-pointer ${
                    isRightChecked
                      ? 'border-emerald-700 bg-emerald-500 text-white shadow-sm'
                      : isWrongChecked
                      ? 'border-rose-700 bg-rose-500 text-white'
                      : isSelected
                      ? 'border-teal-800 bg-teal-600 text-white shadow-sm'
                      : 'border-slate-200 border-b-slate-300 bg-slate-50 text-slate-800 hover:border-teal-300 hover:bg-teal-50'
                  }`}
                >
                  <div className="flex flex-col items-start text-left">
                    <span className="text-sm font-extrabold">{meta.label}</span>
                    <span
                      className={`text-[11px] ${
                        isSelected ? 'text-white/85' : 'text-slate-500'
                      }`}
                    >
                      {meta.pitchDesc}
                    </span>
                  </div>
                  <ToneContourIcon tone={tone} active={isSelected} className="h-9 w-12 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
