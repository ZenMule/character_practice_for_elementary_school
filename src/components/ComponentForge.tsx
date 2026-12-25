import React, { useEffect, useMemo, useState } from 'react';
import { Volume2, RotateCcw, ArrowRight, CheckCircle2, AlertCircle, Layers } from 'lucide-react';
import { CharacterLayout, Deck, DeckEntry, MasteryMap } from '../types';
import { analyzeEntryPinyin, shuffleArray } from '../utils/pinyin';
import { speakChinese } from '../utils/speech';
import { ConfettiSpark } from './ConfettiSpark';
import { TraditionalFormBadge } from './TraditionalFormBadge';

interface ComponentForgeProps {
  deck: Deck;
  mastery: MasteryMap;
  onRecordWriting: (char: string, isCorrect: boolean) => void;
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
}) => {
  // Prioritize multi-component LR / TB / ENC entries when available, in randomized order per visit
  const forgeEntries: DeckEntry[] = useMemo(() => {
    const multi = deck.entries.filter((e) => e.layout !== 'SINGLE' && e.components.length >= 2);
    const pool = multi.length > 0 ? multi : deck.entries;
    return shuffleArray(pool);
  }, [deck.id, deck.entries]);

  const [index, setIndex] = useState(0);
  const [slots, setSlots] = useState<Array<TrayTile | null>>([]);
  const [activeSlotIdx, setActiveSlotIdx] = useState<number>(0);
  const [slotVerdicts, setSlotVerdicts] = useState<Array<'ok' | 'err' | null>>([]);
  const [forgedSuccess, setForgedSuccess] = useState(false);
  const [hadMistake, setHadMistake] = useState(false);
  const [sparkTrigger, setSparkTrigger] = useState(0);

  useEffect(() => {
    setIndex(0);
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
      if (!hadMistake) {
        onRecordWriting(entry.char, true);
      }
      speakChinese(entry.word);
    } else {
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

    const nextSlots = [...slots];
    // If this tile is already in another slot, clear that slot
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

    // If already placed, tapping it in tray removes it from its slot
    const existingIdx = slots.findIndex((s) => s?.id === tile.id);
    if (existingIdx >= 0) {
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
    if (slots[slotIdx] !== null) {
      // Remove tile from slot and focus it
      const next = [...slots];
      next[slotIdx] = null;
      setSlots(next);
      setSlotVerdicts(Array(entry.components.length).fill(null));
    }
    setActiveSlotIdx(slotIdx);
  };

  const handleResetSlots = () => {
    if (forgedSuccess) return;
    setSlots(Array(entry.components.length).fill(null));
    setSlotVerdicts(Array(entry.components.length).fill(null));
    setActiveSlotIdx(0);
  };

  const handleNext = () => {
    setIndex((prev) => (prev + 1) % forgeEntries.length);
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
            ? 'border-emerald-500 bg-emerald-50 text-emerald-950 shadow-xs'
            : verdict === 'err'
            ? 'border-rose-500 bg-rose-50 text-rose-900'
            : isFocused
            ? 'border-amber-500 bg-amber-50/80 text-slate-900 ring-2 ring-amber-200'
            : tile
            ? 'border-stone-300 bg-white text-slate-900'
            : 'border-dashed border-stone-300 bg-stone-50/80 text-slate-400 hover:border-amber-300'
        }`}
      >
        {tile ? (
          <>
            <span className="hanzi-serif text-5xl font-medium leading-none sm:text-6xl">
              {tile.glyph}
            </span>
            {verdict === 'err' && (
              <span className="mt-1 text-[11px] font-bold text-rose-600">点击更换</span>
            )}
          </>
        ) : (
          <span className="px-2 text-center text-xs font-bold uppercase tracking-wider">
            {label}
          </span>
        )}
      </div>
    );
  };

  const wordChars = Array.from(analyzed.word);
  const layoutMeta = LAYOUT_LABELS[entry.layout];
  const writingScore = mastery[entry.char]?.writingScore ?? 0;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <ConfettiSpark triggerKey={sparkTrigger} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Card: Context Word with Target Blanked Out + Audio */}
        <div className="forge-card flex flex-col justify-between rounded-3xl border-2 border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-slate-600">
              图纸 {(index % forgeEntries.length) + 1} / {forgeEntries.length}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">结构掌握度</span>
              <div className="h-2.5 w-20 overflow-hidden rounded-full bg-stone-200">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all duration-300"
                  style={{ width: `${writingScore}%` }}
                />
              </div>
            </div>
          </div>

          {/* Blanked Context Word */}
          <div className="my-5 flex items-center justify-center gap-4">
            {wordChars.map((ch, idx) => {
              const isTarget = idx === analyzed.charIndex;
              return (
                <div
                  key={`${ch}-${idx}`}
                  className={`flex flex-col items-center rounded-2xl px-5 py-3.5 transition ${
                    isTarget
                      ? forgedSuccess
                        ? 'border-2 border-emerald-500 bg-emerald-50 shadow-sm'
                        : 'border-2 border-dashed border-amber-400 bg-amber-50/60'
                      : 'border border-stone-200 bg-stone-50'
                  }`}
                >
                  <span
                    className={`mb-1.5 h-6 text-base font-bold ${
                      isTarget ? 'text-amber-700' : 'text-slate-500'
                    }`}
                  >
                    {analyzed.wordPinyins[idx]}
                  </span>
                  {isTarget && !forgedSuccess ? (
                    <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-white/90 text-3xl font-extrabold text-amber-500 shadow-inner sm:h-[72px] sm:w-[72px]">
                      ?
                    </div>
                  ) : (
                    <>
                      <span
                        className={`hanzi-serif select-none text-6xl font-medium leading-none sm:text-7xl ${
                          isTarget ? 'text-emerald-900' : 'text-slate-700'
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
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl bg-slate-900 px-5 py-3 text-base font-semibold text-white shadow-sm transition active:scale-[0.98] hover:bg-slate-800 cursor-pointer"
          >
            <Volume2 className="h-5 w-5 text-amber-300" />
            <span>听词识字</span>
          </button>
        </div>

        {/* Right Card: Structural Layout Frame + Component Tray */}
        <div className="forge-card flex flex-col justify-between rounded-3xl border-2 border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-extrabold text-amber-900">
                <Layers className="h-4 w-4" />
                {layoutMeta.zh}
              </span>
              <span className="text-xs font-medium text-slate-500">{layoutMeta.desc}</span>
            </div>

            {!forgedSuccess && (
              <button
                type="button"
                onClick={handleResetSlots}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-stone-200 px-3.5 text-xs font-semibold text-slate-600 transition hover:bg-stone-100 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                重置模具
              </button>
            )}
          </div>

          {/* Interactive Layout Mold */}
          <div className="my-4 flex flex-col items-center justify-center">
            {forgedSuccess ? (
              <div className="flex flex-col items-center gap-3 py-2">
                <div className="relative flex h-48 w-48 items-center justify-center rounded-3xl border-2 border-emerald-500 bg-emerald-50/60 shadow-sm">
                  <span className="hanzi-serif text-8xl text-slate-900">{entry.char}</span>
                  <span className="absolute right-3 bottom-2.5 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                    {entry.components.join(' + ')}
                  </span>
                </div>
              </div>
            ) : (
              <div className="relative flex h-56 w-64 items-center justify-center rounded-3xl border-2 border-stone-200 bg-stone-100/80 p-3 shadow-inner">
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
                  <div className="flex h-full w-full flex-col gap-2 rounded-2xl border-2 border-amber-300/70 bg-white/60 p-2.5">
                    {renderSlotButton(
                      0,
                      '外框 / 包围部',
                      'w-full min-h-[76px] flex-1'
                    )}
                    <div className="flex flex-1 justify-end pl-6">
                      {renderSlotButton(
                        1,
                        '内部构件',
                        'w-full min-h-[76px] h-full'
                      )}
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
                className="mt-3 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>
                  有部件放错位置啦！点击或拖拽正确偏旁到红框里试试。
                </span>
              </div>
            )}

            {forgedSuccess && (
              <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                <div className="flex items-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-900">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>
                    成功拼出 “{entry.word}” 的「{entry.char}」！
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-2.5 text-base font-extrabold text-white shadow-sm transition active:scale-95 hover:bg-emerald-700 cursor-pointer"
                >
                  <span>下一字</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            )}
          </div>

          {/* Mixed Component & Distractor Tray */}
          <div className="border-t border-stone-100 pt-4">
            <span className="mb-2.5 block text-xs font-bold tracking-wider text-slate-500">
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
                    className={`forge-btn hanzi-serif flex min-h-[66px] min-w-[66px] items-center justify-center rounded-2xl border-2 border-b-4 px-4 text-4xl font-medium select-none cursor-pointer ${
                      isPlaced
                        ? 'border-amber-300 bg-amber-50/50 text-amber-700 opacity-55'
                        : 'border-slate-300 border-b-slate-400 bg-slate-50 text-slate-900 shadow-2xs hover:border-amber-400 hover:bg-amber-50'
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
