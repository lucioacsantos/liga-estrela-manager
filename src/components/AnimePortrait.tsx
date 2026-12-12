import React, { useId } from 'react';
import { AnimeAppearance, JerseyPattern, PlayerRarity } from '../types/game';

interface AnimePortraitProps {
  appearance: AnimeAppearance;
  size?: number;
  primaryColor?: string;
  secondaryColor?: string;
  pattern?: JerseyPattern;
  rarity?: PlayerRarity;
  roleVariant?: 'player' | 'referee' | 'coach';
  className?: string;
}

function darkenHex(hex: string, factor = 0.22): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - factor)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - factor)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export const AnimePortrait: React.FC<AnimePortraitProps> = React.memo(
  ({
    appearance,
    size = 72,
    primaryColor = '#1d4ed8',
    secondaryColor = '#f8fafc',
    pattern = 'solid',
    rarity = 'COMMON',
    roleVariant = 'player',
    className = '',
  }) => {
    const uid = useId().replace(/:/g, '');
    const skinShadow = darkenHex(appearance.skinTone, 0.16);
    const hairDark = darkenHex(appearance.hairColor, 0.28);
    const eyeRightColor = appearance.eyeColorRight || appearance.eyeColor;

    const bgGrad =
      rarity === 'LEGEND'
        ? ['#451a03', '#b45309', '#f59e0b']
        : rarity === 'ELITE'
          ? ['#1e1b4b', '#4338ca', '#38bdf8']
          : rarity === 'RARE'
            ? ['#064e3b', '#047857', '#34d399']
            : ['#0f172a', '#1e293b', '#334155'];

    const jerseyMain = roleVariant === 'referee' ? '#18181b' : roleVariant === 'coach' ? '#1e293b' : primaryColor;
    const jerseySec = roleVariant === 'referee' ? '#facc15' : roleVariant === 'coach' ? '#e2e8f0' : secondaryColor;

    const renderBackHair = () => {
      const c = appearance.hairColor;
      const d = hairDark;
      switch (appearance.hairStyle) {
        case 'long_flowing':
          return (
            <g>
              <path d="M22 45 C14 70, 16 105, 22 120 L98 120 C104 105, 106 70, 98 45 Z" fill={d} stroke="#0f172a" strokeWidth="2.2" />
              <path d="M26 48 C20 75, 22 104, 28 118 L92 118 C98 104, 100 75, 94 48 Z" fill={c} />
            </g>
          );
        case 'ponytail':
          return (
            <g>
              <path d="M72 28 C98 20, 112 48, 102 88 C94 74, 90 54, 76 42 Z" fill={d} stroke="#0f172a" strokeWidth="2.2" />
              <path d="M74 32 C94 26, 104 48, 97 78 C91 66, 87 48, 76 40 Z" fill={c} />
              <circle cx="80" cy="36" r="5" fill={appearance.accessoryColor} stroke="#0f172a" strokeWidth="1.5" />
            </g>
          );
        case 'afro':
          return (
            <circle cx="60" cy="46" r="42" fill={c} stroke="#0f172a" strokeWidth="2.5" />
          );
        case 'wild_mane':
          return (
            <path
              d="M16 74 L8 56 L20 46 L12 28 L30 24 L36 8 L54 18 L66 6 L78 20 L96 14 L92 32 L110 38 L98 54 L110 72 L94 82 L88 100 L32 100 L26 82 Z"
              fill={d}
              stroke="#0f172a"
              strokeWidth="2.2"
            />
          );
        case 'dreadlocks':
          return (
            <g fill={d} stroke="#0f172a" strokeWidth="1.8">
              <rect x="20" y="42" width="10" height="58" rx="5" />
              <rect x="28" y="48" width="9" height="56" rx="4" />
              <rect x="90" y="42" width="10" height="58" rx="5" />
              <rect x="83" y="48" width="9" height="56" rx="4" />
            </g>
          );
        case 'bob':
          return (
            <path d="M22 44 C18 68, 22 86, 30 92 L90 92 C98 86, 102 68, 98 44 Z" fill={d} stroke="#0f172a" strokeWidth="2.2" />
          );
        default:
          return (
            <path d="M26 42 C24 60, 26 76, 32 82 L88 82 C94 76, 96 60, 94 42 Z" fill={d} />
          );
      }
    };

    const renderFrontHair = () => {
      const c = appearance.hairColor;
      const hi = appearance.hairHighlight;
      switch (appearance.hairStyle) {
        case 'spiky':
          return (
            <g>
              <path
                d="M24 56 L16 34 L31 32 L26 12 L46 22 L58 6 L70 20 L88 10 L86 30 L104 32 L96 56 L88 44 L78 55 L68 42 L58 56 L48 42 L38 55 L31 44 Z"
                fill={c}
                stroke="#0f172a"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path d="M36 30 L56 16 L66 28 L82 22" fill="none" stroke={hi} strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
            </g>
          );
        case 'twin_spike':
          return (
            <g>
              <path
                d="M24 54 L12 24 L34 28 L44 10 L60 24 L76 10 L86 28 L108 24 L96 54 L86 43 L74 58 L60 40 L46 58 L34 43 Z"
                fill={c}
                stroke="#0f172a"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path d="M26 30 L44 20 M76 20 L94 30" stroke={hi} strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
            </g>
          );
        case 'messy_shonen':
          return (
            <g>
              <path
                d="M22 58 C18 36, 28 16, 60 14 C92 16, 102 36, 98 58 L90 48 L82 60 L74 44 L63 59 L55 44 L44 58 L36 45 L28 56 Z"
                fill={c}
                stroke="#0f172a"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path d="M36 28 Q60 18 84 28" fill="none" stroke={hi} strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
            </g>
          );
        case 'swept':
          return (
            <g>
              <path
                d="M24 58 C20 30, 38 14, 66 15 C92 16, 102 34, 96 58 C88 46, 78 44, 62 50 C48 56, 36 52, 24 58 Z"
                fill={c}
                stroke="#0f172a"
                strokeWidth="2.2"
              />
              <path d="M34 32 Q62 20 88 34" fill="none" stroke={hi} strokeWidth="2.4" strokeLinecap="round" opacity="0.75" />
            </g>
          );
        case 'mohawk':
          return (
            <g>
              <path d="M46 46 L44 10 L60 4 L76 10 L74 46 L60 42 Z" fill={c} stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round" />
              <path d="M52 24 L60 12 L68 24" fill="none" stroke={hi} strokeWidth="2.5" strokeLinecap="round" />
            </g>
          );
        case 'buzz':
          return (
            <path
              d="M28 50 C28 24, 42 18, 60 18 C78 18, 92 24, 92 50 C82 38, 70 36, 60 36 C50 36, 38 38, 28 50 Z"
              fill={c}
              stroke="#0f172a"
              strokeWidth="2"
            />
          );
        case 'afro':
          return (
            <g>
              <path
                d="M24 52 C28 36, 44 30, 60 30 C76 30, 92 36, 96 52 C88 42, 74 38, 60 38 C46 38, 32 42, 24 52 Z"
                fill={c}
              />
              <path d="M38 22 Q60 12 82 22" fill="none" stroke={hi} strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
            </g>
          );
        case 'pompadour':
          return (
            <g>
              <path
                d="M26 52 C24 30, 32 10, 64 8 C92 8, 102 24, 94 52 C84 38, 72 34, 60 36 C46 38, 34 40, 26 52 Z"
                fill={c}
                stroke="#0f172a"
                strokeWidth="2.2"
              />
              <path d="M40 20 Q66 12 86 24" fill="none" stroke={hi} strokeWidth="3" strokeLinecap="round" opacity="0.8" />
            </g>
          );
        case 'curtain':
          return (
            <g>
              <path
                d="M24 62 C20 34, 34 14, 60 14 C86 14, 100 34, 96 62 L86 48 C80 38, 68 38, 60 52 C52 38, 40 38, 34 48 Z"
                fill={c}
                stroke="#0f172a"
                strokeWidth="2.2"
              />
              <path d="M34 32 Q46 24 56 30 M64 30 Q74 24 86 32" fill="none" stroke={hi} strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
            </g>
          );
        case 'slick_back':
          return (
            <g>
              <path
                d="M26 52 C24 24, 40 14, 60 14 C80 14, 96 24, 94 52 C86 38, 74 34, 60 35 C46 34, 34 38, 26 52 Z"
                fill={c}
                stroke="#0f172a"
                strokeWidth="2.2"
              />
              <path d="M38 24 L46 30 M56 20 L60 29 M74 24 L68 30" stroke={hi} strokeWidth="2" strokeLinecap="round" opacity="0.7" />
            </g>
          );
        case 'flat_top':
          return (
            <g>
              <path d="M28 50 L28 18 L92 18 L92 50 L84 38 L36 38 Z" fill={c} stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round" />
              <line x1="34" y1="24" x2="86" y2="24" stroke={hi} strokeWidth="2.4" opacity="0.65" />
            </g>
          );
        case 'wild_mane':
          return (
            <g>
              <path
                d="M22 60 L14 34 L34 26 L44 12 L60 22 L76 12 L86 26 L106 34 L98 60 L86 46 L72 58 L60 44 L48 58 L34 46 Z"
                fill={c}
                stroke="#0f172a"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path d="M34 32 L58 24 L84 32" fill="none" stroke={hi} strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
            </g>
          );
        case 'long_flowing':
        case 'bob':
        case 'ponytail':
        case 'dreadlocks':
        case 'side_part':
        case 'undercut':
        default:
          return (
            <g>
              <path
                d="M24 56 C22 28, 36 14, 60 14 C84 14, 98 28, 96 56 L88 45 L76 54 L66 42 L50 54 L36 44 Z"
                fill={c}
                stroke="#0f172a"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path d="M34 30 Q60 20 86 30" fill="none" stroke={hi} strokeWidth="2.3" strokeLinecap="round" opacity="0.75" />
            </g>
          );
      }
    };

    const renderEyes = () => {
      const style = appearance.eyeStyle;
      const eyeH = style === 'narrow' ? 7 : style === 'wide' || style === 'sparkle' ? 12 : 9.5;
      const slant = style === 'fierce' || style === 'determined' ? 2.5 : style === 'calm' ? -0.5 : 0;
      const browTilt =
        appearance.expression === 'fierce' || appearance.expression === 'intense'
          ? 4.2
          : appearance.expression === 'determined'
            ? 2.8
            : appearance.expression === 'happy'
              ? -1.5
              : 0.6;

      return (
        <g>
          {/* Left eye */}
          <g transform={`translate(45, 62)`}>
            <ellipse cx="0" cy="0" rx="8.5" ry={eyeH * 0.62} fill="#ffffff" />
            <ellipse cx="0.6" cy="0.4" rx="5.2" ry={eyeH * 0.56} fill={appearance.eyeColor} />
            <circle cx="0.8" cy="0.6" r="2.5" fill="#0f172a" />
            <circle cx="-1.6" cy="-1.8" r="1.9" fill="#ffffff" />
            {style === 'sparkle' && <circle cx="2.2" cy="1.8" r="1.1" fill="#ffffff" />}
            {/* Upper lash */}
            <path
              d={`M -9 ${-eyeH * 0.35 - slant} Q 0 ${-eyeH * 0.85} 9 ${-eyeH * 0.3 + slant}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="2.7"
              strokeLinecap="round"
            />
            {/* Brow */}
            <path
              d={`M -9 ${-10 - browTilt * 0.5} Q 0 ${-12} 9 ${-9 + browTilt}`}
              fill="none"
              stroke={appearance.hairColor}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>

          {/* Right eye */}
          <g transform={`translate(75, 62)`}>
            <ellipse cx="0" cy="0" rx="8.5" ry={eyeH * 0.62} fill="#ffffff" />
            <ellipse cx="-0.6" cy="0.4" rx="5.2" ry={eyeH * 0.56} fill={eyeRightColor} />
            <circle cx="-0.8" cy="0.6" r="2.5" fill="#0f172a" />
            <circle cx="-2.2" cy="-1.8" r="1.9" fill="#ffffff" />
            {style === 'sparkle' && <circle cx="1.6" cy="1.8" r="1.1" fill="#ffffff" />}
            <path
              d={`M -9 ${-eyeH * 0.3 + slant} Q 0 ${-eyeH * 0.85} 9 ${-eyeH * 0.35 - slant}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="2.7"
              strokeLinecap="round"
            />
            <path
              d={`M -9 ${-9 + browTilt} Q 0 ${-12} 9 ${-10 - browTilt * 0.5}`}
              fill="none"
              stroke={appearance.hairColor}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
        </g>
      );
    };

    const renderMouth = () => {
      switch (appearance.expression) {
        case 'happy':
          return (
            <path d="M51 80 Q60 89 69 80 Z" fill="#ffffff" stroke="#0f172a" strokeWidth="1.9" strokeLinejoin="round" />
          );
        case 'smirk':
          return <path d="M52 82 Q61 84 70 78" fill="none" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />;
        case 'fierce':
        case 'intense':
          return (
            <path d="M50 83 Q60 77 70 83 L68 86 Q60 83 52 86 Z" fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" strokeLinejoin="round" />
          );
        case 'calm':
          return <path d="M54 81 Q60 83 66 81" fill="none" stroke="#0f172a" strokeWidth="1.9" strokeLinecap="round" />;
        case 'determined':
        default:
          return <path d="M52 82 Q60 80 68 82" fill="none" stroke="#0f172a" strokeWidth="2.1" strokeLinecap="round" />;
      }
    };

    const renderAccessory = () => {
      switch (appearance.accessory) {
        case 'headband':
          return (
            <g>
              <path d="M26 42 Q60 35 94 42 L94 49 Q60 42 26 49 Z" fill={appearance.accessoryColor} stroke="#0f172a" strokeWidth="1.8" />
              <path d="M92 45 L106 42 L102 51 Z" fill={appearance.accessoryColor} stroke="#0f172a" strokeWidth="1.4" />
            </g>
          );
        case 'bandana':
          return (
            <path d="M24 44 Q60 28 96 44 L94 50 Q60 38 26 50 Z" fill={appearance.accessoryColor} stroke="#0f172a" strokeWidth="1.8" />
          );
        case 'goggles':
          return (
            <g transform="translate(0, -2)">
              <rect x="33" y="34" width="22" height="14" rx="5" fill={appearance.accessoryColor} stroke="#0f172a" strokeWidth="2" />
              <rect x="65" y="34" width="22" height="14" rx="5" fill={appearance.accessoryColor} stroke="#0f172a" strokeWidth="2" />
              <line x1="55" y1="41" x2="65" y2="41" stroke="#0f172a" strokeWidth="2.5" />
              <line x1="38" y1="38" x2="46" y2="44" stroke="#ffffff" strokeWidth="2" opacity="0.7" />
              <line x1="70" y1="38" x2="78" y2="44" stroke="#ffffff" strokeWidth="2" opacity="0.7" />
            </g>
          );
        case 'glasses':
          return (
            <g>
              <rect x="34" y="55" width="22" height="14" rx="3" fill="#ffffff" fillOpacity="0.16" stroke={appearance.accessoryColor} strokeWidth="2.2" />
              <rect x="64" y="55" width="22" height="14" rx="3" fill="#ffffff" fillOpacity="0.16" stroke={appearance.accessoryColor} strokeWidth="2.2" />
              <line x1="56" y1="61" x2="64" y2="61" stroke={appearance.accessoryColor} strokeWidth="2" />
              <line x1="37" y1="58" x2="42" y2="66" stroke="#ffffff" strokeWidth="1.5" opacity="0.65" />
            </g>
          );
        case 'scar_cheek':
          return <path d="M74 71 L84 77" stroke="#991b1b" strokeWidth="2.2" strokeLinecap="round" />;
        case 'scar_eye':
          return <path d="M75 50 L78 73" stroke="#991b1b" strokeWidth="2.2" strokeLinecap="round" />;
        case 'nose_bandage':
          return (
            <rect x="52" y="68" width="16" height="5" rx="1.5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.1" />
          );
        case 'earring':
          return (
            <circle cx="26" cy="74" r="3" fill={appearance.accessoryColor} stroke="#0f172a" strokeWidth="1.2" />
          );
        default:
          return null;
      }
    };

    const renderJerseyPattern = () => {
      if (roleVariant === 'referee') {
        return (
          <g>
            <rect x="24" y="96" width="72" height="28" fill="#18181b" />
            <rect x="36" y="96" width="8" height="28" fill="#facc15" opacity="0.85" />
            <rect x="56" y="96" width="8" height="28" fill="#facc15" opacity="0.85" />
            <rect x="76" y="96" width="8" height="28" fill="#facc15" opacity="0.85" />
            <rect x="70" y="103" width="10" height="7" rx="1" fill="#ef4444" />
          </g>
        );
      }
      if (roleVariant === 'coach') {
        return (
          <g>
            <path d="M22 120 L34 96 L86 96 L98 120 Z" fill="#1e293b" />
            <polygon points="52,96 68,96 60,115" fill="#f8fafc" />
            <polygon points="57,98 63,98 61,114 59,114" fill={primaryColor} />
          </g>
        );
      }

      switch (pattern) {
        case 'stripes':
          return (
            <g>
              <rect x="22" y="94" width="76" height="30" fill={jerseyMain} />
              <rect x="34" y="94" width="10" height="30" fill={jerseySec} />
              <rect x="55" y="94" width="10" height="30" fill={jerseySec} />
              <rect x="76" y="94" width="10" height="30" fill={jerseySec} />
            </g>
          );
        case 'hoops':
          return (
            <g>
              <rect x="22" y="94" width="76" height="30" fill={jerseyMain} />
              <rect x="22" y="103" width="76" height="8" fill={jerseySec} />
            </g>
          );
        case 'sash':
          return (
            <g>
              <rect x="22" y="94" width="76" height="30" fill={jerseyMain} />
              <polygon points="30,94 46,94 86,124 70,124" fill={jerseySec} />
            </g>
          );
        case 'half':
          return (
            <g>
              <rect x="22" y="94" width="38" height="30" fill={jerseyMain} />
              <rect x="60" y="94" width="38" height="30" fill={jerseySec} />
            </g>
          );
        case 'solid':
        default:
          return <rect x="22" y="94" width="76" height="30" fill={jerseyMain} />;
      }
    };

    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        className={`shrink-0 select-none ${className}`}
        style={{ display: 'block' }}
      >
        <defs>
          <radialGradient id={`bg_${uid}`} cx="50%" cy="38%" r="65%">
            <stop offset="0%" stopColor={bgGrad[2]} stopOpacity="0.9" />
            <stop offset="55%" stopColor={bgGrad[1]} />
            <stop offset="100%" stopColor={bgGrad[0]} />
          </radialGradient>
          <clipPath id={`clip_${uid}`}>
            <rect x="2" y="2" width="116" height="116" rx="14" />
          </clipPath>
          <clipPath id={`jersey_${uid}`}>
            <path d="M18 120 C22 100, 34 95, 48 94 L72 94 C86 95, 98 100, 102 120 Z" />
          </clipPath>
        </defs>

        <g clipPath={`url(#clip_${uid})`}>
          {/* Background */}
          <rect x="0" y="0" width="120" height="120" fill={`url(#bg_${uid})`} />

          {/* Anime Action Speed Lines for Elite / Legend / Aura */}
          {(rarity === 'LEGEND' || rarity === 'ELITE' || appearance.auraColor) && (
            <g opacity={rarity === 'LEGEND' ? 0.32 : 0.18} stroke={appearance.auraColor || '#ffffff'} strokeWidth="2">
              <line x1="60" y1="60" x2="0" y2="10" />
              <line x1="60" y1="60" x2="120" y2="10" />
              <line x1="60" y1="60" x2="0" y2="60" />
              <line x1="60" y1="60" x2="120" y2="60" />
              <line x1="60" y1="60" x2="20" y2="0" />
              <line x1="60" y1="60" x2="100" y2="0" />
              <line x1="60" y1="60" x2="0" y2="105" />
              <line x1="60" y1="60" x2="120" y2="105" />
            </g>
          )}

          {/* Back Hair */}
          {renderBackHair()}

          {/* Shoulders & Jersey */}
          <g clipPath={`url(#jersey_${uid})`}>{renderJerseyPattern()}</g>
          <path
            d="M18 120 C22 100, 34 95, 48 94 L72 94 C86 95, 98 100, 102 120"
            fill="none"
            stroke="#0f172a"
            strokeWidth="2.4"
          />

          {/* Neck */}
          <rect x="51" y="84" width="18" height="18" rx="6" fill={appearance.skinTone} stroke="#0f172a" strokeWidth="2" />
          <path d="M51 89 Q60 95 69 89 L69 94 Q60 99 51 94 Z" fill={skinShadow} />

          {/* Collar V-neck */}
          <path d="M48 94 L60 105 L72 94" fill="none" stroke={jerseySec} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />

          {/* Ears */}
          <ellipse cx="29" cy="66" rx="5.5" ry="8" fill={appearance.skinTone} stroke="#0f172a" strokeWidth="2" />
          <ellipse cx="91" cy="66" rx="5.5" ry="8" fill={appearance.skinTone} stroke="#0f172a" strokeWidth="2" />

          {/* Anime Face Contour */}
          <path
            d="M31 46 C31 28, 43 22, 60 22 C77 22, 89 28, 89 46 L88 68 C87 80, 74 91, 60 93 C46 91, 33 80, 32 68 Z"
            fill={appearance.skinTone}
            stroke="#0f172a"
            strokeWidth="2.3"
          />

          {/* Subtle anime cheek shading */}
          <ellipse cx="39" cy="72" rx="4.5" ry="2.2" fill="#f43f5e" opacity="0.16" />
          <ellipse cx="81" cy="72" rx="4.5" ry="2.2" fill="#f43f5e" opacity="0.16" />

          {/* Anime Nose */}
          <path d="M59 68 L57.5 73 L61 73.5" fill="none" stroke={skinShadow} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />

          {/* Eyes & Brows */}
          {renderEyes()}

          {/* Mouth */}
          {renderMouth()}

          {/* Front Hair */}
          {renderFrontHair()}

          {/* Accessories */}
          {renderAccessory()}
        </g>

        {/* Outer Rarity Frame */}
        <rect
          x="2"
          y="2"
          width="116"
          height="116"
          rx="14"
          fill="none"
          stroke={
            rarity === 'LEGEND'
              ? '#fbbf24'
              : rarity === 'ELITE'
                ? '#38bdf8'
                : rarity === 'RARE'
                  ? '#34d399'
                  : 'rgba(255,255,255,0.22)'
          }
          strokeWidth={rarity === 'LEGEND' ? 3.5 : 2.5}
        />
      </svg>
    );
  }
);
