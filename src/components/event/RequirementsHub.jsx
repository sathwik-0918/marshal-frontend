import { useState } from 'react';
import Panel from '../primitives/Panel';
import GenerateTimetablePanel from './GenerateTimetablePanel';
import GenerateExamPanel from './GenerateExamPanel';
import GenerateStructuredPanel from './GenerateStructuredPanel';

// Only a type with a working generator gets a `panel`. Add a new type here
// the day its generator actually exists - everything else renders as a
// disabled "Coming next" card instead of a button that leads nowhere.
const REQUIREMENT_TYPES = [
  { id: 'class', label: 'Class Timetable', panel: GenerateTimetablePanel },
  { id: 'multi_section', label: 'Multi-Section Timetable', panel: GenerateTimetablePanel },
  { id: 'exam', label: 'Exam Timetable', panel: GenerateExamPanel },
  { id: 'academic_calendar', label: 'Academic Calendar', panel: GenerateStructuredPanel },
  { id: 'crt', label: 'CRT / Training Program', panel: GenerateStructuredPanel },
  { id: 'mess', label: 'Hostel / Mess Menu', panel: GenerateStructuredPanel },
  { id: 'sports', label: 'Sports / Event Schedule', panel: GenerateStructuredPanel },
  { id: 'project', label: 'Project / Work Schedule', panel: GenerateStructuredPanel },
  { id: 'cultural', label: 'Cultural / College Events', panel: GenerateStructuredPanel },
  { id: 'custom', label: 'Custom / Other', panel: GenerateStructuredPanel },
];

const inputClass = 'w-full rounded-sm border border-border bg-panel-raised px-3 py-2 text-sm text-chalk';
const labelClass = 'block text-xs text-mist mb-1.5';

export default function RequirementsHub({ form, update, onCreated }) {
  const [typeId, setTypeId] = useState(null);
  const active = REQUIREMENT_TYPES.find((t) => t.id === typeId);

  if (!active) {
    return (
      <Panel>
        <h2 className="text-sm font-medium mb-3">What are you scheduling?</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {REQUIREMENT_TYPES.map((t) => (
            <button
              key={t.id}
              onClick={() => t.panel && setTypeId(t.id)}
              disabled={!t.panel}
              className={`rounded-sm border px-3 py-2.5 text-left text-sm transition-colors ${
                t.panel
                  ? 'border-border hover:border-amber/60 hover:bg-panel-raised text-chalk'
                  : 'border-border/50 text-mist/50 cursor-not-allowed'
              }`}
            >
              {t.label}
              {!t.panel && <span className="block text-[10px] text-mist/70 mt-0.5">Coming next</span>}
            </button>
          ))}
        </div>
      </Panel>
    );
  }

  const ActivePanel = active.panel;
  return (
    <Panel>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-medium">{active.label}</h2>
        <button onClick={() => setTypeId(null)} className="text-xs text-mist hover:text-chalk">
          Change type
        </button>
      </div>
      <div className="mb-4">
        <label className={labelClass}>Schedule name</label>
        <input className={inputClass} value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="e.g. CSM-III-C Weekly Timetable" />
      </div>
      <ActivePanel form={form} onCreated={onCreated} typeId={active.id} />
    </Panel>
  );
}
