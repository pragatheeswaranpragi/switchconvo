import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { SPRING_PHYSICS } from '../data/switchconvoData';

/**
 * macOS Sequoia Light frosted glass surface with mouse-tracking radial specular highlight.
 */
export default function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(0, 122, 255, 0.10)',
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
      className={`relative overflow-hidden rounded-3xl bg-white/75 backdrop-blur-2xl border border-black/[0.08] border-t-white shadow-[0_20px_50px_rgba(15,23,42,0.08),0_2px_8px_rgba(15,23,42,0.04)] ${className}`}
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
      {/* Top crisp white inner specular highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent"
      />
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}
