import { useState } from 'react';
import Panel from '../primitives/Panel';
import Button from '../primitives/Button';
import { useApi } from '../../hooks/useApi';

const OBJECTIVES = [
  { id: 'compact', label: 'Compact - finish as early as possible' },
  { id: 'spread', label: 'Spread - more days between a group\'s exams' },
];

export default function GenerateExamPanel({ form, onCreated }) {
  const apiFetch = useApi();
  const [text, setText] = useState('');
  const [minGapDays, setMinGapDays] = useState('');
  const [objective, setObjective] = useState('compact');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [creating, setCreating] = useState(false);

  async function handleGenerate() {
    if (!text.trim()) return;
    setLoading(true); setError(null); setResult(null);
    try {
      const data = await apiFetch('/api/schedules/generate/exam/preview', {
        method: 'POST',
        body: JSON.stringify({ requirementText: text, minGapDays: minGapDays === '' ? null : Number(minGapDays), objective }),
      });
      if (!data.feasible) {
        setError(data.message);
        setResult({ diagnostics: data.diagnostics, notes: data.notes });
      } else {
        setResult(data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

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
        Describe the exams - subjects, which sections/branches share a paper, the exam window,
        sessions and their timings, and anything pinned to a specific date. MARSHAL's solver
        places everything with a constraint model and independently re-checks the result before
        showing it - it won't guess a clash-free timetable that silently clashes.
      </p>
      <textarea
        className="w-full rounded-sm border border-border bg-panel-raised px-3 py-2 text-sm text-chalk mb-3"
        rows={8} value={text} onChange={(e) => setText(e.target.value)}
        placeholder={`e.g. CSE-A and CSE-B share: Operating Systems, Computer Networks, DAA...\nExams from 12 Jan to 24 Jan 2026, Sundays off. Forenoon 10:00-12:00, Afternoon 14:00-16:00.\nMaths is fixed for 12 Jan forenoon for everyone.`}
      />
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <label className="block text-xs text-mist mb-1.5">Free days between a group's exams</label>
          <select className="w-full rounded-sm border border-border bg-panel-raised px-3 py-2 text-sm text-chalk"
            value={minGapDays} onChange={(e) => setMinGapDays(e.target.value)}>
            <option value="">From my text</option>
            <option value="0">0 - back-to-back allowed</option>
            <option value="1">1 free day</option>
            <option value="2">2 free days</option>
            <option value="3">3 free days</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-mist mb-1.5">Objective</label>
          <select className="w-full rounded-sm border border-border bg-panel-raised px-3 py-2 text-sm text-chalk"
            value={objective} onChange={(e) => setObjective(e.target.value)}>
            {OBJECTIVES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
      </div>
      {error && <p className="text-sm text-critical mb-3">{error}</p>}
      <Button variant="primary" onClick={handleGenerate} disabled={!text.trim() || loading}>
        {loading ? 'Solvingâ€¦' : 'Generate exam timetable'}
      </Button>

      {result && !result.rows && (result.diagnostics?.length > 0 || result.notes?.length > 0) && (
        <div className="mt-4 rounded-sm border border-critical/40 bg-critical/10 p-3 text-xs space-y-1">
          {result.diagnostics?.map((d, i) => <p key={`d${i}`} className="text-critical">{d}</p>)}
          {result.notes?.map((n, i) => <p key={`n${i}`} className="text-mist">{n}</p>)}
        </div>
      )}
      {result?.rows && (
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-mist">
            <span className="rounded-sm bg-success/10 text-success px-2 py-1 font-medium">
              {result.verified ? 'Verified - no clashes' : 'Not independently verified'}
            </span>
            <span>
              {result.stats?.exams_placed} exam(s) Â· {result.stats?.activities_created} sitting(s) Â· {result.stats?.days_used} day(s) used
            </span>
            {result.gap_achieved != null && (
              <span>
                Gap achieved: {result.gap_achieved} day(s)
                {result.gap_requested > result.gap_achieved ? ` (asked for ${result.gap_requested})` : ''}
              </span>
            )}
          </div>
          {result.notes?.length > 0 && (
            <div className="mb-3 space-y-1 text-[11px] text-warning">
              {result.notes.map((n, i) => <p key={i}>{n}</p>)}
            </div>
          )}
          <Panel>
            <div className="space-y-1.5 max-h-[40vh] overflow-y-auto">
              {[...result.rows].sort((a, b) => a.scheduledStart.localeCompare(b.scheduledStart)).map((r, i) => (
                <div key={i} className="flex items-center justify-between rounded-sm bg-panel-raised px-3 py-2 text-sm">
                  <span>{r.title}</span>
                  <span className="text-xs text-mist">{r.scheduledStart.slice(0, 16).replace('T', ' ')} Â· {r.durationMinutes}m</span>
                </div>
              ))}
            </div>
          </Panel>
          <Button variant="primary" className="mt-4" onClick={handleCreate} disabled={creating}>
            {creating ? 'Creatingâ€¦' : 'Create schedule'}
          </Button>
        </div>
      )}
    </div>
  );
}
