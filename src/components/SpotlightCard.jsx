import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { SPRING_PHYSICS } from '../data/switchconvoData';

/**
 * macOS Sequoia frosted glass surface with mouse-tracking radial specular highlight.
 */
export default function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(10, 132, 255, 0.16)',
  hoverLift = true,
  ...props
}) {
  const cardRef = useRef(null);
  const [coords, setCoords] = useState({ x: 0, y: 0, active: false });

  const handleMouseMove = (e) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true
    });
  };

  const handleMouseLeave = () => {
    setCoords((prev) => ({ ...prev, active: false }));
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      whileHover={hoverLift ? { y: -3 } : undefined}
      transition={SPRING_PHYSICS}
      className={`relative overflow-hidden rounded-3xl bg-white/[0.06] backdrop-blur-2xl border border-white/15 border-t-white/25 shadow-[0_20px_50px_rgba(0,0,0,0.5)] ${className}`}
      {...props}
    >
      {/* Mouse-tracking radial specular sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: coords.active ? 1 : 0,
          background: `radial-gradient(420px circle at ${coords.x}px ${coords.y}px, ${spotlightColor}, transparent 70%)`
        }}
      />
      {/* Top specular inner hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
      />
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}
