import CircusProgress from './CircusProgress'

// Speeds up slightly towards the end and never claims to be finished early
// (Harrison et al., "Rethinking the Progress Bar", UIST 2007).
export default function ProgressBar({ elapsed, expected, done, total, label, height, surface = 'var(--color-panel-raised)' }) {
  const t = elapsed / expected
  const timed = t < 1 ? 90 * t ** 1.25 : 90 + 8 * (1 - Math.exp(1 - t))
  const value = Math.round(Math.min(98, Math.max(timed, total ? (90 * done) / total : 0)))
  // --glint is the outline around the joker; it has to match what is behind him.
  return <CircusProgress value={value} label={label} theme="dark" height={height} style={{ '--glint': surface }} />
}
