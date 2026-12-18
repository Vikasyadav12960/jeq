interface IconProps {
  size?: number;
  className?: string;
}

const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
};

export function SwapIcon({ size = 20, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base}>
      <path d="M4 8h13l-3-3" />
      <path d="M20 16H7l3 3" />
    </svg>
  );
}

export function ArrowIcon({ size = 20, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

export function MenuIcon({ size = 22, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base}>
      <path d="M4 8h16M4 16h16" />
    </svg>
  );
}

export function CloseIcon({ size = 22, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

export function CopyIcon({ size = 20, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base}>
      <rect x="8" y="8" width="11" height="12" rx="3" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2" />
    </svg>
  );
}

export function CheckIcon({ size = 20, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base} strokeWidth={2.6}>
      <path d="m5 12.5 4.5 4.5L19 7" />
    </svg>
  );
}

export function PlusIcon({ size = 22, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base} strokeWidth={2.6}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function MinusIcon({ size = 22, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base} strokeWidth={2.6}>
      <path d="M5 12h14" />
    </svg>
  );
}

export function SendIcon({ size = 20, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base}>
      <path d="M21 3 10.5 13.5" />
      <path d="M21 3 14.5 21l-4-7.5L3 9.5 21 3Z" />
      <path d="M11 13.5 14.5 21" />
    </svg>
  );
}

export function PauseIcon({ size = 20, className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base}>
      <path d="M9 6v12M15 6v12" />
    </svg>
  );
}

export function SocialIcon({
  kind,
  size = 18,
  className,
}: IconProps & { kind: 'linkedin' | 'x' | 'instagram' }) {
  if (kind === 'linkedin') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base} strokeWidth={1.9}>
        <rect x="3" y="3" width="18" height="18" rx="4.5" />
        <path d="M8 10.5V17M8 7.4v.2M12 17v-3.6c0-1.6 1.1-2.6 2.5-2.6S17 11.8 17 13.4V17" />
      </svg>
    );
  }
  if (kind === 'x') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base} strokeWidth={1.9}>
        <path d="M5 4h4.2l4.1 5.6L17.8 4H19l-5.5 6.8L19.6 20h-4.2l-4.6-6.3L6 20H4.7l5.8-7.2z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base} strokeWidth={1.9}>
      <rect x="3" y="3" width="18" height="18" rx="5.2" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function TrustIcon({ kind, size = 24, className }: IconProps & { kind: 'work' | 'own' | 'forget' }) {
  if (kind === 'work') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base}>
        <path d="M5 4h10l4 4v12H5z" />
        <path d="M8 10h8M8 14h5" />
        <circle cx="16.5" cy="16.5" r="3.2" fill="var(--boss-bg, #24143a)" />
        <path d="m18.8 18.8 2 2" />
      </svg>
    );
  }
  if (kind === 'own') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base}>
        <path d="M4 5h16v11H9l-4 3v-3H4z" />
        <path d="M12 8.5v3.2" />
        <circle cx="12" cy="14" r="0.6" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} {...base}>
      <path d="m5 16 9-9 4 4-9 9H5z" />
      <path d="m12.5 8.5 4 4" />
      <path d="M14 5h5v5" />
      <path d="M4 21h9" />
    </svg>
  );
}
