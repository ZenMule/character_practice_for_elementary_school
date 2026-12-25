import React, { useEffect, useState } from 'react';

interface ConfettiSparkProps {
  triggerKey: number;
}

interface Particle {
  id: number;
  dx: number;
  dy: number;
  color: string;
  size: number;
  rotate: number;
}

const SPARK_COLORS = ['#f59e0b', '#10b981', '#6366f1', '#f43f5e', '#eab308', '#14b8a6'];

/**
 * Gentle, distraction-free radial spark burst for celebrating forged characters & dojo completions.
 */
export const ConfettiSpark: React.FC<ConfettiSparkProps> = ({ triggerKey }) => {
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    if (!triggerKey) return;
    const count = 22;
    const generated: Particle[] = Array.from({ length: count }, (_, idx) => {
      const angle = (idx / count) * Math.PI * 2 + (idx % 3) * 0.15;
      const distance = 65 + (idx % 4) * 28;
      return {
        id: idx,
        dx: Math.cos(angle) * distance,
        dy: Math.sin(angle) * distance - 16,
        color: SPARK_COLORS[idx % SPARK_COLORS.length],
        size: 7 + (idx % 3) * 3,
        rotate: (idx * 47) % 360,
      };
    });
    setParticles(generated);
    const timer = window.setTimeout(() => setParticles([]), 950);
    return () => window.clearTimeout(timer);
  }, [triggerKey]);

  if (particles.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      <div className="relative h-2 w-2">
        {particles.map((p) => (
          <span
            key={`${triggerKey}-${p.id}`}
            className="forge-spark-particle absolute left-0 top-0 rounded-sm"
            style={
              {
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                '--spark-x': `${p.dx}px`,
                '--spark-y': `${p.dy}px`,
                '--spark-rot': `${p.rotate}deg`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
};
