import React, { useEffect, useMemo, useState } from 'react';
import {
  Volume2,
  RotateCcw,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Layers,
  Sparkles,
} from 'lucide-react';
import { CharacterLayout, Deck, DeckEntry, MasteryMap, MistakeCategory, QuestTab } from '../types';
import { analyzeEntryPinyin, shuffleArray } from '../utils/pinyin';
import { speakChinese } from '../utils/speech';
import {
  playCelebrationFanfare,
  playCorrectChime,
  playTileTap,
  playWrongBuzz,
} from '../utils/soundEffects';
import { ConfettiSpark } from './ConfettiSpark';
import { TraditionalFormBadge } from './TraditionalFormBadge';
import { DuoMascot, MascotMood } from './DuoMascot';
import { LessonCompleteCard } from './LessonCompleteCard';

interface ComponentForgeProps {
  deck: Deck;
  mastery: MasteryMap;
  onRecordWriting: (char: string, isCorrect: boolean) => void;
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

interface TrayTile {
  id: string;
  glyph: string;
}

const LAYOUT_LABELS: Record<CharacterLayout, { en: string; zh: string; desc: string }> = {
  LR: { en: '左右', zh: '左右结构', desc: '放入左侧偏旁与右侧部件' },
  TB: { en: '上下', zh: '上下结构', desc: '叠放上部与下部构件' },
  ENC: { en: '包围', zh: '包围结构', desc: '放入外框与内部构件' },
  SINGLE: { en: '独体', zh: '独体结构', desc: '选出正确的完整字形' },
};

function shuffleTiles(items: TrayTile[], seedStr: string): TrayTile[] {
  const arr = [...items];
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = arr.length - 1; i > 0; i--) {
    hash ^= i * 31;
    hash = Math.imul(hash, 16777619);
    const j = Math.abs(hash) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const ComponentForge: React.FC<ComponentForgeProps> = ({
  deck,
  mastery,
  onRecordWriting,
  onRecordMistake,
  onStartBonusBatch,
}) => {
  const [shuffleEpoch, setShuffleEpoch] = useState(0);
  const [sessionCompleted, setSessionCompleted] = useState(false);

  const forgeEntries: DeckEntry[] = useMemo(() => {
    const multi = deck.entries.filter((e) => e.layout !== 'SINGLE' && e.components.length >= 2);
    const pool = multi.length > 0 ? multi : deck.entries;
    return shuffleArray(pool);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id, deck.entries, shuffleEpoch]);

  const [index, setIndex] = useState(0);
  const [slots, setSlots] = useState<Array<TrayTile | null>>([]);
  const [activeSlotIdx, setActiveSlotIdx] = useState<number>(0);
  const [slotVerdicts, setSlotVerdicts] = useState<Array<'ok' | 'err' | null>>([]);
  const [forgedSuccess, setForgedSuccess] = useState(false);
  const [hadMistake, setHadMistake] = useState(false);
  const [sparkTrigger, setSparkTrigger] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    setIndex(0);
    setSessionCompleted(false);
  }, [deck.id]);

  const entry = forgeEntries[index % forgeEntries.length];
  const analyzed = useMemo(
    () => analyzeEntryPinyin(entry.word, entry.char),
    [entry.word, entry.char]
  );

  const trayTiles: TrayTile[] = useMemo(() => {
    const raw: TrayTile[] = [
      ...entry.components.map((glyph, i) => ({ id: `comp-${i}-${glyph}`, glyph })),
      ...entry.distractors.map((glyph, i) => ({ id: `dist-${i}-${glyph}`, glyph })),
    ];
    return shuffleTiles(raw, `${deck.id}-${entry.char}-${index}`);
  }, [entry, deck.id, index]);

  useEffect(() => {
    setSlots(Array(entry.components.length).fill(null));
    setActiveSlotIdx(0);
    setSlotVerdicts(Array(entry.components.length).fill(null));
    setForgedSuccess(false);
    setHadMistake(false);
  }, [entry, index]);

  const placedTileIds = useMemo(
    () => new Set(slots.filter((s): s is TrayTile => s !== null).map((s) => s.id)),
    [slots]
  );

