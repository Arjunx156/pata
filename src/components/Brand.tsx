// The pin mark from the favicon, drawn inline so it can take any colour.
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg className="logo" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="var(--logo-bg, #0a4da2)" />
      <path
        d="M32 12c-8.3 0-15 6.5-15 14.6C17 37.5 32 52 32 52s15-14.5 15-25.4C47 18.5 40.3 12 32 12z"
        fill="var(--logo-fg, #fff)"
      />
      <circle cx="32" cy="26.5" r="5.5" fill="var(--logo-bg, #0a4da2)" />
    </svg>
  );
}

export function BackBar({ onBack, extra }: { onBack: () => void; extra?: React.ReactNode }) {
  return (
    <header className="bar">
      <button type="button" className="back" onClick={onBack}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path
            d="M15 5l-7 7 7 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="brandmark">Pata</span>
      </button>
      {extra}
    </header>
  );
}
