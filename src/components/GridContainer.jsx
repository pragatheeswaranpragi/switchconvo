import React from 'react';

/**
 * Wide macOS editorial grid:
 * - 10 of 12 columns on standard laptops (lg) for generous breathing room
 * - 8 of 12 columns on wide displays (2xl, max 1680px -> ~1080px content)
 */
export default function GridContainer({ children, className = '' }) {
  return (
    <div className="mx-auto w-full max-w-[1680px] px-5 sm:px-8">
      <div className="grid grid-cols-12">
        <div
          className={`col-span-12 lg:col-start-2 lg:col-span-10 2xl:col-start-3 2xl:col-span-8 ${className}`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
