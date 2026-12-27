import React from 'react';
import { RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { DuoMascot } from './DuoMascot';
import { ConfettiSpark } from './ConfettiSpark';

interface LessonStat {
  label: string;
  value: string;
  accent?: 'green' | 'gold' | 'blue' | 'orange';
}

interface LessonCompleteCardProps {
  sparkTrigger: number;
  title?: string;
  subtitle: string;
  stats?: LessonStat[];
  children?: React.ReactNode;
  buttonLabel?: string;
  onRestart: () => void;
  secondaryButtonLabel?: string;
  onSecondaryAction?: () => void;
}

const ACCENT_STYLES: Record<NonNullable<LessonStat['accent']>, string> = {
  green: 'border-[#2EC4B6] bg-[#E6FAF7] text-[#147A70]',
  gold: 'border-[#FFB703] bg-[#FFF8DB] text-[#7A4E00]',
  blue: 'border-[#4EA8DE] bg-[#EAF6FF] text-[#256EA1]',
  orange: 'border-[#FF8C42] bg-[#FFF3E8] text-[#B85414]',
};

/**
 * Cheerful Sunny Storybook celebration card when a child finishes today's list.
 */
export const LessonCompleteCard: React.FC<LessonCompleteCardProps> = ({
  sparkTrigger,
  title = '🎉 哇塞！太棒啦！你完成了今天的全部任务！',
  subtitle,
  stats = [],
  children,
  buttonLabel = '再来一轮',
  onRestart,
  secondaryButtonLabel,
  onSecondaryAction,
}) => {
  return (
    <div className="duo-card duo-celebrate-bounce mx-auto flex w-full max-w-3xl flex-col items-center rounded-[32px] !border-[#FFB703] bg-white p-7 text-center sm:p-10">
      <ConfettiSpark triggerKey={sparkTrigger} label="🏆 全部通关！" intense />

      <div className="relative mb-3 flex items-center justify-center">
        <div className="absolute -top-3 -right-4 flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#D99300] bg-[#FFB703] text-[#4A2E00] shadow-md">
          <Trophy className="h-6 w-6" />
        </div>
        <DuoMascot mood="excited" size={114} />
      </div>

      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF6D6] px-4 py-1 text-sm font-black text-[#B86E00]">
        <Sparkles className="h-4 w-4 text-[#FFB703]" />
        今日小红花大满贯
      </span>

      <h2 className="mt-3 text-2xl font-black leading-snug text-[#FF6B6B] sm:text-3xl">
        {title}
      </h2>

      <p className="mt-2 max-w-lg text-base font-extrabold text-[#6E595C]">
        {subtitle}
      </p>

      {stats.length > 0 && (
        <div className="mt-6 grid w-full max-w-lg grid-cols-2 gap-3 sm:grid-cols-3">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 px-4 py-3 ${
                ACCENT_STYLES[stat.accent ?? 'gold']
              }`}
            >
              <span className="text-2xl font-black">{stat.value}</span>
              <span className="mt-0.5 text-xs font-extrabold opacity-80">
                {stat.label}
              </span>
            </div>
          ))}
        </div>
      )}

      {children && <div className="mt-6 w-full">{children}</div>}

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onRestart}
          className="duo-btn duo-next-pulse inline-flex min-h-[60px] items-center gap-2.5 rounded-3xl border-2 border-b-[5px] border-[#1E9B8F] bg-[#2EC4B6] px-9 py-3.5 text-xl font-black text-white hover:bg-[#26b5a8] cursor-pointer"
        >
          <RotateCcw className="h-6 w-6 stroke-[2.8]" />
          <span>{buttonLabel}</span>
        </button>

        {secondaryButtonLabel && onSecondaryAction && (
          <button
            type="button"
            onClick={onSecondaryAction}
            className="duo-btn inline-flex min-h-[60px] items-center gap-2 rounded-3xl border-2 border-b-[5px] border-[#E04F4F] bg-[#FF6B6B] px-7 py-3.5 text-lg font-black text-white hover:bg-[#f25d5d] cursor-pointer"
          >
            <Sparkles className="h-5 w-5" />
            <span>{secondaryButtonLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
};
