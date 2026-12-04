/** JobSeeky logo: a magnifying glass (seeking) with a tick inside (applied). Same drawing as public/icon.svg. */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="14" fill="#1b64be" />
      <circle cx="28" cy="28" r="13" fill="none" stroke="#fff" strokeWidth="5" />
      <path d="M37.5 37.5 48 48" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M22 28.5 26.5 33 34.5 24" fill="none" stroke="#7fd4a0" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark size={size} />
      <span className="text-lg font-semibold tracking-tight text-ink">
        Job<span className="text-primary">Seeky</span>
      </span>
    </span>
  );
}
