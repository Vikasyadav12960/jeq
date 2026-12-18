import { useEffect, useId, useRef } from 'react';
import type { DoodleKind } from '../content';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { useJellyBurst } from '../hooks/useJellyBurst';

interface Palette {
  main: string;
  dark: string;
  light: string;
  soft: string;
  ink: string;
}

const PALETTES: Record<DoodleKind, Palette> = {
  writer: { main: '#ff6a5c', dark: '#b83733', light: '#ffb39b', soft: '#fff1c8', ink: '#4a1813' },
  designer: { main: '#8c6bff', dark: '#5433c4', light: '#c2adff', soft: '#ffe8a3', ink: '#2a185e' },
  researcher: { main: '#2f8fe8', dark: '#0f5fae', light: '#8bc8ff', soft: '#fff4de', ink: '#0d2b54' },
  assistant: { main: '#16b58a', dark: '#08775d', light: '#7fe5c8', soft: '#fff1c8', ink: '#0b382e' },
  coach: { main: '#ff5b98', dark: '#bd2b68', light: '#ffa6c7', soft: '#ffe27a', ink: '#4c1230' },
  coder: { main: '#18b6c9', dark: '#0b7285', light: '#8fe6f0', soft: '#ffe27a', ink: '#0c2e3a' },
  marketer: { main: '#ff5b98', dark: '#bd2b68', light: '#ffa6c7', soft: '#ffe27a', ink: '#4c1230' },
  lawyer: { main: '#ff8a4c', dark: '#b54c1c', light: '#ffc39d', soft: '#fff3dd', ink: '#3d2210' },
  accountant: { main: '#3bbb6a', dark: '#167a3c', light: '#a3ecb8', soft: '#ffe27a', ink: '#0f2d19' },
  support: { main: '#ff6f7d', dark: '#b83245', light: '#ffb1b9', soft: '#fff3e4', ink: '#43151a' },
  teacher: { main: '#ff7a59', dark: '#b3432a', light: '#ffba9f', soft: '#ffe27a', ink: '#3c1a10' },
};

const BLOB_PATH =
  'M130 52 C107 52 91 67 87 91 C82 117 61 136 59 163 C56 194 91 214 131 214 C174 214 205 193 201 160 C197 132 177 116 172 89 C167 66 151 52 130 52 Z';

interface JellyDoodleProps {
  kind: DoodleKind;
  className?: string;
  /** When set, the icon is exposed as an image with this label. Otherwise it is decorative. */
  label?: string;
}

function Face({ p, look = [2, 1], eyeId }: { p: Palette; look?: [number, number]; eyeId: string }) {
  const [dx, dy] = look;
  return (
    <g>
      {/* socket shadow, so the eyes sit in the jelly instead of on it */}
      <ellipse cx="108" cy="138" rx="14.5" ry="16.5" fill={p.dark} opacity="0.16" />
      <ellipse cx="152" cy="138" rx="14.5" ry="16.5" fill={p.dark} opacity="0.16" />
      {/* googly eyes */}
      <ellipse cx="108" cy="136" rx="11.5" ry="13.5" fill={`url(#${eyeId})`} stroke={p.ink} strokeOpacity="0.16" strokeWidth="2" />
      <ellipse cx="152" cy="136" rx="11.5" ry="13.5" fill={`url(#${eyeId})`} stroke={p.ink} strokeOpacity="0.16" strokeWidth="2" />
      <path d="M99.5 129 Q108 123.6 116.5 129" fill="none" stroke={p.dark} strokeOpacity="0.26" strokeWidth="3" strokeLinecap="round" />
      <path d="M143.5 129 Q152 123.6 160.5 129" fill="none" stroke={p.dark} strokeOpacity="0.26" strokeWidth="3" strokeLinecap="round" />
      {/* pupils with a soft iris ring */}
      <circle cx={108 + dx} cy={137 + dy} r="8.4" fill="none" stroke={p.dark} strokeOpacity="0.42" strokeWidth="1.6" />
      <circle cx={152 + dx} cy={137 + dy} r="8.4" fill="none" stroke={p.dark} strokeOpacity="0.42" strokeWidth="1.6" />
      <ellipse cx={108 + dx} cy={137 + dy} rx="6.4" ry="7.6" fill="#251512" />
      <ellipse cx={152 + dx} cy={137 + dy} rx="6.4" ry="7.6" fill="#251512" />
      <circle cx={105.6 + dx} cy={133.6 + dy} r="2.5" fill="#ffffff" />
      <circle cx={149.6 + dx} cy={133.6 + dy} r="2.5" fill="#ffffff" />
      <circle cx={110.4 + dx} cy={140 + dy} r="1.15" fill="#ffffff" opacity="0.8" />
      <circle cx={154.4 + dx} cy={140 + dy} r="1.15" fill="#ffffff" opacity="0.8" />
      {/* cheeks + smile */}
      <ellipse cx="87" cy="160" rx="10" ry="5.5" fill="#ff4f76" opacity="0.3" />
      <ellipse cx="173" cy="160" rx="10" ry="5.5" fill="#ff4f76" opacity="0.3" />
      <path d="M122 160 Q130 169 138 160" fill="none" stroke={p.ink} strokeWidth="4.4" strokeLinecap="round" />
      <path d="M125.5 163 Q130 166.6 134.5 163" fill="none" stroke="#ffffff" strokeOpacity="0.42" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );
}

