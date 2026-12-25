import React from 'react';
import { getTraditionalCharInContext } from '../utils/traditional';

interface TraditionalFormBadgeProps {
  word: string;
  char: string;
  charIndex?: number;
  hidden?: boolean;
  className?: string;
}

/**
 * Displays the Traditional Chinese (繁体) form of a learning character cleanly.
 * Highlights distinctly when the Traditional form differs from Simplified.
 */
export const TraditionalFormBadge: React.FC<TraditionalFormBadgeProps> = ({
  word,
  char,
  charIndex,
  hidden = false,
  className = '',
}) => {
  if (hidden) return null;

  const { char: tradChar, differs } = getTraditionalCharInContext(word, char, charIndex);

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
        differs
          ? 'border-amber-300 bg-amber-50 text-amber-900'
          : 'border-stone-200 bg-stone-50 text-slate-500'
      } ${className}`}
      title={differs ? `繁体字：${tradChar}（与简体不同）` : `繁体字：${tradChar}（与简体相同）`}
    >
      <span className="opacity-75">繁</span>
      <span className="hanzi-serif text-sm font-semibold leading-none">{tradChar}</span>
      {!differs && <span className="text-[10px] font-medium opacity-75">同</span>}
    </span>
  );
};
