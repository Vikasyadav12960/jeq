import { useId } from 'react';

interface JellyFallbackProps {
  color: string;
  colorDark: string;
  colorLight: string;
  className?: string;
}

const BLOB_PATH =
  'M130 52 C107 52 91 67 87 91 C82 117 61 136 59 163 C56 194 91 214 131 214 C174 214 205 193 201 160 C197 132 177 116 172 89 C167 66 151 52 130 52 Z';

/** A crisp static jelly used while the 3D chunk loads, when WebGL is unavailable, or with reduced motion. */
export function JellyFallback({ color, colorDark, colorLight, className }: JellyFallbackProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gid = `${uid}-body`;
  const innerId = `${uid}-inner`;
  const rimId = `${uid}-rim`;
  const specId = `${uid}-spec`;
  const eyeId = `${uid}-eye`;
  const clipId = `${uid}-clip`;
  const softId = `${uid}-soft`;
  const shadowId = `${uid}-shadow`;

  return (
    <svg
      viewBox="0 0 260 260"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={gid} cx="33%" cy="24%" r="84%">
          <stop offset="0" stopColor="#fffdf8" stopOpacity="0.95" />
          <stop offset="0.16" stopColor={colorLight} />
          <stop offset="0.46" stopColor={color} />
          <stop offset="0.8" stopColor={color} />
          <stop offset="1" stopColor={colorDark} />
        </radialGradient>
        <radialGradient id={innerId} cx="50%" cy="38%" r="64%">
          <stop offset="0.48" stopColor={colorDark} stopOpacity="0" />
          <stop offset="0.82" stopColor={colorDark} stopOpacity="0.18" />
          <stop offset="1" stopColor={colorDark} stopOpacity="0.5" />
        </radialGradient>
        <linearGradient id={rimId} x1="24%" y1="8%" x2="80%" y2="94%">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="0.42" stopColor={colorLight} stopOpacity="0.18" />
          <stop offset="0.78" stopColor={colorLight} stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.8" />
        </linearGradient>
        <radialGradient id={specId} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="0.55" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={eyeId} cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.65" stopColor="#fff6ea" />
          <stop offset="1" stopColor="#f1d9c9" />
        </radialGradient>
        <clipPath id={clipId}>
          <path d={BLOB_PATH} />
        </clipPath>
        <filter id={softId} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id={shadowId} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="12" stdDeviation="11" floodColor={colorDark} floodOpacity="0.32" />
        </filter>
      </defs>

      {/* grounded shadow */}
      <ellipse cx="131" cy="224" rx="62" ry="13" fill={colorDark} opacity="0.26" filter={`url(#${softId})`} />

      {/* floating droplets */}
      <g filter={`url(#${shadowId})`}>
        <ellipse cx="222" cy="76" rx="13" ry="15" fill={`url(#${gid})`} transform="rotate(18 222 76)" />
        <circle cx="42" cy="126" r="9" fill={`url(#${gid})`} />
        <circle cx="212" cy="190" r="6.5" fill={colorLight} />
        <circle cx="54" cy="200" r="5" fill={colorDark} opacity="0.65" />
      </g>
      <ellipse cx="218" cy="71" rx="3.4" ry="4.6" fill="#ffffff" opacity="0.75" transform="rotate(18 218 71)" />
      <circle cx="39" cy="123" r="2.4" fill="#ffffff" opacity="0.7" />

      <g filter={`url(#${shadowId})`}>
        <path d="M131 55 C125 39 137 27 153 31 C140 35 138 44 144 55" fill="none" stroke={`url(#${gid})`} strokeWidth="11" strokeLinecap="round" />
        <path d={BLOB_PATH} fill={`url(#${gid})`} />
      </g>

      {/* clipped gloss: inner shadow, broad specular, rim light, bounce */}
      <g clipPath={`url(#${clipId})`}>
        <path d={BLOB_PATH} fill={`url(#${innerId})`} />
        <ellipse cx="79" cy="98" rx="34" ry="48" fill={`url(#${specId})`} opacity="0.9" transform="rotate(-26 79 98)" />
        <ellipse cx="188" cy="184" rx="26" ry="15" fill={colorLight} opacity="0.3" filter={`url(#${softId})`} />
        <path d="M70 184 C92 212 168 216 196 180" fill="none" stroke={colorDark} strokeOpacity="0.22" strokeWidth="12" strokeLinecap="round" filter={`url(#${softId})`} />
        <path d={BLOB_PATH} fill="none" stroke={`url(#${rimId})`} strokeWidth="7" />
      </g>

      {/* crisp speculars and outer rim */}
      <path d="M188 198 C196 184 200 168 199 152" fill="none" stroke={colorLight} strokeOpacity="0.8" strokeWidth="4" strokeLinecap="round" />
      <path d="M84 94 C89 75 101 66 116 63" fill="none" stroke="#ffffff" strokeOpacity="0.72" strokeWidth="8" strokeLinecap="round" />
      <circle cx="76" cy="116" r="4.5" fill="#ffffff" opacity="0.6" />
      <path d="M172 202 C187 195 196 182 198 166" fill="none" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="5" strokeLinecap="round" />
      <path d="M170 192 C184 187 193 177 198 164" fill="none" stroke={colorDark} strokeOpacity="0.28" strokeWidth="7" strokeLinecap="round" />
      <path d="M131 55 C125 39 137 27 153 31 C140 35 138 44 144 55" fill="none" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="3.2" strokeLinecap="round" />

      {/* face */}
      <ellipse cx="108" cy="138" rx="14.5" ry="16.5" fill={colorDark} opacity="0.16" />
      <ellipse cx="152" cy="138" rx="14.5" ry="16.5" fill={colorDark} opacity="0.16" />
      <ellipse cx="108" cy="136" rx="11.5" ry="13.5" fill={`url(#${eyeId})`} stroke="#3a1c1c" strokeOpacity="0.16" strokeWidth="2" />
      <ellipse cx="152" cy="136" rx="11.5" ry="13.5" fill={`url(#${eyeId})`} stroke="#3a1c1c" strokeOpacity="0.16" strokeWidth="2" />
      <path d="M99.5 129 Q108 123.6 116.5 129" fill="none" stroke={colorDark} strokeOpacity="0.26" strokeWidth="3" strokeLinecap="round" />
      <path d="M143.5 129 Q152 123.6 160.5 129" fill="none" stroke={colorDark} strokeOpacity="0.26" strokeWidth="3" strokeLinecap="round" />
      <circle cx="110" cy="138" r="8.4" fill="none" stroke={colorDark} strokeOpacity="0.42" strokeWidth="1.6" />
      <circle cx="154" cy="138" r="8.4" fill="none" stroke={colorDark} strokeOpacity="0.42" strokeWidth="1.6" />
      <ellipse cx="110" cy="138" rx="6.4" ry="7.6" fill="#251512" />
      <ellipse cx="154" cy="138" rx="6.4" ry="7.6" fill="#251512" />
      <circle cx="107.6" cy="134.6" r="2.5" fill="#ffffff" />
      <circle cx="151.6" cy="134.6" r="2.5" fill="#ffffff" />
      <circle cx="112.4" cy="141" r="1.15" fill="#ffffff" opacity="0.8" />
      <circle cx="156.4" cy="141" r="1.15" fill="#ffffff" opacity="0.8" />
      <ellipse cx="87" cy="160" rx="10" ry="5.5" fill="#ff4f76" opacity="0.3" />
      <ellipse cx="173" cy="160" rx="10" ry="5.5" fill="#ff4f76" opacity="0.3" />
      <path d="M122 160 Q130 169 138 160" fill="none" stroke="#33181a" strokeWidth="4.4" strokeLinecap="round" />
      <path d="M125.5 163 Q130 166.6 134.5 163" fill="none" stroke="#ffffff" strokeOpacity="0.42" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
