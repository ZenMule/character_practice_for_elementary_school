import React, { useEffect, useState } from 'react';

interface ConfettiSparkProps {
  triggerKey: number;
  label?: string;
  intense?: boolean;
}

interface Particle {
  id: number;
  dx: number;
  dy: number;
  color: string;
  size: number;
  rotate: number;
  shape: 'rect' | 'circle' | 'star' | 'ribbon';
  delay: number;
  duration: number;
}

const STORYBOOK_COLORS = [
  '#FF6B6B', // Coral Strawberry
  '#FFB703', // Honey Sunflower
  '#2EC4B6', // Mint Lagoon
  '#4EA8DE', // Sky Blue
  '#FF8C42', // Warm Peach
  '#9B72CF', // Soft Lavender
  '#FF9EBB', // Cotton Candy Pink
];

const SHAPES: Particle['shape'][] = ['star', 'rect', 'circle', 'ribbon'];

/**
 * Engaging Duolingo-style celebration burst with expanding glow ring,
 * multi-shape confetti & golden stars, and a bouncy floating XP/praise pill.
 */
export const ConfettiSpark: React.FC<ConfettiSparkProps> = ({
  triggerKey,
  label,
  intense = false,
}) => {
  const [particles, setParticles] = useState<Particle[]>([]);
  const [showBurst, setShowBurst] = useState(false);

  useEffect(() => {
    if (!triggerKey) return;

    const count = intense ? 52 : 36;
    const generated: Particle[] = Array.from({ length: count }, (_, idx) => {
      const baseAngle = (idx / count) * Math.PI * 2;
      const jitter = ((idx * 37) % 10) * 0.035 - 0.17;
      const angle = baseAngle + jitter;
      const minRadius = intense ? 110 : 85;
      const spread = intense ? 150 : 120;
      const distance = minRadius + ((idx * 53) % spread);

      return {
        id: idx,
        dx: Math.cos(angle) * distance,
        dy: Math.sin(angle) * distance - (intense ? 56 : 42),
        color: STORYBOOK_COLORS[idx % STORYBOOK_COLORS.length],
        size: 9 + (idx % 4) * 3.5,
        rotate: ((idx * 97) % 540) - 270,
        shape: SHAPES[idx % SHAPES.length],
        delay: (idx % 5) * 28,
        duration: 920 + (idx % 4) * 140,
      };
    });

    setParticles(generated);
    setShowBurst(true);

    const timer = window.setTimeout(() => {
      setParticles([]);
      setShowBurst(false);
    }, 1450);

    return () => window.clearTimeout(timer);
  }, [triggerKey, intense]);

  if (!showBurst && particles.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      <div className="relative h-4 w-4">
        {/* Expanding luminous coral & honey shockwave rings */}
        <span
          key={`ring-1-${triggerKey}`}
          className="duo-shockwave-ring absolute left-1/2 top-1/2 h-28 w-28 rounded-full border-[5px] border-[#2EC4B6]"
        />
        <span
          key={`ring-2-${triggerKey}`}
          className="duo-shockwave-ring absolute left-1/2 top-1/2 h-20 w-20 rounded-full border-4 border-[#FFB703]"
          style={{ animationDelay: '70ms' }}
        />

        {/* Floating XP / Praise celebration badge */}
        {label && (
          <div
            key={`xp-${triggerKey}`}
            className="duo-xp-float absolute left-1/2 top-0 z-20 flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-[#D99300] bg-[#FFB703] px-5 py-2 text-lg font-black text-[#4A2E00] shadow-lg"
          >
            <span>🌟</span>
            <span>{label}</span>
          </div>
        )}

        {/* Multi-shape confetti & golden star particles */}
        {particles.map((p) => {
          const style = {
            '--spark-x': `${p.dx}px`,
            '--spark-y': `${p.dy}px`,
            '--spark-rot': `${p.rotate}deg`,
            '--spark-delay': `${p.delay}ms`,
            '--spark-dur': `${p.duration}ms`,
          } as React.CSSProperties;

          if (p.shape === 'star') {
            return (
              <svg
                key={`${triggerKey}-${p.id}`}
                viewBox="0 0 24 24"
                width={p.size + 4}
                height={p.size + 4}
                className="duo-confetti-particle absolute left-0 top-0"
                style={style}
              >
                <path
                  d="M12 2 L14.8 9.2 L22 12 L14.8 14.8 L12 22 L9.2 14.8 L2 12 L9.2 9.2 Z"
                  fill={p.color}
                />
              </svg>
            );
          }

          if (p.shape === 'circle') {
            return (
              <span
                key={`${triggerKey}-${p.id}`}
                className="duo-confetti-particle absolute left-0 top-0 rounded-full"
                style={{
                  ...style,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  backgroundColor: p.color,
                }}
              />
            );
          }

          if (p.shape === 'ribbon') {
            return (
              <span
                key={`${triggerKey}-${p.id}`}
                className="duo-confetti-particle absolute left-0 top-0 rounded-full"
                style={{
                  ...style,
                  width: `${p.size * 1.45}px`,
                  height: `${Math.max(5, p.size * 0.45)}px`,
                  backgroundColor: p.color,
                }}
              />
            );
          }

          return (
            <span
              key={`${triggerKey}-${p.id}`}
              className="duo-confetti-particle absolute left-0 top-0 rounded-[3px]"
              style={{
                ...style,
                width: `${p.size}px`,
                height: `${p.size * 0.72}px`,
                backgroundColor: p.color,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};
