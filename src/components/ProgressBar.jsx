// Speeds up slightly towards the end and never claims to be finished early
// (Harrison et al., "Rethinking the Progress Bar", UIST 2007).
export default function ProgressBar({ elapsed, expected, done, total, label }) {
  const t = elapsed / expected
  const timed = t < 1 ? 90 * t ** 1.25 : 90 + 8 * (1 - Math.exp(1 - t))
  const value = Math.round(Math.min(98, Math.max(timed, total ? (90 * done) / total : 0)))
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="h-2.5 overflow-hidden rounded-full bg-border">
      <div className="progress-stripes h-full rounded-full bg-amber transition-[width] duration-500" style={{ width: `${Math.max(3, value)}%` }} />
    </div>
  )
}
