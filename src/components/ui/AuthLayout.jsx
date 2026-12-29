import { Link } from 'react-router-dom'
import Brand from './Brand'

export default function AuthLayout({ children }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-6 overflow-hidden bg-ink px-4 py-8 text-chalk">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" />
      <div className="aurora -left-20 -top-20 h-80 w-80 bg-cat-fest/25" />
      <div className="aurora -bottom-24 -right-16 h-80 w-80 bg-amber/20" />
      <Link to="/" className="rise relative flex flex-col items-center gap-3 text-center">
        <Brand size="h-12 w-12" />
        <span className="text-xl font-semibold tracking-wide">MARSHAL</span>
        <span className="text-sm text-mist">Timetables that fix themselves.</span>
      </Link>
      <div className="rise relative flex w-full justify-center" style={{ '--i': 2 }}>{children}</div>
    </div>
  )
}
