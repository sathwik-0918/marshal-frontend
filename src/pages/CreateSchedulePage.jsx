import { useState } from 'react';
import TeacherFixes from '../components/event/TeacherFixes';
import TimetableCheck from '../components/event/TimetableCheck';
import { sectionsWithoutTeachers } from '../utils/timetableChecks';
import { cleanTimetable, entryProblems, removeTitles, renameTeacher, teacherProblems, withFaculty } from '../utils/teacherNames';
import { Busy } from '../components/ui/Busy';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileUp, Sparkles, CloudUpload } from 'lucide-react';
import AppShell from '../layouts/AppShell';
import Panel from '../components/primitives/Panel';
import Button from '../components/primitives/Button';
import CsvPreviewRow, { validateRowClientSide } from '../components/event/CsvPreviewRow';
import ReferenceEntryRow from '../components/event/ReferenceEntryRow';
import ScheduleTypeGuide from '../components/event/ScheduleTypeGuide';
import RequirementsHub from '../components/event/RequirementsHub';
import { useApi } from '../hooks/useApi';
import { runTask } from '../lib/tasks';
import { request } from '../lib/request';
import { spot } from '../utils/spot';

const CATEGORIES = ['tournament', 'fest', 'campaign', 'project', 'meeting', 'personal', 'other'];
const VISIBILITIES = ['public', 'private', 'unlisted'];
const inputClass = 'w-full rounded-sm border border-border bg-panel-raised px-3 py-2 text-sm text-chalk';
const labelClass = 'block text-xs text-mist mb-1.5';
const MODES = [
  { id: 'generate', icon: Sparkles, title: 'Create from requirements', text: 'Say what you need in your own words' },
  { id: 'document', icon: FileUp, title: 'Import existing schedule', text: 'PDF, text or CSV you already have' },
];

