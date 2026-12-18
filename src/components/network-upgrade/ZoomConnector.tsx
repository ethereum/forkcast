import React, { useEffect, useId, useRef, useState } from 'react';

type Point = [number, number];

/** A rounded box in the wrapper's coordinates. */
interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  radius: number;
}

interface Frustum {
  source: Box;
  target: Box;
  width: number;
  height: number;
}

const boxOf = (el: HTMLElement, wrapper: DOMRect): Box => {
  const r = el.getBoundingClientRect();
  return {
    left: r.left - wrapper.left,
    top: r.top - wrapper.top,
    right: r.right - wrapper.left,
    bottom: r.bottom - wrapper.top,
    radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0,
  };
};

/**
 * A box's corners, clockwise from top-left, pulled in along the diagonal to where a
 * rounded corner's curve actually is (r·(1 − 1/√2) from the bounding corner), so the
 * lines meet the border rather than stopping short of it.
 */
const cornersOf = ({ left, top, right, bottom, radius }: Box): Point[] => {
  const inset = radius * (1 - Math.SQRT1_2);
  return [
    [left + inset, top + inset],
    [right - inset, top + inset],
    [right - inset, bottom - inset],
    [left + inset, bottom - inset],
  ];
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Projects the element marked `data-zoom-source` onto the one marked `data-zoom-target`,
 * both somewhere inside `children`, as faint lines joining their matching corners: a
 * frustum that makes the target read as the source brought up close. Its faces are
 * washed in, the side walls darker than the floor between them, so it reads as a
 * volume opening toward the reader. The lines and faces run
 * behind `children`, so both elements need opaque backgrounds to hide the stretches that
 * pass behind them. Nothing is drawn while either is missing or hidden.
 */
export const ZoomConnector: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [frustum, setFrustum] = useState<Frustum | null>(null);
  // Lines reveal downward from the source once, on the first measurement.
  const [drawn, setDrawn] = useState(prefersReducedMotion);
  // useId's colons are awkward inside url(#…), so keep only safe characters.
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradientId = `zoom-gradient-${id}`;
  const wallId = `zoom-wall-${id}`;
  const floorId = `zoom-floor-${id}`;
  const revealId = `zoom-reveal-${id}`;

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    let frame = 0;
    const measure = () => {
      frame = 0;
      const source = wrapper.querySelector<HTMLElement>('[data-zoom-source]');
      const target = wrapper.querySelector<HTMLElement>('[data-zoom-target]');
      const visible = (el: HTMLElement | null): el is HTMLElement => !!el && el.getClientRects().length > 0;
      if (!visible(source) || !visible(target)) {
        setFrustum(null);
        return;
      }
      const box = wrapper.getBoundingClientRect();
      setFrustum({ source: boxOf(source, box), target: boxOf(target, box), width: box.width, height: box.height });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(wrapper);
    window.addEventListener('resize', schedule);
    document.fonts?.ready.then(schedule);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, []);

  // Start the draw a frame after the lines first mount, so the transition has a start.
  useEffect(() => {
    if (!frustum || drawn) return;
    const frame = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(frame);
  }, [frustum, drawn]);

  return (
    <div ref={wrapperRef} className={`group/zoom relative ${className}`}>
      {frustum && (
        <svg
          aria-hidden="true"
          // A touch firmer while the source is pointed at, tying it to what it opens into.
          className="absolute inset-0 pointer-events-none overflow-visible text-purple-300 dark:text-purple-500 opacity-80 transition-opacity duration-300 group-has-[[data-zoom-source]:hover]/zoom:opacity-100"
          width={frustum.width}
          height={frustum.height}
        >
          {/* Faint near the source, firmer near the target, as nearer things are: it keeps
              the stretch that crosses the strip from competing with it. */}
          <defs>
            <linearGradient
              id={gradientId}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1={frustum.source.top}
              x2="0"
              y2={frustum.target.top}
            >
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.1" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.5" />
            </linearGradient>
            {(
              [
                [wallId, 0.02, 0.16],
                [floorId, 0.01, 0.07],
              ] as const
            ).map(([gid, far, near]) => (
              <linearGradient
                key={gid}
                id={gid}
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1={frustum.source.top}
                x2="0"
                y2={frustum.target.top}
              >
                <stop offset="0%" stopColor="currentColor" stopOpacity={far} />
                <stop offset="100%" stopColor="currentColor" stopOpacity={near} />
              </linearGradient>
            ))}
            <clipPath id={revealId}>
              <rect
                x={-frustum.width}
                y={frustum.source.top}
                width={frustum.width * 3}
                height={frustum.height - frustum.source.top}
                className="origin-top [transform-box:fill-box] transition-transform duration-700 ease-out motion-reduce:transition-none"
                style={{ transform: drawn ? 'scaleY(1)' : 'scaleY(0)' }}
              />
            </clipPath>
          </defs>
          <g clipPath={`url(#${revealId})`}>
            {(() => {
              const from = cornersOf(frustum.source);
              const to = cornersOf(frustum.target);
              return (
                <>
                  {/* Faces between neighbouring corner lines: left wall, floor, right wall.
                      Quieter on a light page, where the same tint shows more. */}
                  <g className="opacity-60 dark:opacity-100">
                    {(
                      [
                        [0, 3, wallId],
                        [3, 2, floorId],
                        [2, 1, wallId],
                      ] as const
                    ).map(([a, b, fill]) => (
                      <polygon key={`${a}${b}`} points={[from[a], from[b], to[b], to[a]].join(' ')} fill={`url(#${fill})`} />
                    ))}
                  </g>
                  {from.map((point, i) => (
                    <line
                      key={i}
                      x1={point[0]}
                      y1={point[1]}
                      x2={to[i][0]}
                      y2={to[i][1]}
                      stroke={`url(#${gradientId})`}
                      strokeWidth={1}
                    />
                  ))}
                </>
              );
            })()}
          </g>
        </svg>
      )}
      {/* Above the lines, so the source and target hide the stretches behind them. */}
      <div className="relative">{children}</div>
    </div>
  );
};
