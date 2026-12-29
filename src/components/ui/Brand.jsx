export default function Brand({ size = 'h-8 w-8' }) {
  return (
    <span aria-hidden="true" className={`grid ${size} shrink-0 grid-cols-2 gap-[3px] rounded-md bg-amber p-[5px] shadow-lg shadow-amber/30`}>
      <i className="rounded-[2px] bg-ink" /><i className="rounded-[2px] bg-ink/40" />
      <i className="rounded-[2px] bg-ink/40" /><i className="rounded-[2px] bg-ink" />
    </span>
  )
}
