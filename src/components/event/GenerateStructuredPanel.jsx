import { useState } from 'react';
import { Busy } from '../ui/Busy';
import Panel from '../primitives/Panel';
import Button from '../primitives/Button';
import { useApi } from '../../hooks/useApi';
import ScheduleVisual from './ScheduleVisual';

const CONFIG = {
  sports: {
    intro: 'State the sport, format (round robin, knockout, groups + knockout), teams, dates, playing hours and grounds.',
    placeholder: 'e.g. Volleyball knockout: CSE, ECE, EEE, MECH, CIVIL, IT. 11 to 16 January 2027, 9:00 to 17:00, one ground.',
  },
  mess: {
    intro: 'List each meal with its dishes and time, what is served every time, and any rules.',
    placeholder: 'e.g. Breakfast 7:30-9:00, one of: Idli, Dosa, Puri, Upma.\nLunch 12:30-14:00, always Rice, Dal; two of: Aloo Fry, Paneer, Chicken Curry, Cabbage.\nChicken only on Wednesday and Sunday.',
  },
  academic_calendar: {
    intro: 'State the start date, the phases in order with their length, holidays and any limits.',
    placeholder: 'e.g. Term starts 11 January 2027. Instruction 8 weeks, mid exams 6 days, instruction 8 weeks, preparation break 1 week, end exams 2 weeks. Sundays off. Holiday: 26 January 2027.',
  },
  project: {
    intro: 'List tasks with working days, what each waits for, and who does it. Add a deadline if you have one.',
    placeholder: 'e.g. Project starts 4 January 2027. Requirements 3 days (Ravi). UI design 4 days after Requirements (Meena). Backend 6 days after Requirements (Ravi)...',
  },
  crt: {
    intro: 'State batches, modules with hours and trainers, dates, session times and rooms.',
    placeholder: 'e.g. CRT for CSE-A and CSE-B from 4 to 23 January 2027. Aptitude 18 hours by Ravi; Coding 24 hours by Meena...',
  },
  cultural: {
    intro: 'State the date, hours, stages and each act with its length and performers.',
    placeholder: 'e.g. Fest on 15 January 2027, 9:00 to 17:00, lunch 13:00-14:00, stages: Main Stage, Open Air. Inauguration 30 min first...',
  },
  custom: {
    intro: 'Anything else: list items with length, people, rooms and order.',
    placeholder: 'e.g. Lab vivas on 18 January 2027, 9:30 to 16:30, rooms Lab 13 and Lab 14. DBMS viva 120 min by Anitha...',
  },
};

const noteClass = (n) => (n.startsWith('NOT APPLIED') ? 'text-critical' : n.startsWith('Assumed') ? 'text-warning' : 'text-mist');

export default function GenerateStructuredPanel({ form, onCreated, typeId }) {
  const config = CONFIG[typeId];
  const apiFetch = useApi();
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [creating, setCreating] = useState(false);

  async function run(body) {
    setLoading(true); setError(null); setResult(null);
    try {
      const data = await apiFetch(`/api/schedules/generate/structured/${typeId}/preview`, { method: 'POST', body: JSON.stringify(body) });
      if (!data.feasible) setError(data.message);
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate() {
    if (!form.name?.trim()) { setError('Give this schedule a name above before creating it.'); return; }
    setCreating(true); setError(null);
    try {
      const created = await apiFetch('/api/schedules/from-file/confirm', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          startDate: form.startDate || result.startDate,
          endDate: form.endDate || result.endDate,
          rows: result.rows,
          referenceEntries: result.referenceEntries,
          additionalNotes: [result.additionalNotes, ...(result.notes || [])].filter(Boolean).join('\n'),
          plannerSpec: { kind: typeId, spec: result.spec },
          detectedScheduleType: result.detectedScheduleType,
          orgContext: {},
        }),
      });
      onCreated(created.schedule._id);
    } catch (err) {
      setError(err.message);
      setCreating(false);
    }
  }

  return (
    <div>
      <p className="text-xs text-mist mb-3">{config.intro}</p>
      <textarea
        className="w-full rounded-sm border border-border bg-panel-raised px-3 py-2 text-sm text-chalk mb-3"
        rows={8} value={text} placeholder={config.placeholder}
        onChange={(e) => { setText(e.target.value); setResult(null); setError(null); }}
      />
      {error && <p className="text-sm text-critical mb-3">{error}</p>}
      <Button variant="primary" onClick={() => run({ requirementText: text })} disabled={!text.trim() || loading}>
        <Busy on={Boolean(loading)} label="Solving">Generate</Busy>
      </Button>

      {result && !result.feasible && (
        <div className="mt-4 space-y-2">
          {result.diagnostics?.length > 0 && (
            <div className="rounded-sm border border-critical/40 bg-critical/10 p-3 text-xs text-critical space-y-1">
              {result.diagnostics.map((d, i) => <p key={i}>{d}</p>)}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {result.suggestions?.map((s, i) => (
              <Button key={i} size="sm" variant="secondary" disabled={loading}
                onClick={() => run({ spec: result.spec, notes: result.spec_notes, changes: s.changes })}>{s.label}</Button>
            ))}
          </div>
        </div>
      )}

      {result?.understood?.length > 0 && (
        <details open className="mt-4 rounded-sm border border-border bg-panel-raised p-3 text-xs">
          <summary className="cursor-pointer text-sm font-medium text-chalk">What I understood</summary>
          <div className="mt-2 space-y-1">
            {result.understood.map(([label, value], i) => (
              <p key={i} className="text-chalk"><span className="text-mist">{label}: </span>{value}</p>
            ))}
            {result.notes?.map((n, i) => <p key={`n${i}`} className={noteClass(n)}>{n}</p>)}
          </div>
        </details>
      )}

      {result?.feasible && <div className="mt-4"><ScheduleVisual type={result.detectedScheduleType} items={result.rows} /></div>}

      {result?.preview?.map((table, t) => (
        <div key={t} className="mt-4">
          <h3 className="mb-2 text-sm font-medium">{table.heading}</h3>
          <Panel>
            <div className="max-h-[45vh] overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-mist">
                  <tr>{table.columns.map((c) => <th key={c} className="px-2 py-1 font-medium">{c}</th>)}</tr>
                </thead>
                <tbody>
                  {table.rows.map((row, i) => (
                    <tr key={i} className="border-t border-border align-top">
                      {row.map((cell, j) => <td key={j} className="px-2 py-1.5 text-chalk">{cell}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      ))}

      {result?.feasible && (
        <Button variant="primary" className="mt-4" onClick={handleCreate} disabled={creating}>
          <Busy on={Boolean(creating)} label="Creating">Create schedule</Busy>
        </Button>
      )}
    </div>
  );
}
