import React from 'react';

interface ToneContourIconProps {
  tone: 1 | 2 | 3 | 4 | 5;
  className?: string;
  active?: boolean;
}

export const TONE_META: Record<
  1 | 2 | 3 | 4 | 5,
  { label: string; zhLabel: string; mark: string; pitchDesc: string }
> = {
  1: { label: '一声', zhLabel: '一声 · 平', mark: 'ˉ', pitchDesc: '高平调' },
  2: { label: '二声', zhLabel: '二声 · 扬', mark: 'ˊ', pitchDesc: '上扬调' },
  3: { label: '三声', zhLabel: '三声 · 拐弯', mark: 'ˇ', pitchDesc: '先降后升' },
  4: { label: '四声', zhLabel: '四声 · 降', mark: 'ˋ', pitchDesc: '全降调' },
  5: { label: '轻声', zhLabel: '轻声', mark: '·', pitchDesc: '轻而短' },
};

/**
 * Renders an intuitive visual pitch contour diagram (5-level pitch grid + contour stroke)
 * representing Mandarin Tone 1 (flat 55), Tone 2 (rising 35), Tone 3 (dipping 214), Tone 4 (falling 51).
 */
export const ToneContourIcon: React.FC<ToneContourIconProps> = ({
  tone,
  className = 'w-16 h-10',
  active = false,
}) => {
  const strokeColor = active ? 'currentColor' : 'currentColor';

  return (
    <svg
      viewBox="0 0 64 40"
      fill="none"
      className={className}
      aria-label={TONE_META[tone].pitchDesc}
    >
      {/* Subtle pitch reference guide lines (High, Mid, Low) */}
      <line
        x1="8"
        y1="8"
        x2="56"
        y2="8"
        stroke="currentColor"
        strokeOpacity="0.16"
        strokeWidth="1.25"
        strokeDasharray="2 3"
      />
      <line
        x1="8"
        y1="20"
        x2="56"
        y2="20"
        stroke="currentColor"
        strokeOpacity="0.12"
        strokeWidth="1.25"
        strokeDasharray="2 3"
      />
      <line
        x1="8"
        y1="32"
        x2="56"
        y2="32"
        stroke="currentColor"
        strokeOpacity="0.16"
        strokeWidth="1.25"
        strokeDasharray="2 3"
      />

      {tone === 1 && (
        <>
          <path
            d="M11 10 L51 10"
            stroke={strokeColor}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M46 5.5 L53 10 L46 14.5"
            stroke={strokeColor}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {tone === 2 && (
        <>
          <path
            d="M12 29 Q30 22 51 9"
            stroke={strokeColor}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M44 8 L52.5 8.5 L49.5 16.5"
            stroke={strokeColor}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {tone === 3 && (
        <>
          <path
            d="M11 17 L28 32 L51 12"
            stroke={strokeColor}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M44 11.5 L52 11.5 L49.5 19"
            stroke={strokeColor}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {tone === 4 && (
        <>
          <path
            d="M12 8 L51 31"
            stroke={strokeColor}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M49 23.5 L52.5 31.5 L44 31.5"
            stroke={strokeColor}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {tone === 5 && (
        <circle cx="32" cy="20" r="5.5" fill={strokeColor} />
      )}
    </svg>
  );
};