export default function CreateSchedulePage() {
  const navigate = useNavigate();
  const apiFetch = useApi();
  const [params] = useSearchParams();
  const [mode, setMode] = useState(() => (params.get('mode') === 'document' ? 'document' : 'generate'));
  const [dragging, setDragging] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', category: 'other', visibility: 'private', startDate: '', endDate: '', location: '' });
  const update = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [fileStep, setFileStep] = useState('select');
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState([]);
  const [referenceEntries, setReferenceEntries] = useState([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [detectedScheduleType, setDetectedScheduleType] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [orgContext, setOrgContext] = useState({});
  const [reviewCursor, setReviewCursor] = useState(0);
  const [warning, setWarning] = useState('');
  const [kept, setKept] = useState(() => new Set()); // short names confirmed as separate teachers

  async function handlePreview() {
    if (!file) return;
    setPreviewLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const send = async (extra, signal) => {
        const body = await request(`/api/schedules/from-file/preview-document`, {
          method: 'POST', headers: extra, body: formData,
        }, { signal, timeout: 8 * 60000 });
        return body;
      };
      const data = await runTask('import', send, (id) => apiFetch(`/api/jobs/${id}`));
      if (!data?.rows) throw new Error('We could not read that file just now. Please try again.');
      setRows(data.rows);
      setWarning(data.extractionWarning || '');
      setKept(new Set());
      setReferenceEntries(data.referenceEntries || []);
      setDetectedScheduleType(data.detectedScheduleType || '');
      setAdditionalNotes(data.additionalNotes || '');
      setOrgContext(data.orgContext || {});
      setForm((f) => ({ ...f, startDate: f.startDate || data.suggested?.startDate || '', endDate: f.endDate || data.suggested?.endDate || '' }));
      setFileStep('preview');
    } catch (err) {
      setError(err.message);
    } finally {
      setPreviewLoading(false);
    }
  }

  const validCount = rows.filter((r) => validateRowClientSide(r).length === 0).length;
  const hasAnythingToImport = validCount > 0 || referenceEntries.length > 0;
  const teachers = teacherProblems(referenceEntries, kept);
  const nameProblems = referenceEntries.map((e) => entryProblems(e, teachers));
  const issues = [
    ...rows.flatMap((r, i) => [
      ...validateRowClientSide(r).map((msg) => ({ id: `row-${i}`, severity: 'error', msg })),
      ...(r.warnings || []).map((msg) => ({ id: `row-${i}`, severity: 'warning', msg })),
    ]),
    ...referenceEntries.flatMap((e, i) => [
      ...[...(e.errors || []), ...nameProblems[i]].map((msg) => ({ id: `ref-${i}`, severity: 'error', msg })),
      ...(e.warnings || []).map((msg) => ({ id: `ref-${i}`, severity: 'warning', msg })),
    ]),
  ];
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  function show(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('marshal-review-highlight');
    setTimeout(() => el.classList.remove('marshal-review-highlight'), 1600);
  }

  function reviewNext() {
    if (issues.length === 0) return;
    show(issues[reviewCursor % issues.length].id);
    setReviewCursor((c) => c + 1);
  }

  async function handleFileConfirm() {
    setError(null);
    if (!form.name.trim()) { setError('Give this schedule a name before creating it.'); return; }
    if (teachers.count) { setError('Fix the teacher names first.'); return; }
    const unnamed = sectionsWithoutTeachers(referenceEntries);
    if (unnamed.length && !window.confirm(`No teacher is named for any class in ${unnamed.map((s) => (s ? `Section ${s}` : 'the class')).join(', ')}.\n\nThis usually means the teacher table was not read. Create the timetable anyway?`)) return;
    setSubmitting(true);
    try {
      const created = await apiFetch('/api/schedules/from-file/confirm', {
        method: 'POST',
        body: JSON.stringify({ ...form, rows, referenceEntries: cleanTimetable(referenceEntries), additionalNotes, detectedScheduleType, orgContext }),
      });
      navigate(`/events/${created.schedule._id}`);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  function resetFileState() {
    setFile(null); setRows([]); setReferenceEntries([]); setDetectedScheduleType(''); setAdditionalNotes(''); setOrgContext({}); setFileStep('select');
  }

  return (
    <AppShell topBarContent={<h1 className="text-sm font-semibold">New schedule</h1>}>
      <div className={`mx-auto w-full ${mode === 'document' && fileStep === 'preview' ? 'max-w-6xl' : 'max-w-4xl'}`}>
        <style>{`
          @keyframes marshalReviewPulse { 0%, 100% { box-shadow: 0 0 0 2px rgba(227,72,72,0.7); } 50% { box-shadow: 0 0 0 2px rgba(227,72,72,0.2); } }
          .marshal-review-highlight { animation: marshalReviewPulse 0.5s ease-in-out 2; }
        `}</style>
        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          {MODES.map(({ id, icon: Icon, title, text }, i) => (
            <button key={id} type="button" aria-pressed={mode === id} disabled={previewLoading || submitting} onPointerMove={spot}
              onClick={() => { if (mode !== id) { setMode(id); setError(null); resetFileState(); } }} style={{ '--i': i }}
              className={`rise spotlight flex items-center gap-3 rounded-xl border p-4 text-left transition hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60 ${mode === id ? 'border-amber bg-amber/10 shadow-lg shadow-amber/10' : 'border-border bg-panel hover:border-amber/50'}`}>
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${mode === id ? 'bg-amber text-ink' : 'bg-panel-raised text-amber'}`}><Icon size={20} /></span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-chalk">{title}</span>
                <span className="block text-xs text-mist">{text}</span>
              </span>
            </button>
          ))}
        </div>
        {/* Kept mounted, so switching tabs never throws away a half-written request. */}
        <div className={mode === 'generate' ? '' : 'hidden'}>
          <RequirementsHub form={form} update={update} onCreated={(id) => navigate(`/events/${id}`)} />
        </div>
        {mode === 'document' && fileStep === 'select' && (
          <Panel>
            <p className="mb-3 rounded-lg border border-amber/50 bg-amber/10 px-3 py-2 text-sm text-chalk">
              Have the college timetable as a PDF? Upload that PDF itself. Its table is read exactly. Converting it with another AI first can move classes to the wrong period.
            </p>
            <ScheduleTypeGuide />
            <p className="mb-3 text-xs text-mist">
              Upload a PDF, text, Markdown or CSV file and MARSHAL will read it for you. Write UNDEFINED for anything you don&apos;t know.
            </p>
            <label
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]); }}
              className={`mb-3 flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition focus-within:border-amber hover:border-amber/70 ${dragging ? 'border-amber bg-amber/10' : 'border-border'}`}>
              <CloudUpload size={28} className="text-amber" />
              <span className="max-w-full break-words text-sm text-chalk">{file ? file.name : 'Tap to choose a file, or drop it here'}</span>
              <input type="file" accept=".pdf,.txt,.md,.csv" onChange={(e) => setFile(e.target.files[0] || null)} className="sr-only" />
            </label>
            {error && <p role="alert" className="mb-3 text-sm text-critical">{error}</p>}
            <Button variant="primary" onClick={handlePreview} disabled={!file || previewLoading}><Busy on={Boolean(previewLoading)} label="Reading">Preview</Busy></Button>
          </Panel>
        )}
        {mode === 'document' && fileStep === 'preview' && (
          <Panel>
            {detectedScheduleType && <div className="mb-3 rounded-sm bg-panel-raised px-3 py-2 text-sm">Detected: <span className="font-medium">{detectedScheduleType}</span></div>}
            {(orgContext.orgName || orgContext.department || orgContext.academicTerm || orgContext.location) && (
              <div className="mb-4 rounded-sm bg-panel-raised px-3 py-2 text-xs text-mist">
                {[orgContext.orgName, orgContext.department, orgContext.academicTerm, orgContext.location].filter(Boolean).join(' · ')}
              </div>
            )}
            {warning && <p role="alert" className="mb-3 rounded-sm border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-chalk">{warning}</p>}
            {(errorCount > 0 || warningCount > 0) && (
              <button onClick={reviewNext} className="mb-3 flex w-full items-center justify-between rounded-sm border border-warning/40 bg-warning/10 px-3 py-2 text-sm hover:bg-warning/20">
                <span>
                  {errorCount > 0 && <span className="text-critical font-medium">{errorCount} error{errorCount !== 1 ? 's' : ''}</span>}
                  {errorCount > 0 && warningCount > 0 && ' · '}
                  {warningCount > 0 && <span className="text-warning">{warningCount} incomplete field{warningCount !== 1 ? 's' : ''}</span>}
                </span>
                <span className="underline text-mist">Click to review</span>
              </button>
            )}
            <h2 className="text-sm font-medium mb-3">Schedule details</h2>
            <div className="space-y-3 mb-5">
              <div><label className={labelClass}>Name *</label><input className={inputClass} value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="e.g. VBIT Cultural Fest 2026" /></div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><label className={labelClass}>Category</label><select className={inputClass} value={form.category} onChange={(e) => update('category', e.target.value)}>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
                <div><label className={labelClass}>Visibility</label><select className={inputClass} value={form.visibility} onChange={(e) => update('visibility', e.target.value)}>{VISIBILITIES.map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><label className={labelClass}>Start date</label><input type="date" className={inputClass} value={form.startDate} onChange={(e) => update('startDate', e.target.value)} /></div>
                <div><label className={labelClass}>End date</label><input type="date" className={inputClass} value={form.endDate} onChange={(e) => update('endDate', e.target.value)} /></div>
              </div>
            </div>
            {rows.length > 0 && (
              <>
                <h2 className="text-sm font-medium mb-1">Activities ({validCount} of {rows.length} ready)</h2>
                <div className="space-y-2 mb-4 max-h-[30vh] overflow-y-auto">
                  {rows.map((row, i) => (
                    <CsvPreviewRow key={i} id={`row-${i}`} row={row}
                      onChange={(updated) => setRows((prev) => prev.map((r, idx) => (idx === i ? updated : r)))}
                      onRemove={() => setRows((prev) => prev.filter((_, idx) => idx !== i))} />
                  ))}
                </div>
              </>
            )}
            <TeacherFixes problems={teachers} onShow={(i) => show(`ref-${i}`)}
              onRemoveTitles={() => setReferenceEntries(removeTitles)}
              onRename={(key, full) => setReferenceEntries((prev) => renameTeacher(prev, key, full))}
              onKeep={(key) => setKept((prev) => new Set(prev).add(key))} />
            <TimetableCheck entries={referenceEntries} onShow={(i) => show(`ref-${i}`)} />
            {referenceEntries.length > 0 && (
              <>
                <h2 className="text-sm font-medium mb-1">Reference entries ({referenceEntries.length} found)</h2>
                <div className="space-y-2 mb-4 max-h-[50vh] overflow-y-auto">
                  {referenceEntries.map((entry, i) => (
                    <ReferenceEntryRow key={i} id={`ref-${i}`} entry={entry} problems={nameProblems[i]}
                      onTeachers={(value) => setReferenceEntries((prev) => prev.map((e, idx) => (idx === i ? withFaculty(e, value) : e)))} onRemove={() => setReferenceEntries((prev) => prev.filter((_, idx) => idx !== i))} />
                  ))}
                </div>
              </>
            )}
            {mode === 'document' && (
              <div className="mb-4">
                <label className={labelClass}>Rules & notes (saved as searchable knowledge)</label>
                <textarea className={inputClass} rows={4} value={additionalNotes} onChange={(e) => setAdditionalNotes(e.target.value)} placeholder="Nothing extracted" />
              </div>
            )}
            {error && <p className="text-sm text-critical mb-3">{error}</p>}
            <div className="flex gap-2">
              <Button variant="primary" onClick={handleFileConfirm} disabled={submitting || !hasAnythingToImport || teachers.count > 0}><Busy on={Boolean(submitting)} label="Creating">Create schedule</Busy></Button>
              <Button variant="secondary" onClick={() => setFileStep('select')} disabled={submitting}>Back</Button>
            </div>
          </Panel>
        )}
      </div>
    </AppShell>
  );
}
