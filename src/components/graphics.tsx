import { cn } from '@/lib/utils'

/** The Portage mark — a geometric pine in a rounded square. */
export function PineMark({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={cn('shrink-0', className)} aria-hidden>
      <rect width="64" height="64" rx="16" className="fill-pine" />
      <path
        d="M32 10 L43 26 H37 L46 39 H39 L48 52 H16 L25 39 H18 L27 26 H21 Z"
        className="fill-bg"
      />
      <rect x="29.5" y="48" width="5" height="8" rx="1.5" className="fill-bg" />
    </svg>
  )
}

/**
 * Hand-drawn topographic contours — the app's signature texture.
 * Renders in currentColor; parent sets color + opacity.
 */
export function TopoLines({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 520 360"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={cn('pointer-events-none absolute', className)}
      aria-hidden
    >
      <g stroke="currentColor" strokeWidth="1.1">
        <path d="M-20 300 C 80 250, 120 320, 230 285 S 420 320, 540 270" />
        <path d="M-20 260 C 70 215, 140 280, 250 246 S 410 280, 540 232" />
        <path d="M-20 222 C 60 184, 160 240, 268 208 S 400 242, 540 196" />
        <path d="M40 186 C 110 156, 200 204, 290 176 S 410 204, 520 166" />
        <path d="M90 152 C 150 128, 230 168, 305 146 S 410 168, 500 138" />
        <path d="M140 120 C 190 102, 255 134, 318 116 S 405 134, 475 112" />
        <path d="M185 92 C 225 78, 278 102, 330 88 S 398 102, 452 86" />
        <path d="M225 66 C 255 56, 298 74, 340 64 S 390 74, 430 62" />
        <ellipse cx="330" cy="44" rx="52" ry="14" />
        <ellipse cx="330" cy="44" rx="24" ry="6.5" />
      </g>
    </svg>
  )
}

/** Calm-water line art for empty states. variant picks the scene. */
export function EmptyArt({
  variant,
  className,
}: {
  variant: 'canoe' | 'cabin' | 'campfire' | 'binoculars'
  className?: string
}) {
  const common = 'stroke-current'
  return (
    <svg viewBox="0 0 200 120" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={cn('text-faint', className)} aria-hidden>
      {variant === 'canoe' && (
        <g className={common}>
          <path d="M30 62 C 55 76 145 76 170 62 C 160 78 130 86 100 86 C 70 86 40 78 30 62 Z" />
          <path d="M58 70 L 66 50 M 66 50 L 60 46 M 66 50 L 72 46" />
          <path d="M14 96 H 70 M 84 96 H 132 M 146 96 H 186" opacity="0.6" />
          <path d="M28 106 H 86 M 100 106 H 172" opacity="0.35" />
          <path d="M134 38 a 6 6 0 1 1 0.1 0 M 144 24 a 3.4 3.4 0 1 1 0.1 0" opacity="0.7" />
        </g>
      )}
      {variant === 'cabin' && (
        <g className={common}>
          <path d="M100 22 L 152 58 H 48 Z" />
          <path d="M56 58 V 96 H 144 V 58" />
          <path d="M88 96 V 72 H 112 V 96" />
          <path d="M124 38 V 26 H 134 V 45" />
          <path d="M20 96 H 180" opacity="0.5" />
          <path d="M64 74 H 76 M 124 74 H 136" opacity="0.7" />
        </g>
      )}
      {variant === 'campfire' && (
        <g className={common}>
          <path d="M100 30 C 88 44 86 52 92 62 C 80 58 76 50 78 42 C 68 56 70 72 84 80 C 78 70 84 64 90 60 C 88 70 94 76 100 78 C 114 72 120 58 112 44 C 110 52 106 56 102 58 C 108 48 106 38 100 30 Z" />
          <path d="M64 92 L 136 78 M 64 78 L 136 92" />
          <path d="M30 104 H 170" opacity="0.45" />
        </g>
      )}
      {variant === 'binoculars' && (
        <g className={common}>
          <circle cx="74" cy="72" r="22" />
          <circle cx="126" cy="72" r="22" />
          <path d="M96 66 H 104 M 96 78 H 104" />
          <path d="M66 50 L 60 34 H 88 L 84 50 M 134 50 L 140 34 H 112 L 116 50" />
          <path d="M30 104 H 170" opacity="0.45" />
        </g>
      )}
    </svg>
  )
}
