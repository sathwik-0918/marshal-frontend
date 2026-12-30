// Every "please wait" in the app is the cube. No words on screen; `label` is for screen readers.
import CubeLoader from './CubeLoader'

// In a button: the words stay in place (hidden), so the button never changes size.
export function Busy({ on, label, children }) {
  return (
    <span className="relative inline-flex items-center justify-center">
      <span className={`inline-flex items-center gap-2 ${on ? 'invisible' : ''}`}>{children}</span>
      {on && <span className="absolute inset-0 flex items-center justify-center"><CubeLoader size={28} theme="dark" label={label} /></span>}
    </span>
  )
}

// In a chat or a heading, where a reply or a number is on its way.
export const InlineCube = ({ label, size = 'clamp(36px, 6vmin, 56px)' }) => <CubeLoader size={size} theme="dark" label={label} />

// In place of a whole block that has not arrived yet.
export const BlockCube = ({ label, className = 'py-8', size = 'clamp(64px, 12vmin, 140px)' }) => (
  <div className={`flex w-full justify-center ${className}`}><CubeLoader size={size} theme="dark" label={label} /></div>
)
