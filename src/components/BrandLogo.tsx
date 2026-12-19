import { useId } from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
  mono?: boolean;
}

/**
 * Craft Lab B1 Brand Mark (64×64u Master Grid)
 * - 45° diagonal axis with +1.5u/-1.5u optical centroid compensation
 * - Uniform 4u stroke = 4u true transparent <mask> cutout gap
 * - Works on any light, dark, or translucent surface without color bleed
 */
export function BrandLogo({ size = 24, className, mono = false }: BrandLogoProps) {
  const maskId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect width="64" height="64" fill="#ffffff" />
          <circle cx="43.5" cy="20.5" r="10" fill="#000000" />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        <rect
          x="23.5"
          y="8.5"
          width="32"
          height="32"
          rx="7"
          stroke={mono ? 'currentColor' : 'var(--cl-text-faint, #A1A1AA)'}
          strokeWidth="4"
          strokeOpacity={mono ? 0.48 : 0.85}
        />
        <rect
          x="9.5"
          y="18.5"
          width="36"
          height="36"
          rx="9"
          fill={mono ? 'currentColor' : 'var(--cl-text, #141416)'}
        />
      </g>
      <circle
        cx="43.5"
        cy="20.5"
        r="6"
        fill={mono ? 'currentColor' : 'var(--cl-accent, #52778b)'}
      />
    </svg>
  );
}