export function JellyDoodle({ kind, className, label }: JellyDoodleProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const p = PALETTES[kind];
  const reduced = usePrefersReducedMotion();

  const hostRef = useRef<HTMLSpanElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const fire = useJellyBurst({ canvasRef, hostRef, svgRef, palette: p, reduced });
  const fireRef = useRef(fire);

  useEffect(() => {
    fireRef.current = fire;
  }, [fire]);

  // Scroll-into-view trigger, once per mounted icon. Remounting the role card
  // gives its doodle a fresh observer, so a role switch bursts automatically.
  useEffect(() => {
    if (reduced) return;
    const host = hostRef.current;
    if (!host || typeof IntersectionObserver === 'undefined') return;

    let seen = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (seen) return;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            seen = true;
            fireRef.current();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.28 },
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, [reduced]);

  const gid = `${uid}-jelly`;
  const innerId = `${uid}-inner`;
  const rimId = `${uid}-rim`;
  const specId = `${uid}-spec`;
  const clipId = `${uid}-clip`;
  const softId = `${uid}-soft`;
  const shadowId = `${uid}-shadow`;
  const accId = `${uid}-acc`;
  const eyeId = `${uid}-eye`;

  const look: [number, number] =
    kind === 'researcher' ? [-2, 1] : kind === 'designer' ? [3, 1] : kind === 'coach' ? [-1, 0] : [2, 1];

  return (
    <span
      ref={hostRef}
      className={`jelly-doodle${className ? ` ${className}` : ''}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      tabIndex={label ? 0 : undefined}
      onPointerEnter={fire}
      onPointerDown={fire}
      onFocus={fire}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 260 260"
        className="jelly-doodle-svg"
        xmlns="http://www.w3.org/2000/svg"
        focusable="false"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={gid} cx="33%" cy="24%" r="84%">
            <stop offset="0" stopColor="#fffdf8" stopOpacity="0.95" />
            <stop offset="0.16" stopColor={p.light} />
            <stop offset="0.46" stopColor={p.main} />
            <stop offset="0.8" stopColor={p.main} />
            <stop offset="1" stopColor={p.dark} />
          </radialGradient>
          <radialGradient id={innerId} cx="50%" cy="38%" r="64%">
            <stop offset="0.48" stopColor={p.dark} stopOpacity="0" />
            <stop offset="0.82" stopColor={p.dark} stopOpacity="0.18" />
            <stop offset="1" stopColor={p.dark} stopOpacity="0.48" />
          </radialGradient>
          <linearGradient id={rimId} x1="24%" y1="8%" x2="80%" y2="94%">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
            <stop offset="0.42" stopColor={p.light} stopOpacity="0.18" />
            <stop offset="0.78" stopColor={p.light} stopOpacity="0.55" />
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
            <feDropShadow dx="0" dy="10" stdDeviation="9" floodColor={p.dark} floodOpacity="0.3" />
          </filter>
          <filter id={accId} x="-25%" y="-25%" width="150%" height="160%">
            <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor={p.dark} floodOpacity="0.32" />
          </filter>
        </defs>

        {/* grounded soft shadow */}
        <ellipse cx="131" cy="224" rx="62" ry="13" fill={p.dark} opacity="0.26" filter={`url(#${softId})`} />

        {/* behind-the-blob accessories */}
        <g filter={`url(#${accId})`}>
          {kind === 'writer' && (
            <g transform="rotate(30 214 70)">
              <rect x="178" y="58" width="62" height="22" rx="11" fill={p.soft} stroke={p.ink} strokeWidth="4" />
              <rect x="226" y="58" width="18" height="22" rx="9" fill={p.main} stroke={p.ink} strokeWidth="4" />
              <path d="M178 58 L158 69 L178 80 Z" fill="#ffdcb5" stroke={p.ink} strokeWidth="4" strokeLinejoin="round" />
              <path d="M168 64.6 L158 69 L168 73.4 Z" fill={p.ink} />
              <path d="M190 64 H219" stroke={p.ink} strokeWidth="3" opacity="0.22" strokeLinecap="round" />
            </g>
          )}
          {kind === 'writer' && (
            <g fill="none" stroke="#fff7e2" strokeWidth="5" strokeLinecap="round" opacity="0.9">
              <path d="M46 76 V94 M37 85 H55" />
              <path d="M34 118 H52 M40 130 H52" />
            </g>
          )}

          {kind === 'designer' && (
            <>
              <path d="M180 96 L224 42" stroke={p.ink} strokeWidth="15" strokeLinecap="round" />
              <path d="M180 96 L224 42" stroke={p.soft} strokeWidth="8" strokeLinecap="round" />
              <path d="M184 92 L216 52" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
              <path d="M224 42 C236 30 246 42 238 54 C232 63 218 62 214 52 Z" fill={p.main} stroke={p.ink} strokeWidth="4" strokeLinejoin="round" />
              <path d="M227 44 C233 39 238 43 237 48" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
              <circle cx="44" cy="82" r="7" fill="#ffd54a" stroke={p.ink} strokeWidth="3.5" />
              <circle cx="42" cy="80" r="1.8" fill="#ffffff" opacity="0.7" />
              <circle cx="30" cy="106" r="4.5" fill="#3ec7e8" stroke={p.ink} strokeWidth="3" />
            </>
          )}

          {kind === 'researcher' && (
            <>
              <g transform="rotate(-11 56 104)">
                <rect x="24" y="68" width="62" height="72" rx="11" fill={p.soft} stroke={p.ink} strokeWidth="4" />
                <path d="M30 74 H80" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
                <path d="M37 92 H68 M37 106 H64 M37 120 H58" stroke={p.ink} strokeWidth="4" strokeLinecap="round" opacity="0.42" />
                <circle cx="68" cy="126" r="8" fill={p.main} stroke={p.ink} strokeWidth="3.5" />
                <circle cx="65.6" cy="123.6" r="2" fill="#ffffff" opacity="0.6" />
              </g>
              <path d="M46 48 V64 M38 56 H54" stroke="#fff7e2" strokeWidth="4.5" strokeLinecap="round" />
            </>
          )}

          {kind === 'assistant' && (
            <>
              <circle cx="216" cy="86" r="25" fill={p.soft} stroke={p.ink} strokeWidth="4.5" />
              <circle cx="216" cy="86" r="17" fill="none" stroke="#ffffff" strokeWidth="2.4" opacity="0.55" />
              <path d="M216 71 V86 L226 93" fill="none" stroke={p.ink} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="216" cy="86" r="3" fill={p.ink} />
              <path d="M42 80 V96 M34 88 H50" stroke="#fff7e2" strokeWidth="4.5" strokeLinecap="round" />
            </>
          )}

          {kind === 'coach' && (
            <>
              <path d="M216 36 V112" stroke={p.ink} strokeWidth="6" strokeLinecap="round" />
              <path d="M216 42 L174 55 L216 69 Z" fill={p.soft} stroke={p.ink} strokeWidth="4.5" strokeLinejoin="round" />
              <path d="M213 47 L186 55" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" opacity="0.55" />
              <path d="M44 72 V88 M36 80 H52" stroke="#fff7e2" strokeWidth="4.5" strokeLinecap="round" />
            </>
          )}

          {kind === 'coder' && (
            <g fill="none" stroke={p.soft} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M192 54 L178 70 L192 86" />
              <path d="M222 54 L236 70 L222 86" />
              <path d="M212 52 L202 88" />
            </g>
          )}

          {kind === 'marketer' && (
            <g>
              <circle cx="40" cy="72" r="6" fill={p.soft} stroke={p.ink} strokeWidth="3.5" />
              <circle cx="26" cy="98" r="4.5" fill={p.main} stroke={p.ink} strokeWidth="3" />
              <path d="M40 112 C48 106 56 106 62 110" fill="none" stroke={p.ink} strokeWidth="4" strokeLinecap="round" opacity="0.5" />
            </g>
          )}

          {kind === 'lawyer' && (
            <g transform="rotate(-8 54 122)">
              <rect x="22" y="82" width="64" height="82" rx="12" fill={p.soft} stroke={p.ink} strokeWidth="4" />
              <path d="M30 88 H78" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
              <path d="M35 102 H72 M35 116 H68 M35 130 H64 M35 144 H56" stroke={p.ink} strokeWidth="4" strokeLinecap="round" opacity="0.4" />
              <circle cx="70" cy="150" r="10" fill={p.main} stroke={p.ink} strokeWidth="3.5" />
              <circle cx="67" cy="147" r="2.2" fill="#ffffff" opacity="0.6" />
              <path d="M70 146 V154 M66 150 H74" stroke={p.soft} strokeWidth="3" strokeLinecap="round" />
            </g>
          )}

          {kind === 'accountant' && (
            <>
              <circle cx="216" cy="82" r="23" fill={p.soft} stroke={p.ink} strokeWidth="4.5" />
              <circle cx="216" cy="82" r="15" fill="none" stroke={p.ink} strokeWidth="3" opacity="0.35" />
              <path d="M200 74 C203 66 210 62 218 62" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
              <text x="216" y="91" textAnchor="middle" fontSize="25" fontWeight="800" fill={p.ink} fontFamily="Arial, sans-serif">
                $
              </text>
              <path d="M44 74 V90 M36 82 H52" stroke="#f4ffe9" strokeWidth="4.5" strokeLinecap="round" />
            </>
          )}

          {kind === 'support' && (
            <>
              <path d="M72 142 C68 86 96 48 130 48 C166 48 194 86 188 142" fill="none" stroke={p.ink} strokeWidth="10" strokeLinecap="round" />
              <path d="M76 132 C74 88 99 55 130 54" fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" opacity="0.35" />
              <g transform="rotate(-6 57 92)">
                <path d="M32 70 H84 C92 70 97 75 97 83 V96 C97 104 92 109 84 109 H56 L44 124 V109 H32 C24 109 19 104 19 96 V83 C19 75 24 70 32 70 Z" fill={p.soft} stroke={p.ink} strokeWidth="4" strokeLinejoin="round" />
                <path d="M58 100 C50 93 44 89 44 82 C44 77 48 74 52 74 C55 74 57 76 58 79 C59 76 61 74 64 74 C68 74 72 77 72 82 C72 89 66 93 58 100 Z" fill={p.main} stroke={p.ink} strokeWidth="3" strokeLinejoin="round" />
              </g>
            </>
          )}

          {kind === 'teacher' && (
            <g transform="rotate(-7 48 96)">
              <rect x="16" y="68" width="64" height="56" rx="10" fill="#2b1a52" stroke={p.soft} strokeWidth="4.5" />
              <path d="M23 74 H73" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.28" />
              <text x="48" y="97" textAnchor="middle" fontSize="23" fontWeight="800" fill="#fff6e4" fontFamily="Arial, sans-serif">
                1/4
              </text>
              <path d="M30 110 H66" stroke="#fff6e4" strokeWidth="3.5" strokeLinecap="round" opacity="0.65" />
            </g>
          )}
        </g>

        {/* the blob himself */}
        <g filter={`url(#${shadowId})`}>
          <path d="M131 55 C125 39 137 27 153 31 C140 35 138 44 144 55" fill="none" stroke={`url(#${gid})`} strokeWidth="11" strokeLinecap="round" />
          <path d={BLOB_PATH} fill={`url(#${gid})`} />
        </g>

        {/* clipped gloss: inner shadow, broad specular, rim light, bounce */}
        <g clipPath={`url(#${clipId})`}>
          <path d={BLOB_PATH} fill={`url(#${innerId})`} />
          <ellipse cx="79" cy="98" rx="34" ry="48" fill={`url(#${specId})`} opacity="0.9" transform="rotate(-26 79 98)" />
          <ellipse cx="188" cy="184" rx="26" ry="15" fill={p.light} opacity="0.3" filter={`url(#${softId})`} />
          <path d="M70 184 C92 212 168 216 196 180" fill="none" stroke={p.dark} strokeOpacity="0.22" strokeWidth="12" strokeLinecap="round" filter={`url(#${softId})`} />
          <path d={BLOB_PATH} fill="none" stroke={`url(#${rimId})`} strokeWidth="7" />
        </g>

        {/* crisp speculars and outer rim */}
        <path d="M188 198 C196 184 200 168 199 152" fill="none" stroke={p.light} strokeOpacity="0.8" strokeWidth="4" strokeLinecap="round" />
        <path d="M84 96 C89 76 101 67 116 64" fill="none" stroke="#ffffff" strokeOpacity="0.72" strokeWidth="8" strokeLinecap="round" />
        <circle cx="76" cy="117" r="4.5" fill="#ffffff" opacity="0.6" />
        <path d="M171 201 C186 194 195 182 197 166" fill="none" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="5" strokeLinecap="round" />
        <path d="M131 55 C125 39 137 27 153 31 C140 35 138 44 144 55" fill="none" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="3.2" strokeLinecap="round" />

        <Face p={p} look={look} eyeId={eyeId} />

        {/* on-the-face + in-front accessories */}
        <g filter={`url(#${accId})`}>
          {kind === 'lawyer' && (
            <g fill="rgba(255,255,255,0.16)" stroke={p.ink} strokeWidth="4.5">
              <circle cx="108" cy="136" r="21" />
              <circle cx="152" cy="136" r="21" />
              <path d="M129 135 H131" fill="none" />
              <path d="M87 134 L71 127 M173 134 L189 127" fill="none" strokeLinecap="round" />
              <path d="M93 122 C98 118 104 117 110 118 M139 118 C145 117 151 118 156 122" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.45" />
            </g>
          )}
          {kind === 'teacher' && (
            <g fill="rgba(255,255,255,0.14)" stroke={p.ink} strokeWidth="4">
              <circle cx="108" cy="136" r="20" />
              <circle cx="152" cy="136" r="20" />
              <path d="M128 135 H132" fill="none" />
              <path d="M94 122 C99 118 104 117 110 118 M140 118 C146 117 151 118 156 122" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
            </g>
          )}
          {kind === 'support' && (
            <g>
              <rect x="56" y="122" width="27" height="44" rx="13" fill={p.ink} />
              <rect x="61" y="130" width="7" height="28" rx="3.5" fill={p.soft} opacity="0.7" />
              <rect x="177" y="122" width="27" height="44" rx="13" fill={p.ink} />
              <rect x="192" y="130" width="7" height="28" rx="3.5" fill={p.soft} opacity="0.7" />
              <path d="M192 162 C196 194 176 206 158 198" fill="none" stroke={p.ink} strokeWidth="7.5" strokeLinecap="round" />
              <circle cx="154" cy="197" r="9" fill={p.soft} stroke={p.ink} strokeWidth="3.5" />
            </g>
          )}

          {kind === 'writer' && (
            <g>
              <path d="M88 200 C102 192 118 194 130 203 C142 194 158 192 172 200 L172 228 C158 220 142 222 130 231 C118 222 102 220 88 228 Z" fill="#fff8e8" stroke={p.ink} strokeWidth="4.5" strokeLinejoin="round" />
              <path d="M94 204 C106 199 118 201 128 208" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
              <path d="M130 203 V231" stroke={p.ink} strokeWidth="3.2" opacity="0.35" />
              <path d="M99 206 C108 203 116 204 122 209" fill="none" stroke={p.main} strokeWidth="3.6" strokeLinecap="round" />
              <path d="M99 214 C108 211 116 212 122 217" fill="none" stroke={p.ink} strokeWidth="3.6" strokeLinecap="round" opacity="0.3" />
              <path d="M138 209 C144 204 152 203 161 206" fill="none" stroke={p.main} strokeWidth="3.6" strokeLinecap="round" />
              <path d="M138 217 C144 212 152 211 161 214" fill="none" stroke={p.ink} strokeWidth="3.6" strokeLinecap="round" opacity="0.3" />
            </g>
          )}

          {kind === 'designer' && (
            <g>
              <path d="M88 202 C76 214 92 238 128 238 C170 238 190 214 174 200 C163 191 148 200 136 202 C121 204 110 192 98 195 C93 196 90 199 88 202 Z" fill="#fff6e4" stroke={p.ink} strokeWidth="4.5" strokeLinejoin="round" />
              <path d="M96 204 C104 199 114 198 124 201" fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
              <circle cx="108" cy="209" r="8" fill={p.main} />
              <circle cx="105.4" cy="206.4" r="2" fill="#ffffff" opacity="0.6" />
              <circle cx="126" cy="220" r="7" fill="#ffd54a" />
              <circle cx="148" cy="218" r="7.5" fill="#3ec7e8" />
              <circle cx="165" cy="207" r="6" fill="#49c977" />
              <ellipse cx="102" cy="225" rx="7.5" ry="5.2" fill={p.light} stroke={p.ink} strokeWidth="3.5" />
            </g>
          )}

          {kind === 'researcher' && (
            <g>
              <path d="M216 192 L240 224" stroke={p.ink} strokeWidth="15" strokeLinecap="round" />
              <path d="M216 192 L240 224" stroke={p.main} strokeWidth="8" strokeLinecap="round" />
              <circle cx="192" cy="171" r="33" fill="rgba(255,255,255,0.34)" stroke={p.ink} strokeWidth="9" />
              <circle cx="192" cy="171" r="27" fill="none" stroke={p.light} strokeWidth="2.4" opacity="0.55" />
              <path d="M172 155 C178 147 188 143 198 144" fill="none" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
              <path d="M186 196 C196 199 204 194 209 186" fill="none" stroke={p.dark} strokeWidth="3.5" strokeLinecap="round" opacity="0.28" />
            </g>
          )}

          {kind === 'assistant' && (
            <g>
              <rect x="94" y="186" width="76" height="52" rx="11" fill="#fff6e4" stroke={p.ink} strokeWidth="4.5" />
              <path d="M102 192 H162" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
              <rect x="114" y="178" width="36" height="17" rx="8.5" fill={p.soft} stroke={p.ink} strokeWidth="4" />
              {[203, 216, 229].map((y, i) => (
                <g key={y}>
                  <circle cx="109" cy={y} r="6" fill={i === 2 ? '#fff6e4' : p.light} stroke={p.ink} strokeWidth="3" />
                  {i < 2 && <path d={`M106 ${y} l2.2 2.4 4-4.6`} fill="none" stroke={p.ink} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
                  <path d={`M124 ${y} H154`} stroke={p.ink} strokeWidth="4" strokeLinecap="round" opacity={i === 2 ? 0.22 : 0.45} />
                </g>
              ))}
            </g>
          )}

          {kind === 'coach' && (
            <g>
              <path d="M104 176 C108 194 118 202 130 208" fill="none" stroke={p.ink} strokeWidth="8" strokeLinecap="round" />
              <path d="M156 176 C152 194 142 202 130 208" fill="none" stroke={p.ink} strokeWidth="8" strokeLinecap="round" />
              <path d="M104 176 C108 194 118 202 130 208" fill="none" stroke={p.soft} strokeWidth="3.8" strokeLinecap="round" />
              <path d="M156 176 C152 194 142 202 130 208" fill="none" stroke={p.soft} strokeWidth="3.8" strokeLinecap="round" />
              <rect x="106" y="202" width="46" height="27" rx="13.5" fill={p.soft} stroke={p.ink} strokeWidth="4.5" />
              <circle cx="140" cy="215" r="6.5" fill={p.main} stroke={p.ink} strokeWidth="3" />
              <rect x="148" y="207" width="16" height="11" rx="5" fill={p.soft} stroke={p.ink} strokeWidth="4" />
              <path d="M115 209 H126" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
            </g>
          )}

          {kind === 'coder' && (
            <g>
              <rect x="84" y="174" width="92" height="48" rx="10" fill="#102a3a" stroke={p.ink} strokeWidth="4.5" />
              <path d="M92 180 H168" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.28" />
              <path d="M105 189 L95 198 L105 207" fill="none" stroke="#8fe6f0" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M155 189 L165 198 L155 207" fill="none" stroke="#8fe6f0" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M135 186 L126 210" fill="none" stroke="#ffe27a" strokeWidth="4.2" strokeLinecap="round" />
              <rect x="74" y="220" width="112" height="15" rx="7.5" fill={p.soft} stroke={p.ink} strokeWidth="4.5" />
            </g>
          )}

          {kind === 'marketer' && (
            <g>
              <path d="M166 190 L218 170 C228 166 236 174 236 184 V228 C236 238 228 246 218 242 L166 220 Z" fill="#fff1d2" stroke={p.ink} strokeWidth="4.5" strokeLinejoin="round" />
              <path d="M166 190 L218 170 C224 168 230 170 232 174 L176 196 Z" fill="#ffffff" opacity="0.45" />
              <path d="M226 190 V228" stroke={p.dark} strokeWidth="4" strokeLinecap="round" opacity="0.14" />
              <rect x="150" y="187" width="25" height="36" rx="11" fill={p.soft} stroke={p.ink} strokeWidth="4.5" />
              <path d="M155 194 V204" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" opacity="0.7" />
              <path d="M181 226 L189 250" stroke={p.ink} strokeWidth="15" strokeLinecap="round" />
              <path d="M181 226 L189 250" stroke={p.main} strokeWidth="8" strokeLinecap="round" />
            </g>
          )}

          {kind === 'lawyer' && (
            <g>
              <rect x="100" y="207" width="60" height="18" fill={p.soft} stroke={p.ink} strokeWidth="4" />
              <path d="M104 211 H150" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.65" />
              <circle cx="100" cy="216" r="10" fill={p.soft} stroke={p.ink} strokeWidth="4" />
              <circle cx="160" cy="216" r="10" fill={p.soft} stroke={p.ink} strokeWidth="4" />
              <circle cx="97" cy="213" r="2.2" fill="#ffffff" opacity="0.6" />
              <circle cx="130" cy="216" r="8" fill={p.main} stroke={p.ink} strokeWidth="3.2" />
              <path d="M130 212.5 V219.5 M126.8 216 H133.2" stroke={p.soft} strokeWidth="2.6" strokeLinecap="round" />
            </g>
          )}

          {kind === 'accountant' && (
            <g>
              <rect x="90" y="179" width="80" height="62" rx="13" fill="#123321" stroke={p.ink} strokeWidth="4.5" />
              <path d="M98 185 H160" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.25" />
              <rect x="100" y="188" width="60" height="16" rx="5" fill="#d8f7c8" />
              <path d="M108 196 H142" stroke={p.ink} strokeWidth="3.2" strokeLinecap="round" opacity="0.55" />
              {[0, 1, 2].map((col) =>
                [0, 1].map((row) => (
                  <rect
                    key={`${col}-${row}`}
                    x={101 + col * 20}
                    y={211 + row * 13}
                    width="14"
                    height="8"
                    rx="4"
                    fill={col === 2 && row === 1 ? p.soft : '#d8f7c8'}
                    opacity={col === 2 && row === 1 ? 1 : 0.86}
                  />
                )),
              )}
            </g>
          )}

          {kind === 'teacher' && (
            <g>
              <path d="M188 190 C170 181 152 194 156 214 C159 232 174 240 188 233 C202 240 217 232 220 214 C224 194 206 181 188 190 Z" fill="#ff5b5b" stroke={p.ink} strokeWidth="4.5" strokeLinejoin="round" />
              <path d="M188 190 C188 181 192 175 198 171" fill="none" stroke={p.ink} strokeWidth="5" strokeLinecap="round" />
              <path d="M195 177 C203 167 216 167 222 172 C215 182 203 184 195 177 Z" fill="#49c977" stroke={p.ink} strokeWidth="3.8" strokeLinejoin="round" />
              <path d="M168 201 C172 195 179 193 185 193" fill="none" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" opacity="0.65" />
              <path d="M172 224 C182 232 196 234 208 224" fill="none" stroke={p.dark} strokeWidth="4" strokeLinecap="round" opacity="0.22" />
            </g>
          )}
        </g>
      </svg>

      {!reduced && <canvas ref={canvasRef} className="jelly-burst-canvas" aria-hidden="true" />}
    </span>
  );
}
