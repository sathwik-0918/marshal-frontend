import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { splitTeachers } from '../../utils/subjects';

// The tapped class springs out of the grid like a released key and shows everything in full.
export default function ClassPopup({ item, from, time, onClose }) {
  const button = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    button.current?.focus({ preventScroll: true });
    const key = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); before?.focus?.({ preventScroll: true }); };
  }, [onClose]);
  const teachers = splitTeachers(item.meta.faculty);

  return createPortal(
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={item.title} onClick={(e) => e.stopPropagation()}
        style={{ '--dx': `${from.x - window.innerWidth / 2}px`, '--dy': `${from.y - window.innerHeight / 2}px` }}
        className="key-release max-h-[85dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-b-4 border-amber bg-panel-raised p-5 text-chalk shadow-2xl shadow-black/60 [overflow-wrap:anywhere]">
        <div className="flex items-start justify-between gap-3">
          <p className="pt-1 text-xs text-amber">{time}</p>
          <button ref={button} type="button" onClick={onClose} aria-label="Close" className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-mist hover:text-chalk"><X size={18} /></button>
        </div>
        <h3 className="mt-2 text-xl font-semibold leading-snug">{item.title}</h3>
        {teachers.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {teachers.map((name) => <li key={name} className="rounded-md bg-panel px-3 py-2 text-sm">{name}</li>)}
          </ul>
        )}
        {(item.venue || item.meta.section) && (
          <p className="mt-3 text-sm text-mist">{[item.meta.section && `Section ${item.meta.section}`, item.venue].filter(Boolean).join(' \u00B7 ')}</p>
        )}
      </div>
    </div>,
    document.body,
  );
}
