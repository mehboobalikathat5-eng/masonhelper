import { BrickWall } from 'lucide-react'

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${light ? 'text-white' : 'text-foreground'}`}>
      <span
        className={`grid size-10 place-items-center rounded-xl shadow-sm ${
          light
            ? 'bg-[var(--brand-cyan)] text-white'
            : 'bg-[var(--brand-navy)] text-white'
        }`}
        aria-hidden="true"
      >
        <BrickWall className="size-5" strokeWidth={2.2} />
      </span>
      <span className="font-display text-[1.45rem] font-bold leading-none tracking-wide uppercase">
        Mason <span className="text-[var(--brand-cyan)]">&amp;</span> Helper
      </span>
    </span>
  )
}
