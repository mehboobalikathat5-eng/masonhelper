import { useId, type MouseEventHandler } from 'react'

export interface VerificationTickProps {
  /** True only when the worker has purchased / been verified for the ₹399 tick. */
  verified: boolean
  /** Visual size of the badge icon. */
  size?: 'sm' | 'md' | 'lg'
  hi?: boolean
  /** When provided on an unverified (white) tick, renders a clickable button to open the ₹399 modal. */
  onClick?: MouseEventHandler<HTMLButtonElement>
  className?: string
}

const SIZE_CLASSES: Record<NonNullable<VerificationTickProps['size']>, string> = {
  sm: 'size-[18px]',
  md: 'size-5',
  lg: 'size-6',
}

function TickSealSvg({ verified, sizeClass }: { verified: boolean; sizeClass: string }) {
  const gradId = useId()
  if (verified) {
    // Rich metallic Gold Verified Seal for ₹399 verified workers.
    return (
      <svg viewBox="0 0 24 24" className={`${sizeClass} shrink-0 drop-shadow-[0_1px_2px_rgba(180,83,9,0.45)]`} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="45%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
        </defs>
        <path
          fill={`url(#${gradId})`}
          stroke="#92400e"
          strokeWidth="0.6"
          d="M12 1.6l2.35 1.85 2.98-.14 1.05 2.8 2.62 1.45-.58 2.93 1.45 2.62-1.85 2.35.14 2.98-2.8 1.05-1.45 2.62-2.93-.58-2.62 1.45-2.35-1.85-2.98.14-1.05-2.8-2.62-1.45.58-2.93L2.13 10.5l1.85-2.35-.14-2.98 2.8-1.05 1.45-2.62 2.93.58L12 1.6z"
        />
        <path
          d="M8.1 12.2l2.6 2.65 5.25-5.4"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }

  // Crisp White Tick Seal (subtle slate border & check so it stays clear on white or cyan backgrounds).
  return (
    <svg viewBox="0 0 24 24" className={`${sizeClass} shrink-0 drop-shadow-[0_1px_1px_rgba(7,36,61,0.18)]`} aria-hidden="true">
      <path
        fill="#ffffff"
        stroke="#64748b"
        strokeWidth="1.35"
        d="M12 1.6l2.35 1.85 2.98-.14 1.05 2.8 2.62 1.45-.58 2.93 1.45 2.62-1.85 2.35.14 2.98-2.8 1.05-1.45 2.62-2.93-.58-2.62 1.45-2.35-1.85-2.98.14-1.05-2.8-2.62-1.45.58-2.93L2.13 10.5l1.85-2.35-.14-2.98 2.8-1.05 1.45-2.62 2.93.58L12 1.6z"
      />
      <path
        d="M8.1 12.2l2.6 2.65 5.25-5.4"
        fill="none"
        stroke="#475569"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function VerificationTick({
  verified,
  size = 'md',
  hi = true,
  onClick,
  className = '',
}: VerificationTickProps) {
  const sizeClass = SIZE_CLASSES[size]

  if (verified) {
    const label = hi ? 'सत्यापित गोल्ड टिक (₹399)' : 'Verified Gold Tick (₹399)'
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center ${className}`}
        title={label}
        aria-label={label}
      >
        <TickSealSvg verified sizeClass={sizeClass} />
      </span>
    )
  }

  const label = onClick
    ? hi
      ? 'व्हाइट टिक — ₹399 Gold/Blue Tick खरीदें'
      : 'White Tick — Buy ₹399 Gold/Blue Tick'
    : hi
      ? 'अभी सत्यापित नहीं (₹399 सत्यापन बाकी)'
      : 'Not verified yet (₹399 verification pending)'

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={label}
        aria-label={label}
        className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-cyan)] ${className}`}
      >
        <TickSealSvg verified={false} sizeClass={sizeClass} />
      </button>
    )
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      title={label}
      aria-label={label}
    >
      <TickSealSvg verified={false} sizeClass={sizeClass} />
    </span>
  )
}
