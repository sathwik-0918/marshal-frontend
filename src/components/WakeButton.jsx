import { openDoor } from '../lib/engine';

export default function WakeButton() {
  return (
    <div className="space-y-1">
      <button type="button" onClick={openDoor} className="min-h-11 w-full rounded-sm bg-amber px-3 text-xs font-semibold text-ink transition active:scale-95 md:text-sm">Wake it now</button>
      <p className="text-[11px] text-mist">Opens a small page that wakes the assistant. Come back here after.</p>
    </div>
  );
}
