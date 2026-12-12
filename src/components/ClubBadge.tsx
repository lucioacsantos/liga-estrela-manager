import React, { useId } from 'react';
import { BadgeShape, JerseyPattern } from '../types/game';

interface ClubBadgeProps {
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  pattern: JerseyPattern;
  badgeShape: BadgeShape;
  size?: number;
  className?: string;
}

export const ClubBadge: React.FC<ClubBadgeProps> = React.memo(
  ({ shortName, primaryColor, secondaryColor, accentColor, pattern, badgeShape, size = 44, className = '' }) => {
    const uid = useId().replace(/:/g, '');

    const shapePath =
      badgeShape === 'circle'
        ? 'M 50 6 A 44 44 0 1 1 49.9 6 Z'
        : badgeShape === 'diamond'
          ? 'M 50 5 L 93 50 L 50 95 L 7 50 Z'
          : badgeShape === 'crest'
            ? 'M 14 10 L 50 5 L 86 10 L 86 55 C 86 78, 66 90, 50 95 C 34 90, 14 78, 14 55 Z'
            : 'M 14 12 L 86 12 L 84 56 C 82 76, 65 89, 50 95 C 35 89, 18 76, 16 56 Z';

    return (
      <svg width={size} height={size} viewBox="0 0 100 100" className={`shrink-0 select-none ${className}`}>
        <defs>
          <clipPath id={`badge_clip_${uid}`}>
            <path d={shapePath} />
          </clipPath>
        </defs>
        <g clipPath={`url(#badge_clip_${uid})`}>
          <rect x="0" y="0" width="100" height="100" fill={primaryColor} />
          {pattern === 'stripes' && (
            <>
              <rect x="22" y="0" width="14" height="100" fill={secondaryColor} />
              <rect x="64" y="0" width="14" height="100" fill={secondaryColor} />
            </>
          )}
          {pattern === 'hoops' && (
            <>
              <rect x="0" y="25" width="100" height="16" fill={secondaryColor} />
              <rect x="0" y="60" width="100" height="16" fill={secondaryColor} />
            </>
          )}
          {pattern === 'sash' && <polygon points="0,10 24,0 100,82 76,96" fill={secondaryColor} />}
          {pattern === 'half' && <rect x="50" y="0" width="50" height="100" fill={secondaryColor} />}
          {/* Gloss */}
          <polygon points="0,0 100,0 0,68" fill="#ffffff" opacity="0.12" />
          {/* Center ribbon */}
          <rect x="8" y="37" width="84" height="26" fill="rgba(9,13,22,0.82)" />
          <line x1="8" y1="37" x2="92" y2="37" stroke={accentColor} strokeWidth="2.5" />
          <line x1="8" y1="63" x2="92" y2="63" stroke={accentColor} strokeWidth="2.5" />
        </g>
        <path d={shapePath} fill="none" stroke={accentColor} strokeWidth="4.5" strokeLinejoin="round" />
        <text
          x="50"
          y="55.5"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="20"
          fontWeight="800"
          fontFamily="'Chakra Petch', sans-serif"
          letterSpacing="1"
        >
          {shortName}
        </text>
      </svg>
    );
  }
);