  const evaluateSlots = (candidateSlots: Array<TrayTile | null>) => {
    if (candidateSlots.some((s) => s === null)) {
      setSlotVerdicts(Array(entry.components.length).fill(null));
      return;
    }

    const verdicts = candidateSlots.map((tile, idx) =>
      tile && tile.glyph === entry.components[idx] ? ('ok' as const) : ('err' as const)
    );
    setSlotVerdicts(verdicts);

    const allRight = verdicts.every((v) => v === 'ok');
    if (allRight) {
      setForgedSuccess(true);
      setSparkTrigger((k) => k + 1);
      playCorrectChime(2);
      if (!hadMistake) {
        onRecordWriting(entry.char, true);
      }
      window.setTimeout(() => speakChinese(entry.word), 260);
    } else {
      playWrongBuzz();
      setShakeKey((k) => k + 1);
      onRecordMistake?.({
        char: entry.char,
        word: entry.word,
        targetPinyin: analyzed.marked,
        mode: 'forge',
        category: 'component_structure',
        expected: entry.components.join(' + '),
        actual: candidateSlots.map((s) => s?.glyph ?? '?').join(' + '),
      });
      if (!hadMistake) {
        onRecordWriting(entry.char, false);
        setHadMistake(true);
      }
      const firstWrong = verdicts.findIndex((v) => v === 'err');
      if (firstWrong >= 0) setActiveSlotIdx(firstWrong);
    }
  };

  const placeTileInSlot = (tile: TrayTile, targetSlot: number) => {
    if (forgedSuccess) return;
    playTileTap();

    const nextSlots = [...slots];
    const existingIdx = nextSlots.findIndex((s) => s?.id === tile.id);
    if (existingIdx >= 0) {
      nextSlots[existingIdx] = null;
    }

    nextSlots[targetSlot] = tile;
    setSlots(nextSlots);

    const nextEmpty = nextSlots.findIndex((s) => s === null);
    if (nextEmpty >= 0) {
      setActiveSlotIdx(nextEmpty);
      setSlotVerdicts(Array(entry.components.length).fill(null));
    } else {
      evaluateSlots(nextSlots);
    }
  };

  const handleTrayTileTap = (tile: TrayTile) => {
    if (forgedSuccess) return;

    const existingIdx = slots.findIndex((s) => s?.id === tile.id);
    if (existingIdx >= 0) {
      playTileTap();
      const next = [...slots];
      next[existingIdx] = null;
      setSlots(next);
      setActiveSlotIdx(existingIdx);
      setSlotVerdicts(Array(entry.components.length).fill(null));
      return;
    }

    const targetIdx =
      slots[activeSlotIdx] === null || slotVerdicts[activeSlotIdx] === 'err'
        ? activeSlotIdx
        : slots.findIndex((s) => s === null);

    const resolvedSlot = targetIdx >= 0 ? targetIdx : activeSlotIdx;
    placeTileInSlot(tile, resolvedSlot);
  };

  const handleSlotTap = (slotIdx: number) => {
    if (forgedSuccess) return;
    playTileTap();
    if (slots[slotIdx] !== null) {
      const next = [...slots];
      next[slotIdx] = null;
      setSlots(next);
      setSlotVerdicts(Array(entry.components.length).fill(null));
    }
    setActiveSlotIdx(slotIdx);
  };

  const handleResetSlots = () => {
    if (forgedSuccess) return;
    playTileTap();
    setSlots(Array(entry.components.length).fill(null));
    setSlotVerdicts(Array(entry.components.length).fill(null));
    setActiveSlotIdx(0);
  };

