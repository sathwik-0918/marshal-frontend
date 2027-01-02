import { useEffect, useState } from 'react';
import { Busy } from '../ui/Busy';
import { Maximize2 } from 'lucide-react';
import Panel from '../primitives/Panel';
import Button from '../primitives/Button';
import TimetableGrid from './TimetableGrid';
import FullscreenOverlay from './FullscreenOverlay';
import PreviewAssistant from './PreviewAssistant';
import GenerationSummary from './GenerationSummary';
import TemplatePicker from './TemplatePicker';
import { plain, samples } from './timetableTemplates';
import { useApi } from '../../hooks/useApi';

const OBJECTIVE_LABELS = {
  balanced: 'Balanced - spreads each subject across the week',
  front_load_special: 'Labs/special sessions earlier in the week',
  back_load_special: 'Labs/special sessions later in the week',
};

function toGridShape(entries) {
  return entries.map((e, i) => ({ ...e, _id: `preview-${i}`, startTime: e.start_time, endTime: e.end_time }));
}

export default function GenerateTimetablePanel({ form, onCreated, api = '/api/schedules/generate', extra }) {
  const apiFetch = useApi();
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [spec, setSpec] = useState(null);
  const [options, setOptions] = useState(null);
  const [reading, setReading] = useState(null);
  const [selected, setSelected] = useState(0);
  const [refined, setRefined] = useState(null);
  const [creating, setCreating] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [focus, setFocus] = useState(null);
  const [others, setOthers] = useState([]);
  const [shareWith, setShareWith] = useState([]);
  const isNew = api === '/api/schedules/generate';

  useEffect(() => {
    if (!isNew) return;
    apiFetch('/api/schedules/generate/departments')
      .then(setOthers)
      .catch(() => {}); // only an extra option, so creating still works without it
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const activeEntries = refined ? refined.reference_entries : options?.[selected]?.reference_entries;
  const changedSubjects = refined?.changed_subjects || [];

  async function handleGenerate() {
    const left = samples(text).length;
    if (left && !window.confirm(`${left} teacher names are still the template's examples.\n\nReplace them for a real timetable. Create with the examples anyway?`)) return;
    setReading(null);
    if (!text.trim()) return;
    setLoading(true); setError(null); setOptions(null); setRefined(null); setFocus(null);
    try {
      const data = await apiFetch(`${api}/preview`, { method: 'POST', body: JSON.stringify({ requirementText: plain(text), shareWith, ...extra }) });
      setReading(data);
      if (!data.feasible) { setError(data.message); }
      else { setOptions(data.options); setSpec(data.spec); setSelected(0); }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function selectOption(i) {
    setSelected(i); setRefined(null); setFocus(null);
  }

  function handleCellClick(cell) {
    const index = activeEntries.findIndex((e) => e.title === cell.title && e.weekday === cell.weekday
      && e.start_time === cell.startTime && String(e.metadata) === String(cell.metadata));
    if (index >= 0) setFocus(index);
  }
  async function handleUseOption() {
    setCreating(true); setError(null);
    try {
      const created = await apiFetch(`${api}/confirm`, {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          ...extra,
          shareWith,
          spec,
          specTitle: spec?.title,
          referenceEntries: activeEntries,
          constraints: refined?.all_constraints || [],
        }),
      });
      if (created.warning) window.alert(created.warning);
      onCreated(created.schedule._id);
    } catch (err) {
      setError(err.message);
      setCreating(false);
    }
  }

  const previewBody = options && (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex gap-2">
          {options.map((opt, i) => (
            <Button key={i} size="sm" variant={selected === i ? 'primary' : 'secondary'} onClick={() => selectOption(i)}>Option {i + 1}</Button>
          ))}
        </div>
        {!fullscreen && (
          <button onClick={() => setFullscreen(true)} aria-label="Expand to fullscreen" className="flex items-center gap-1.5 rounded-sm border border-border px-2.5 py-1 text-xs text-mist hover:text-chalk hover:bg-panel-raised">
            <Maximize2 size={13} /> Expand
          </button>
        )}
      </div>

      <p className="mb-1 text-xs text-mist">{refined ? 'Refined based on your feedback' : OBJECTIVE_LABELS[options[selected].mode] || options[selected].mode}</p>
      {refined?.unresolved_feedback?.length > 0 && <p className="mb-3 text-[11px] text-warning">Couldn't apply: {refined.unresolved_feedback.join('; ')}</p>}
      {changedSubjects.length > 0 && <p className="mb-3 text-[11px] text-amber">Moved: {changedSubjects.join(', ')} - everything else stayed where it was</p>}

      <p className="mb-2 text-[11px] text-mist">Click any session to see why it's placed there.</p>
      <Panel><TimetableGrid entries={toGridShape(activeEntries)} onCellClick={handleCellClick} /></Panel>

      <PreviewAssistant key={selected} entries={activeEntries} context={reading?.context} shareWith={shareWith} focus={focus} onCloseFocus={() => setFocus(null)}
        onChange={(list) => setRefined({ reference_entries: list })} />
      <Button variant="primary" className="mt-4" onClick={handleUseOption} disabled={creating}><Busy on={Boolean(creating)} label="Creating">Use this timetable</Busy></Button>
    </div>
  );

  return (
    <div>
      <p className="text-xs text-mist mb-3">
        Describe what needs scheduling - subjects, how many times a week each, how long each one is, faculty,
        your period structure and lunch break. Be exact about weekly counts and durations; MARSHAL's solver
        handles the actual placement, not the LLM, so it won't guess a schedule that violates what you stated.
      </p>
      <TemplatePicker text={text} onText={setText} year={extra?.year}>
        <textarea className="w-full rounded-sm border border-border bg-panel-raised px-3 py-2 text-sm text-chalk mb-3" rows={8} value={text} onChange={(e) => setText(e.target.value)}
          placeholder="e.g. Section A needs: ML x5, DAA x4 (Mrs. Adarana)... Section B needs: ML x5, CN x4 (Mrs. Parvathi, shared with Section A if applicable)... College starts 9:50, 7 periods of 50 min, lunch 1:10-1:50 after period 4." />
      </TemplatePicker>
      {others.length > 0 && (
        <details className="mb-3 rounded-md border border-border px-3 py-2">
          <summary className="cursor-pointer text-xs text-mist">Do any teachers or labs also work for another department? Keep their booked times free.</summary>
          {others.map((s) => (
            <label key={s._id} className="mt-2 flex items-center gap-2 text-sm text-chalk">
              <input type="checkbox" checked={shareWith.includes(s._id)}
                onChange={() => setShareWith((ids) => (ids.includes(s._id) ? ids.filter((id) => id !== s._id) : [...ids, s._id]))} />
              {s.name}
            </label>
          ))}
        </details>
      )}
      {error && <p className="text-sm text-critical mb-3">{error}</p>}
      <Button variant="primary" onClick={handleGenerate} disabled={!text.trim() || loading}><Busy on={Boolean(loading)} label="Reading and solving">Generate options</Busy></Button>
      {reading && <GenerationSummary data={reading} />}

      {options && !fullscreen && <div className="mt-5">{previewBody}</div>}
      {options && fullscreen && (
        <FullscreenOverlay title={spec?.title || 'Review timetable'} onClose={() => setFullscreen(false)}>{previewBody}</FullscreenOverlay>
      )}
    </div>
  );
}
