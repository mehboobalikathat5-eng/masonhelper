import { useId, type MouseEventHandler } from 'react'
import { isAndroidApp } from '@/lib/androidApp'

export interface VerificationTickProps {
  /** True only when the worker has purchased / been verified for the ₹399 tick. */
  verified: boolean
  /** Visual size of the badge icon. */
  size?: 'sm' | 'md' | 'lg' | 'xl'
  hi?: boolean
  /** When provided on an unverified (white) tick, renders a clickable button to open the ₹399 modal. */
  onClick?: MouseEventHandler<HTMLButtonElement>
  className?: string
}

const SIZE_CLASSES: Record<NonNullable<VerificationTickProps['size']>, string> = {
  sm: 'size-[19px]',
  md: 'size-[22px]',
  lg: 'size-6',
  xl: 'size-11',
}

function TickSealSvg({ verified, sizeClass }: { verified: boolean; sizeClass: string }) {
  const gradId = useId()
  if (verified) {
    // Crisp perfectly round metallic Gold Verified badge for ₹399 verified workers.
    return (
      <svg
        viewBox="0 0 24 24"
        className={`${sizeClass} shrink-0 drop-shadow-[0_1px_2px_rgba(146,64,14,0.4)]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="48%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
        </defs>
        <circle cx="12" cy="12" r="10.4" fill={`url(#${gradId})`} stroke="#92400e" strokeWidth="0.9" />
        <circle cx="12" cy="12" r="8.7" fill="none" stroke="rgba(255,255,255,0.48)" strokeWidth="0.8" />
        <path
          d="M7.6 12.35l2.9 2.9 5.9-6.1"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.55"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }

  // Crisp perfectly round White Tick badge (clear slate ring + subtle inner rim so it reads sharply on white or light-cyan surfaces).
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${sizeClass} shrink-0 drop-shadow-[0_1px_1px_rgba(7,36,61,0.14)]`}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10.2" fill="#ffffff" stroke="#64748b" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="8.2" fill="none" stroke="#e2e8f0" strokeWidth="0.75" />
      <path
        d="M7.6 12.35l2.9 2.9 5.9-6.1"
        fill="none"
        stroke="#334155"
        strokeWidth="2.35"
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
  const inAndroidApp = isAndroidApp()
  // Play Store app: no purchase prompts/prices for the paid tick.
  if (inAndroidApp) onClick = undefined

  if (verified) {
    const label = inAndroidApp
      ? (hi ? 'सत्यापित गोल्ड टिक' : 'Verified Gold Tick')
      : hi ? 'सत्यापित गोल्ड टिक (₹399)' : 'Verified Gold Tick (₹399)'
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

  const label = inAndroidApp
    ? hi
      ? 'अभी सत्यापित नहीं'
      : 'Not verified yet'
    : onClick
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
