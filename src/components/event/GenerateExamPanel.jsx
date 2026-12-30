import { Fragment, useState } from 'react';
import { Busy } from '../ui/Busy';
import Panel from '../primitives/Panel';
import Button from '../primitives/Button';
import { useApi } from '../../hooks/useApi';

const fieldClass = 'w-full rounded-sm border border-border bg-panel-raised px-3 py-2 text-sm text-chalk';

function Understood({ data, notes }) {
  return (
    <details open className="mt-4 rounded-sm border border-border bg-panel-raised p-3 text-xs">
      <summary className="cursor-pointer text-sm font-medium text-chalk">What I understood</summary>
      <dl className="mt-2 grid grid-cols-[130px_1fr] gap-x-3 gap-y-1">
        {data.rules.map((r) => (
          <Fragment key={r.label}>
            <dt className="text-mist">{r.label}</dt>
            <dd className="text-chalk">{r.value}{r.assumed && <span className="ml-2 text-warning">assumed</span>}</dd>
          </Fragment>
        ))}
      </dl>
      <p className="mt-3 text-mist">{data.papers.length} paper(s)</p>
      <ul className="mt-1 space-y-0.5">
        {data.papers.map((p, i) => (
          <li key={i} className="text-chalk">
            {p.subject} <span className="text-mist">— {p.groups}{p.limits ? ` · ${p.limits}` : ''}</span>
          </li>
        ))}
      </ul>
      {notes?.length > 0 && (
        <div className="mt-3 space-y-1">
          {notes.map((n, i) => <p key={i} className={n.startsWith('NOT APPLIED') ? 'text-critical' : 'text-mist'}>{n}</p>)}
        </div>
      )}
    </details>
  );
}

export default function GenerateExamPanel({ form, onCreated }) {
  const apiFetch = useApi();
  const [text, setText] = useState('');
  const [minGapDays, setMinGapDays] = useState('');
  const [objective, setObjective] = useState('compact');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [creating, setCreating] = useState(false);

  // Any edit makes the shown result stale.
  const edit = (setter) => (e) => { setter(e.target.value); setResult(null); setError(null); };

  async function run(body) {
    setLoading(true); setError(null); setResult(null);
    try {
      const data = await apiFetch('/api/schedules/generate/exam/preview', { method: 'POST', body: JSON.stringify(body) });
      if (!data.feasible) setError(data.message);
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const handleGenerate = () => run({
    requirementText: text, minGapDays: minGapDays === '' ? null : Number(minGapDays), objective,
  });
  const applySuggestion = (s) => run({ spec: result.spec, notes: result.specNotes, changes: s.changes });

  async function handleCreate() {
    if (!form.name?.trim()) { setError('Give this schedule a name above before creating it.'); return; }
    if (!result?.rows?.length) return;
    setCreating(true); setError(null);
    try {
      const created = await apiFetch('/api/schedules/from-file/confirm', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          rows: result.rows,
          referenceEntries: result.referenceEntries || [],
          additionalNotes: result.additionalNotes || '',
          plannerSpec: { kind: 'exam', spec: result.spec },
          detectedScheduleType: result.detectedScheduleType,
          orgContext: result.orgContext || {},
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
      <p className="text-xs text-mist mb-3">
        Describe the subjects, which sections share a paper, the exam window, session timings and
        anything pinned to a date. A constraint solver places the papers and a separate check verifies the result.
      </p>
      <textarea
        className={`${fieldClass} mb-3`}
        rows={8} value={text} onChange={edit(setText)}
        placeholder={'e.g. CSE-A and CSE-B share: Operating Systems, Computer Networks, DAA.\nExams 11 to 23 January 2027, Sundays off. Forenoon 10:00-12:00, Afternoon 14:00-16:00.\nAt least one free day between exams.'}
      />
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <label className="block text-xs text-mist mb-1.5">Free days between a group's exams</label>
          <select className={fieldClass} value={minGapDays} onChange={edit(setMinGapDays)}>
            <option value="">From my text</option>
            <option value="0">0 - back-to-back allowed</option>
            <option value="1">1 free day</option>
            <option value="2">2 free days</option>
            <option value="3">3 free days</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-mist mb-1.5">Objective</label>
          <select className={fieldClass} value={objective} onChange={edit(setObjective)}>
            <option value="compact">Compact - finish early</option>
            <option value="spread">Spread - avoid back-to-back days</option>
          </select>
        </div>
      </div>
      {error && <p className="text-sm text-critical mb-3">{error}</p>}
      <Button variant="primary" onClick={handleGenerate} disabled={!text.trim() || loading}>
        <Busy on={Boolean(loading)} label="Solving">Generate exam timetable</Busy>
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
              <Button key={i} size="sm" variant="secondary" onClick={() => applySuggestion(s)} disabled={loading}>{s.label}</Button>
            ))}
          </div>
        </div>
      )}

      {result?.understood && <Understood data={result.understood} notes={result.notes} />}

      {result?.rows && (
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-mist">
            <span className="rounded-sm bg-success/10 text-success px-2 py-1 font-medium">
              {result.verified ? 'Verified - no clashes' : 'Not independently verified'}
            </span>
            <span>{result.stats?.exams_placed} exam(s) · {result.stats?.activities_created} sitting(s) · {result.stats?.days_used} day(s)</span>
          </div>
          <Panel>
            <div className="space-y-1.5 max-h-[40vh] overflow-y-auto">
              {[...result.rows].sort((a, b) => a.scheduledStart.localeCompare(b.scheduledStart)).map((r, i) => (
                <div key={i} className="flex items-center justify-between rounded-sm bg-panel-raised px-3 py-2 text-sm">
                  <span>{r.title}</span>
                  <span className="text-xs text-mist">{r.scheduledStart.slice(0, 16).replace('T', ' ')} · {r.durationMinutes}m</span>
                </div>
              ))}
            </div>
          </Panel>
          <Button variant="primary" className="mt-4" onClick={handleCreate} disabled={creating}>
            <Busy on={Boolean(creating)} label="Creating">Create schedule</Busy>
          </Button>
        </div>
      )}
    </div>
  );
}
