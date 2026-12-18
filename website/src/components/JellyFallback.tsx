import { useId } from 'react';

interface JellyFallbackProps {
  color: string;
  colorDark: string;
  colorLight: string;
  className?: string;
}

/** A crisp static jelly used while the 3D chunk loads, when WebGL is unavailable, or with reduced motion. */
export function JellyFallback({ color, colorDark, colorLight, className }: JellyFallbackProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gid = `${uid}-body`;
  const shadow = `${uid}-shadow`;

  return (
    <svg
      viewBox="0 0 260 260"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={gid} cx="32%" cy="24%" r="86%">
          <stop offset="0" stopColor={colorLight} />
          <stop offset="0.46" stopColor={color} />
          <stop offset="1" stopColor={colorDark} />
        </radialGradient>
        <filter id={shadow} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="12" stdDeviation="11" floodColor={colorDark} floodOpacity="0.32" />
        </filter>
      </defs>

      {/* floating droplets */}
      <ellipse cx="222" cy="76" rx="13" ry="15" fill={`url(#${gid})`} transform="rotate(18 222 76)" />
      <circle cx="42" cy="126" r="9" fill={`url(#${gid})`} />
      <circle cx="212" cy="190" r="6.5" fill={colorLight} />
      <circle cx="54" cy="200" r="5" fill={colorDark} opacity="0.65" />

      <g filter={`url(#${shadow})`}>
        <path d="M131 55 C125 39 137 27 153 31 C140 35 138 44 144 55" fill="none" stroke={`url(#${gid})`} strokeWidth="11" strokeLinecap="round" />
        <path
          d="M130 52 C107 52 91 67 87 91 C82 117 61 136 59 163 C56 194 91 214 131 214 C174 214 205 193 201 160 C197 132 177 116 172 89 C167 66 151 52 130 52 Z"
          fill={`url(#${gid})`}
        />
      </g>

      <path d="M84 94 C89 75 101 66 116 63" fill="none" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="9" strokeLinecap="round" />
      <circle cx="76" cy="116" r="4.5" fill="#ffffff" opacity="0.55" />
      <path d="M172 202 C187 195 196 182 198 166" fill="none" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="5" strokeLinecap="round" />
      <path d="M170 192 C184 187 193 177 198 164" fill="none" stroke={colorDark} strokeOpacity="0.28" strokeWidth="7" strokeLinecap="round" />

      <ellipse cx="108" cy="136" rx="11.5" ry="13.5" fill="#fffaf2" stroke="#3a1c1c" strokeOpacity="0.16" strokeWidth="2" />
      <ellipse cx="152" cy="136" rx="11.5" ry="13.5" fill="#fffaf2" stroke="#3a1c1c" strokeOpacity="0.16" strokeWidth="2" />
      <ellipse cx="110" cy="138" rx="6.4" ry="7.6" fill="#251512" />
      <ellipse cx="154" cy="138" rx="6.4" ry="7.6" fill="#251512" />
      <circle cx="107.6" cy="134.6" r="2.5" fill="#ffffff" />
      <circle cx="151.6" cy="134.6" r="2.5" fill="#ffffff" />
      <circle cx="112.4" cy="141" r="1.15" fill="#ffffff" opacity="0.8" />
      <circle cx="156.4" cy="141" r="1.15" fill="#ffffff" opacity="0.8" />
      <ellipse cx="87" cy="160" rx="10" ry="5.5" fill="#ff4f76" opacity="0.3" />
      <ellipse cx="173" cy="160" rx="10" ry="5.5" fill="#ff4f76" opacity="0.3" />
      <path d="M122 160 Q130 169 138 160" fill="none" stroke="#33181a" strokeWidth="4.4" strokeLinecap="round" />
    </svg>
  );
}