  const handleNext = () => {
    playTileTap();
    if (index + 1 >= forgeEntries.length) {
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
  };

  const renderSlotButton = (slotIdx: number, label: string, extraClasses = '') => {
    const tile = slots[slotIdx];
    const verdict = slotVerdicts[slotIdx];
    const isFocused = activeSlotIdx === slotIdx && !forgedSuccess;

    return (
      <div
        key={slotIdx}
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          handleSlotTap(slotIdx);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleSlotTap(slotIdx);
          }
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const tileId = e.dataTransfer.getData('text/plain');
          const found = trayTiles.find((t) => t.id === tileId);
          if (found) placeTileInSlot(found, slotIdx);
        }}
        aria-label={label}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 transition select-none cursor-pointer ${extraClasses} ${
          verdict === 'ok'
            ? 'border-[#2EC4B6] bg-[#D4F6F2] text-[#147A70]'
            : verdict === 'err'
            ? 'border-[#FF6B6B] bg-[#FFE8E8] text-[#E04F4F]'
            : isFocused
            ? 'border-[#9B72CF] bg-[#F4EEFF] text-[#674099] ring-2 ring-[#DFCEF5]'
            : tile
            ? 'border-[#F0E3D0] bg-white text-[#3D2C2E]'
            : 'border-dashed border-[#d4d4d4] bg-[#FFF8EB] text-[#A39294] hover:border-[#9B72CF]'
        }`}
      >
        {tile ? (
          <>
            <span className="hanzi-serif text-5xl font-medium leading-none sm:text-6xl">
              {tile.glyph}
            </span>
            {verdict === 'err' && (
              <span className="mt-1 text-[11px] font-black text-[#E04F4F]">点击更换</span>
            )}
          </>
        ) : (
          <span className="px-2 text-center text-xs font-black tracking-wide">
            {label}
          </span>
        )}
      </div>
    );
  };

  const wordChars = Array.from(analyzed.word);
  const layoutMeta = LAYOUT_LABELS[entry.layout];
  const writingScore = mastery[entry.char]?.writingScore ?? 0;
  const progressPercent = Math.min(
    100,
    Math.round((((index % forgeEntries.length) + (forgedSuccess ? 1 : 0)) / forgeEntries.length) * 100)
  );
  const mascotMood: MascotMood = forgedSuccess
    ? 'happy'
    : slotVerdicts.includes('err')
    ? 'encourage'
    : 'idle';
  const isLastItem = index + 1 >= forgeEntries.length;

  if (sessionCompleted) {
    return (
      <LessonCompleteCard
        sparkTrigger={sparkTrigger}
        title="🎉 哇塞！太棒啦！你完成了今天的拼字任务！"
        subtitle={`一共成功拼出了 ${forgeEntries.length} 个汉字结构，小手真灵巧！`}
        stats={[
          { label: '拼出汉字', value: `${forgeEntries.length} 字`, accent: 'green' },
          { label: '获得经验', value: `+${forgeEntries.length * 25} XP`, accent: 'gold' },
        ]}
        buttonLabel="复习本组"
        onRestart={handleRestartSession}
        secondaryButtonLabel={onStartBonusBatch ? '加练一组新字' : undefined}
        onSecondaryAction={onStartBonusBatch}
      />
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <ConfettiSpark triggerKey={sparkTrigger} label="+25 XP · 拼字成功！" />

      {/* Duolingo Progress Bar */}
      <div className="duo-card flex items-center gap-3 rounded-3xl px-4 py-3">
        <span className="shrink-0 text-xs font-black text-[#7D6B6E]">
          图纸 {(index % forgeEntries.length) + 1} / {forgeEntries.length}
        </span>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-[#F0E3D0]">
          <div
            className="duo-progress-bar h-full rounded-full bg-[#9B72CF]"
            style={{ width: `${Math.max(6, progressPercent)}%` }}
          />
        </div>
        <div className="hidden items-center gap-1.5 sm:flex">
          <span className="text-[11px] font-extrabold text-[#A39294]">结构掌握度</span>
          <div className="h-2.5 w-16 overflow-hidden rounded-full bg-[#F0E3D0]">
            <div
              className="h-full rounded-full bg-[#FFB703] transition-all duration-300"
              style={{ width: `${writingScore}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Card: Context Word with Target Blanked Out + Audio */}
        <div
          className={`duo-card flex flex-col justify-between rounded-3xl p-5 transition-colors lg:col-span-5 ${
            forgedSuccess ? 'duo-celebrate-bounce !border-[#2EC4B6] !bg-[#EEFCF9]' : ''
          }`}
        >
          <div className="flex items-center gap-3">
            <DuoMascot mood={mascotMood} size={54} />
            <div className="flex-1 rounded-2xl border-2 border-[#F0E3D0] bg-[#FFF8EB] px-3.5 py-2 text-xs font-extrabold text-[#5C4749]">
              {forgedSuccess ? (
                <span className="text-[#1E9B8F]">太棒了！成功拼出「{entry.char}」！</span>
              ) : (
                <span>听发音，把偏旁拼成完整的汉字吧！</span>
              )}
            </div>
          </div>

          {/* Blanked Context Word */}
          <div className="my-5 flex items-center justify-center gap-4">
            {wordChars.map((ch, idx) => {
              const isTarget = idx === analyzed.charIndex;
              return (
                <div
                  key={`${ch}-${idx}`}
                  className={`flex flex-col items-center rounded-3xl px-5 py-3.5 transition ${
                    isTarget
                      ? forgedSuccess
                        ? 'border-2 border-[#2EC4B6] bg-[#D4F6F2]'
                        : 'border-2 border-dashed border-[#9B72CF] bg-[#F4EEFF]'
                      : 'border-2 border-transparent bg-[#FFF8EB]'
                  }`}
                >
                  <span
                    className={`mb-1.5 h-6 font-mono text-base font-black ${
                      isTarget ? 'text-[#8E44AD]' : 'text-[#A39294]'
                    }`}
                  >
                    {analyzed.wordPinyins[idx]}
                  </span>
                  {isTarget && !forgedSuccess ? (
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-3xl font-black text-[#9B72CF] shadow-inner sm:h-[72px] sm:w-[72px]">
                      ?
                    </div>
                  ) : (
                    <>
                      <span
                        className={`hanzi-serif select-none text-6xl font-medium leading-none sm:text-7xl ${
                          isTarget ? 'text-[#147A70]' : 'text-[#7D6B6E]'
                        }`}
                      >
                        {ch}
                      </span>
                      {isTarget && forgedSuccess && (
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

          <button
            type="button"
            onClick={() => speakChinese(entry.word)}
            className="duo-btn inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-b-4 border-[#3282B8] bg-[#4EA8DE] px-5 py-3 text-base font-black text-white hover:bg-[#3E99D1] cursor-pointer"
          >
            <Volume2 className="h-5 w-5" />
            <span>听词识字</span>
          </button>
        </div>

        {/* Right Card: Structural Layout Frame + Component Tray */}
        <div className="duo-card flex flex-col justify-between rounded-3xl p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4EEFF] border-2 border-[#DFCEF5] px-3 py-1 text-xs font-black text-[#8E44AD]">
                <Layers className="h-4 w-4" />
                {layoutMeta.zh}
              </span>
              <span className="text-xs font-bold text-[#7D6B6E]">{layoutMeta.desc}</span>
            </div>

            {!forgedSuccess && (
              <button
                type="button"
                onClick={handleResetSlots}
                className="duo-btn inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#F0E3D0] border-b-[#DECBB0] bg-white px-3.5 text-xs font-black text-[#7D6B6E] hover:bg-[#FFF8EB] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置
              </button>
            )}
          </div>

          {/* Interactive Layout Mold */}
          <div className="my-4 flex flex-col items-center justify-center">
            {forgedSuccess ? (
              <div className="duo-celebrate-bounce flex flex-col items-center gap-3 py-2">
                <div className="relative flex h-48 w-48 items-center justify-center rounded-3xl border-2 border-[#2EC4B6] bg-[#D4F6F2]/65">
                  <span className="hanzi-serif text-8xl text-[#3D2C2E]">{entry.char}</span>
                  <span className="absolute right-3 bottom-2.5 rounded-full bg-[#2EC4B6] px-2.5 py-0.5 text-xs font-black text-white">
                    {entry.components.join(' + ')}
                  </span>
                </div>
              </div>
            ) : (
              <div
                key={`mold-${shakeKey}`}
                className={`relative flex h-56 w-64 items-center justify-center rounded-3xl border-2 border-[#F0E3D0] bg-[#FFF8EB] p-3 ${
                  slotVerdicts.includes('err') ? 'duo-shake' : ''
                }`}
              >
                {entry.layout === 'LR' && (
                  <div className="grid h-full w-full grid-cols-12 gap-2.5">
                    {renderSlotButton(0, '左部', 'col-span-5 h-full min-h-[64px]')}
                    {renderSlotButton(1, '右部', 'col-span-7 h-full min-h-[64px]')}
                  </div>
                )}

                {entry.layout === 'TB' && (
                  <div className="grid h-full w-full grid-rows-12 gap-2.5">
                    {renderSlotButton(0, '上部', 'row-span-5 w-full min-h-[64px]')}
                    {renderSlotButton(1, '下部', 'row-span-7 w-full min-h-[64px]')}
                  </div>
                )}

                {entry.layout === 'ENC' && (
                  <div className="flex h-full w-full flex-col gap-2 rounded-2xl border-2 border-[#DFCEF5] bg-white p-2.5">
                    {renderSlotButton(0, '外框 / 包围部', 'w-full min-h-[76px] flex-1')}
                    <div className="flex flex-1 justify-end pl-6">
                      {renderSlotButton(1, '内部构件', 'w-full min-h-[76px] h-full')}
                    </div>
                  </div>
                )}

                {entry.layout === 'SINGLE' && (
                  <div className="h-full w-full">
                    {renderSlotButton(0, '独体字', 'h-full w-full')}
                  </div>
                )}
              </div>
            )}

            {/* Status / Error / Next Action */}
            {slotVerdicts.includes('err') && !forgedSuccess && (
              <div
                role="status"
                className="duo-slide-up mt-3 flex items-center gap-2 rounded-2xl border-2 border-[#FF6B6B] bg-[#FFE8E8] px-4 py-2 text-xs font-black text-[#B83333]"
              >
                <XCircle className="h-4 w-4 shrink-0 text-[#FF6B6B]" />
                <span>有部件放错位置啦！点击或拖拽正确偏旁到红框里试试。</span>
              </div>
            )}

            {forgedSuccess && (
              <div className="duo-slide-up mt-3 flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#2EC4B6] bg-[#D4F6F2] p-3.5">
                <div className="flex items-center gap-2 text-sm font-black text-[#147A70]">
                  <CheckCircle2 className="h-5 w-5 text-[#2EC4B6]" />
                  <span>
                    成功拼出 “{entry.word}” 的「{entry.char}」！
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFB703] px-2 py-0.5 text-xs font-black text-[#4A2E00]">
                    <Sparkles className="h-3 w-3" />
                    +25 XP
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleNext}
                  className="duo-btn inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-b-4 border-[#1E9B8F] bg-[#2EC4B6] px-6 py-2 text-base font-black text-white hover:bg-[#25b3a6] cursor-pointer"
                >
                  <span>{isLastItem ? '完成任务 🎉' : '继续'}</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            )}
          </div>

          {/* Mixed Component & Distractor Tray */}
          <div className="border-t-2 border-[#F2E7D6] pt-4">
            <span className="mb-2.5 block text-xs font-black tracking-wide text-[#7D6B6E]">
              偏旁构件盘（点击或拖拽放入模具）
            </span>
            <div className="flex flex-wrap justify-center gap-2.5">
              {trayTiles.map((tile) => {
                const isPlaced = placedTileIds.has(tile.id);
                return (
                  <button
                    key={tile.id}
                    type="button"
                    draggable={!forgedSuccess}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', tile.id);
                    }}
                    onClick={() => handleTrayTileTap(tile)}
                    disabled={forgedSuccess}
                    className={`duo-btn hanzi-serif flex min-h-[66px] min-w-[66px] items-center justify-center rounded-2xl border-2 border-b-4 px-4 text-4xl font-medium select-none cursor-pointer ${
                      isPlaced
                        ? 'border-[#DFCEF5] bg-[#F4EEFF] text-[#7B52B0] opacity-55'
                        : 'border-[#F0E3D0] border-b-[#DECBB0] bg-white text-[#3D2C2E] hover:border-[#9B72CF] hover:bg-[#F4EEFF]'
                    }`}
                  >
                    {tile.glyph}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
