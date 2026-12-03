import React, { useId } from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
  glow?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 28,
  className = '',
  glow = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const metalOuterId = `jz_metal_outer_${uid}`;
  const metalInnerId = `jz_metal_inner_${uid}`;
  const coreBgId = `jz_core_bg_${uid}`;
  const electricBlueId = `jz_blue_j_${uid}`;
  const wingBlueId = `jz_wing_${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="JARVIS ZERO emblem"
      className={`shrink-0 select-none ${
        glow ? 'drop-shadow-[0_0_14px_rgba(14,165,233,0.45)]' : ''
      } ${className}`.trim()}
    >
      <defs>
        <linearGradient id={metalOuterId} x1="18" y1="14" x2="104" y2="106" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F1F5F9" />
          <stop offset="28%" stopColor="#94A3B8" />
          <stop offset="56%" stopColor="#334155" />
          <stop offset="80%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>

        <linearGradient id={metalInnerId} x1="95" y1="22" x2="26" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="45%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>

        <radialGradient id={coreBgId} cx="50%" cy="42%" r="58%">
          <stop offset="0%" stopColor="#0F213B" />
          <stop offset="65%" stopColor="#08101E" />
          <stop offset="100%" stopColor="#04070E" />
        </radialGradient>

        <linearGradient id={electricBlueId} x1="42" y1="30" x2="78" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F7FF" />
          <stop offset="32%" stopColor="#38BDF8" />
          <stop offset="72%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>

        <linearGradient id={wingBlueId} x1="0" y1="36" x2="0" y2="84" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.15" />
          <stop offset="50%" stopColor="#0EA5E9" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.15" />
        </linearGradient>
      </defs>

      {/* Dual Orbital Side Arcs */}
      <path
        d="M23 38C10 45 4.5 52.5 4.5 60C4.5 67.5 10 75 23 82"
        stroke={`url(#${wingBlueId})`}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M25 45C15.5 49.8 11.5 55 11.5 60C11.5 65 15.5 70.2 25 75"
        stroke="#38BDF8"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M97 38C110 45 115.5 52.5 115.5 60C115.5 67.5 110 75 97 82"
        stroke={`url(#${wingBlueId})`}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M95 45C104.5 49.8 108.5 55 108.5 60C108.5 65 104.5 70.2 95 75"
        stroke="#38BDF8"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Outer Brushed Silver Metallic Ring */}
      <circle cx="60" cy="60" r="46" fill={`url(#${metalOuterId})`} />
      <circle cx="60" cy="60" r="46" stroke="#FFFFFF" strokeOpacity="0.38" strokeWidth="1.1" />
      <circle cx="60" cy="60" r="43.2" stroke="#0F172A" strokeOpacity="0.55" strokeWidth="1" />

      {/* Precision Mechanical Segmented Inner Ring */}
      <circle cx="60" cy="60" r="39.5" fill={`url(#${metalInnerId})`} />
      <circle cx="60" cy="60" r="36" fill={`url(#${coreBgId})`} />

      {/* Subtle Top Metallic Specular Accent */}
      <path
        d="M42 18.5C47.5 16.2 53.6 15 60 15C66.4 15 72.5 16.2 78 18.5"
        stroke="#E0F7FF"
        strokeOpacity="0.7"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Electric-Blue Precision Inner Halo (double-stroke glow without SVG blur filter) */}
      <circle
        cx="60"
        cy="60"
        r="34"
        stroke="#0EA5E9"
        strokeWidth="4"
        strokeOpacity="0.22"
        strokeDasharray="44 10 18 10 44 10 18 10"
      />
      <circle
        cx="60"
        cy="60"
        r="34"
        stroke="#38BDF8"
        strokeWidth="1.8"
        strokeOpacity="0.92"
        strokeDasharray="44 10 18 10 44 10 18 10"
      />

      {/* Silver Micro Alignment Ticks */}
      <path
        d="M60 15.5V19.5M60 100.5V104.5M15.5 60H19.5M100.5 60H104.5"
        stroke="#E2E8F0"
        strokeOpacity="0.75"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Central Electric-Blue Geometric "J" */}
      <path
        d="M55 35H75.5C77.2 35 78.5 36.3 78.5 38V67.5C78.5 75.8 71.8 82.5 63.5 82.5H47.5C44.5 82.5 41.8 80.7 40.6 77.9L37.4 70.6C36.7 69 37.9 67.2 39.6 67.2H47.2C48.5 67.2 49.7 68.1 50.1 69.3L51.1 72.1C51.4 72.9 52.1 73.4 53 73.4H61.8C65.4 73.4 68.2 70.6 68.2 67V44.8H55C53.3 44.8 52 43.5 52 41.8V38C52 36.3 53.3 35 55 35Z"
        stroke="#0EA5E9"
        strokeOpacity="0.32"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M55 35H75.5C77.2 35 78.5 36.3 78.5 38V67.5C78.5 75.8 71.8 82.5 63.5 82.5H47.5C44.5 82.5 41.8 80.7 40.6 77.9L37.4 70.6C36.7 69 37.9 67.2 39.6 67.2H47.2C48.5 67.2 49.7 68.1 50.1 69.3L51.1 72.1C51.4 72.9 52.1 73.4 53 73.4H61.8C65.4 73.4 68.2 70.6 68.2 67V44.8H55C53.3 44.8 52 43.5 52 41.8V38C52 36.3 53.3 35 55 35Z"
        fill={`url(#${electricBlueId})`}
        stroke="#BAE6FD"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
};
