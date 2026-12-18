import React from 'react';

/**
 * Enterprise 1200px container aligned cleanly across all viewports.
 */
export default function GridContainer({ children, className = '' }) {
  return (
    <div className={`mx-auto w-full max-w-[1200px] px-5 sm:px-8 lg:px-10 ${className}`}>
      {children}
    </div>
  );
}
