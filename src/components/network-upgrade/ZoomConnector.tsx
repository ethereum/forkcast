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

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const mixBox = (a: Box, b: Box, t: number): Box => ({
  left: mix(a.left, b.left, t),
  top: mix(a.top, b.top, t),
  right: mix(a.right, b.right, t),
  bottom: mix(a.bottom, b.bottom, t),
  radius: mix(a.radius, b.radius, t),
});

const sameBox = (a: Box, b: Box) =>
  a.left === b.left && a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.radius === b.radius;

const sameFrustum = (a: Frustum | null, b: Frustum) =>
  !!a && a.width === b.width && a.height === b.height && sameBox(a.source, b.source) && sameBox(a.target, b.target);

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** How long the lines take to slide from one source to the next, in ms. */
const SLIDE_MS = 350;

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
 *
 * The target can be below the source or above it.
 *
 * Where the source can change, pass a `sourceKey` that changes with it: the lines slide
 * from the old source to the new one.
 */
export const ZoomConnector: React.FC<{ children: React.ReactNode; className?: string; sourceKey?: string }> = ({
  children,
  className = '',
  sourceKey,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [frustum, setFrustum] = useState<Frustum | null>(null);
  /** The source box as last drawn, which is where a slide to a new source starts. */
  const drawnSource = useRef<Box | null>(null);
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

    const slideFrom = prefersReducedMotion() ? null : drawnSource.current;
    let slideStart: number | null = null;
    let frame = 0;
    const measure = (now: number) => {
      frame = 0;
      const source = wrapper.querySelector<HTMLElement>('[data-zoom-source]');
      const target = wrapper.querySelector<HTMLElement>('[data-zoom-target]');
      const visible = (el: HTMLElement | null): el is HTMLElement => !!el && el.getClientRects().length > 0;
      if (!visible(source) || !visible(target)) {
        drawnSource.current = null;
        setFrustum(null);
        return;
      }
      const box = wrapper.getBoundingClientRect();
      slideStart ??= now;
      const progress = slideFrom ? Math.min((now - slideStart) / SLIDE_MS, 1) : 1;
      const settled = boxOf(source, box);
      const from = slideFrom && progress < 1 ? mixBox(slideFrom, settled, easeOut(progress)) : settled;
      drawnSource.current = from;
      const next = { source: from, target: boxOf(target, box), width: box.width, height: box.height };
      setFrustum(prev => (sameFrustum(prev, next) ? prev : next));
      if (progress < 1) schedule();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(wrapper);
    window.addEventListener('resize', schedule);
    // A sticky source or target moves within the wrapper as the page scrolls.
    window.addEventListener('scroll', schedule, { passive: true });
    document.fonts?.ready.then(schedule);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule);
    };
  }, [sourceKey]);

  // Start the draw a frame after the lines first mount, so the transition has a start.
  useEffect(() => {
    if (!frustum || drawn) return;
    const frame = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(frame);
  }, [frustum, drawn]);

  // The gradients run from the source's far edge to the edge of the target facing it.
  const upward = !!frustum && frustum.source.top > frustum.target.top;
  const farY = frustum ? (upward ? frustum.source.bottom : frustum.source.top) : 0;
  const nearY = frustum ? (upward ? frustum.target.bottom : frustum.target.top) : 0;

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
              y1={farY}
              x2="0"
              y2={nearY}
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
                y1={farY}
                x2="0"
                y2={nearY}
              >
                <stop offset="0%" stopColor="currentColor" stopOpacity={far} />
                <stop offset="100%" stopColor="currentColor" stopOpacity={near} />
              </linearGradient>
            ))}
            <clipPath id={revealId}>
              <rect
                x={-frustum.width}
                y={upward ? 0 : farY}
                width={frustum.width * 3}
                height={upward ? farY : frustum.height - farY}
                className={`${upward ? 'origin-bottom' : 'origin-top'} [transform-box:fill-box] transition-transform duration-700 ease-out motion-reduce:transition-none`}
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
                        upward ? ([0, 1, floorId] as const) : ([3, 2, floorId] as const),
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
