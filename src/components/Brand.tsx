import { BrickWall } from 'lucide-react'

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${light ? 'text-primary-foreground' : 'text-foreground'}`}>
      <span className="grid size-10 place-items-center rounded-md border border-primary bg-primary text-primary-foreground" aria-hidden="true">
        <BrickWall className="size-6" strokeWidth={2} />
      </span>
      <span className="font-display text-[1.45rem] font-bold leading-none tracking-tight">Mason <span className="text-primary">&amp;</span> Helper</span>
    </span>
  )
}
