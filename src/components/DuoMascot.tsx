import React from 'react';

export type MascotMood = 'idle' | 'happy' | 'excited' | 'encourage';

interface DuoMascotProps {
  mood?: MascotMood;
  size?: number;
  className?: string;
}

/**
 * Original Sunny Storybook Panda mascot ("团团") wearing a cozy coral adventurer scarf.
 * Warm, joyful, and uniquely designed for young Chinese learners!
 */
export const DuoMascot: React.FC<DuoMascotProps> = ({
  mood = 'idle',
  size = 64,
  className = '',
}) => {
  const isCelebrating = mood === 'happy' || mood === 'excited';
  const isEncourage = mood === 'encourage';

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center select-none ${
        isCelebrating ? 'duo-mascot-jump' : 'duo-mascot-idle'
      } ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" width={size} height={size} fill="none">
        {/* Floating storybook stars & heart when celebrating */}
        {isCelebrating && (
          <g>
            <path
              d="M12 16 L14.5 21.5 L20 24 L14.5 26.5 L12 32 L9.5 26.5 L4 24 L9.5 21.5 Z"
              fill="#FFB703"
            />
            <path
              d="M88 12 L90 16.5 L94.5 18.5 L90 20.5 L88 25 L86 20.5 L81.5 18.5 L86 16.5 Z"
              fill="#FF6B6B"
            />
            {mood === 'excited' && (
              <circle cx="88" cy="36" r="3.5" fill="#2EC4B6" />
            )}
          </g>
        )}

        {/* Round Panda Ears */}
        <circle cx="27" cy="24" r="11" fill="#3D2C2E" />
        <circle cx="73" cy="24" r="11" fill="#3D2C2E" />
        <circle cx="27" cy="24" r="5" fill="#5B4649" />
        <circle cx="73" cy="24" r="5" fill="#5B4649" />

        {/* Little Panda Arms (raised cheering when celebrating!) */}
        {isCelebrating ? (
          <>
            <ellipse
              cx="16"
              cy="62"
              rx="8.5"
              ry="14"
              transform="rotate(-48 16 62)"
              fill="#3D2C2E"
            />
            <ellipse
              cx="84"
              cy="62"
              rx="8.5"
              ry="14"
              transform="rotate(48 84 62)"
              fill="#3D2C2E"
            />
          </>
        ) : (
          <>
            <ellipse
              cx="21"
              cy="76"
              rx="8"
              ry="13"
              transform="rotate(24 21 76)"
              fill="#3D2C2E"
            />
            <ellipse
              cx="79"
              cy="76"
              rx="8"
              ry="13"
              transform="rotate(-24 79 76)"
              fill="#3D2C2E"
            />
          </>
        )}

        {/* Chubby Cream Panda Body */}
        <ellipse cx="50" cy="79" rx="25" ry="17" fill="#FFFDF9" stroke="#3D2C2E" strokeWidth="2.5" />

        {/* Cozy Coral-Red Adventurer Scarf */}
        <path
          d="M28 65 Q50 75 72 65 Q74 73 68 77 Q50 84 32 77 Q26 73 28 65 Z"
          fill="#FF6B6B"
          stroke="#E04F4F"
          strokeWidth="1.5"
        />
        {/* Little scarf tail fluttering */}
        <path
          d="M61 73 L70 86 Q64 90 58 86 L55 75 Z"
          fill="#FF8787"
          stroke="#E04F4F"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Golden star clasp on scarf */}
        <circle cx="50" cy="74" r="4" fill="#FFB703" />

        {/* Round Panda Head */}
        <ellipse
          cx="50"
          cy="46"
          rx="30"
          ry="25"
          fill="#FFFDF9"
          stroke="#3D2C2E"
          strokeWidth="2.6"
        />

        {/* Iconic Panda Eye Patches */}
        <ellipse
          cx="36.5"
          cy="45"
          rx="9.5"
          ry="8"
          transform="rotate(-16 36.5 45)"
          fill="#3D2C2E"
        />
        <ellipse
          cx="63.5"
          cy="45"
          rx="9.5"
          ry="8"
          transform="rotate(16 63.5 45)"
          fill="#3D2C2E"
        />

        {/* Expressive Eyes */}
        {isCelebrating ? (
          <>
            <path
              d="M32 45 Q36.5 40 41 45"
              stroke="#FFFDF9"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M59 45 Q63.5 40 68 45"
              stroke="#FFFDF9"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
          </>
        ) : (
          <>
            <circle cx={isEncourage ? 37.5 : 37} cy={isEncourage ? 46 : 44.5} r="3.6" fill="#FFFDF9" />
            <circle cx={isEncourage ? 62.5 : 63} cy={isEncourage ? 46 : 44.5} r="3.6" fill="#FFFDF9" />
            <circle cx="38.5" cy="43" r="1.4" fill="#FFB703" />
            <circle cx="64.5" cy="43" r="1.4" fill="#FFB703" />
          </>
        )}

        {/* Rosy Peach Cheeks */}
        <ellipse
          cx="26"
          cy="54"
          rx="5.5"
          ry="3.3"
          fill="#FF8C8C"
          fillOpacity={isCelebrating ? '0.65' : '0.42'}
        />
        <ellipse
          cx="74"
          cy="54"
          rx="5.5"
          ry="3.3"
          fill="#FF8C8C"
          fillOpacity={isCelebrating ? '0.65' : '0.42'}
        />

        {/* Cute Panda Nose & Smile */}
        <ellipse cx="50" cy="52" rx="4" ry="2.8" fill="#3D2C2E" />
        {isCelebrating ? (
          <path
            d="M44 56 Q50 63 56 56 Z"
            fill="#FF6B6B"
            stroke="#3D2C2E"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M44 56 Q47 59.5 50 56 Q53 59.5 56 56"
            stroke="#3D2C2E"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
        )}
      </svg>
    </div>
  );
};
