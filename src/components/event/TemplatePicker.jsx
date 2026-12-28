import { useState } from 'react';
import Button from '../primitives/Button';
import { blanks, buildTemplate, fill } from './timetableTemplates';

const field = 'min-h-11 w-full rounded-sm border border-border bg-panel-raised px-3 text-sm text-chalk';

// Start from a ready-made text, then change names in boxes instead of editing it.
// `year` is fixed when adding a year; `children` is the text box.
export default function TemplatePicker({ text, onText, year, children }) {
  const [picked, setPicked] = useState('2');
  const [names, setNames] = useState({});
  const chosen = year || picked;
  const open = blanks(text);
  const typed = Object.values(names).some((v) => v.trim());

  function use(count) {
    if (text.trim() && !window.confirm('Replace what is in the box with this template?')) return;
    setNames({});
    onText(buildTemplate(chosen, count));
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-xs text-mist">Start from a template:</span>
        {!year && (
          <select aria-label="Year" value={picked} onChange={(e) => setPicked(e.target.value)} className="min-h-11 rounded-sm border border-border bg-panel-raised px-3 text-sm text-chalk">
            <option value="2">2nd year</option>
            <option value="3">3rd year</option>
            <option value="4">4th year</option>
            <option value="1">1st year</option>
          </select>
        )}
        {[3, 6].map((count) => (
          <Button key={count} size="sm" variant="secondary" className="min-h-11" onClick={() => use(count)}>{count} sections</Button>
        ))}
      </div>
      {!year && <p className="mb-2 text-xs text-mist">Need all three years? Create 2nd year first, then open it and use “Add a year” for 3rd and 4th.</p>}

      {children}

      {open.length > 0 && (
        <details className="mb-3 rounded-md border border-border px-3 py-2">
          <summary className="min-h-11 cursor-pointer py-2 text-sm text-chalk">Fill in teachers, rooms and subjects ({open.length})</summary>
          <p className="mb-2 text-xs text-mist">Leave a box empty to keep the name shown. To remove a subject, delete its line in the text above.</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {open.map((key) => (
              <label key={key} className="text-xs text-mist">{key}
                <input className={field} value={names[key] || ''} onChange={(e) => setNames((n) => ({ ...n, [key]: e.target.value }))} />
              </label>
            ))}
          </div>
          <Button size="sm" variant="primary" className="mt-3 min-h-11" disabled={!typed} onClick={() => { onText(fill(text, names)); setNames({}); }}>Put these names in</Button>
        </details>
      )}
    </div>
  );
}
