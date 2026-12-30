import { useEffect, useRef, useState } from 'react';
import { BlockCube, InlineCube } from '../ui/Busy';
import { ArrowRight, Check, Send, Sparkles, Trash2, Undo2, X, Search, CalendarClock, Repeat } from 'lucide-react';
import Button from '../primitives/Button';
import { useApi } from '../../hooks/useApi';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const KINDS = {
  moved: ['Moved', 'border-l-amber', 'text-amber'],
  updated: ['Updated', 'border-l-amber', 'text-amber'],
  removed: ['Removed', 'border-l-critical', 'text-critical'],
  added: ['Added', 'border-l-success', 'text-success'],
};
const meta = (entry, name) => (entry.metadata || [])
  .map((m) => new RegExp(`^\\s*${name}\\s*:\\s*(.+)`, 'i').exec(m)?.[1]?.trim())
  .find(Boolean) || '';
const pad = (t) => String(t || '').padStart(5, '0');
const chip = 'min-h-10 rounded-full border border-border bg-panel-raised px-3.5 py-1.5 text-left text-xs text-chalk transition hover:border-amber hover:text-amber disabled:opacity-40 sm:text-sm';

function DayPreview({ entries, changes, others = [] }) {
  const byId = new Map(changes.filter((c) => c.id).map((c) => [c.id, c]));
  const sections = [...new Set(changes.map((c) => c.section))].sort();
  const days = DAYS.filter((d) => changes.some((c) => c.from?.day === d || c.to?.day === d));

  return sections.map((section) => (
    <div key={section || 'all'} className="space-y-2">
      {section && (
        <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-chalk">
          Section {section}
          {others.includes(section.split('-')[0]) && <span className="rounded-full border border-warning px-2 text-[11px] text-warning">Another year</span>}
        </p>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {days.map((day) => {
          const rows = entries
            .filter((e) => e.entryType === 'recurring_weekly' && meta(e, 'section') === section && e.weekday === day)
            .map((e) => ({
              key: e._id, start: pad(e.startTime), end: e.endTime, title: e.title,
              mark: byId.has(String(e._id)) ? 'old' : '',
            }));
          changes.forEach((c, i) => {
            if (c.section === section && c.to?.day === day) rows.push({ ...c.to, key: `new-${i}`, mark: 'new' });
          });
          return (
            <div key={day} className="rounded-md border border-border p-2">
              <p className="mb-1 text-xs font-medium text-mist">{day}</p>
              {rows.sort((a, b) => a.start.localeCompare(b.start)).map((r) => (
                <div key={r.key} className={`mb-1 flex gap-2 rounded-sm px-1.5 py-1 text-[11px] ${r.mark === 'new' ? 'bg-amber/15 text-chalk ring-1 ring-amber/60' : r.mark === 'old' ? 'text-mist line-through opacity-50' : 'text-mist'}`}>
                  <span className="shrink-0 tabular-nums">{r.start}</span>
                  <span className="min-w-0 break-words">{r.title}</span>
                </div>
              ))}
              {!rows.length && <p className="text-[11px] text-mist">No classes</p>}
            </div>
          );
        })}
      </div>
    </div>
  ));
}

function Turn({ turn, entries, version, busy, onOption, onApply }) {
  const reply = turn.reply || {};
  const [plan, setPlan] = useState(0);
  const [showDays, setShowDays] = useState(false);
  const chosen = reply.plans?.[plan];
  const outdated = !turn.appliedVersion && turn.version !== version;
  const failed = reply.status === 'impossible' || reply.status === 'error';

  return (
    <div className="space-y-2">
      <p className="ml-auto w-fit max-w-[85%] break-words rounded-2xl rounded-br-sm bg-amber px-3.5 py-2 text-sm text-ink">{turn.text}</p>
      <div className={`space-y-3 rounded-2xl rounded-bl-sm border p-3.5 ${failed ? 'border-critical/40' : 'border-border'} bg-panel-raised/60`}>
        {reply.date && <p className="w-fit rounded-full border border-amber/60 px-2.5 py-0.5 text-xs text-amber">Only on {new Date(`${reply.date}T00:00:00`).toDateString()}</p>}
        {reply.understood?.map((line) => <p key={line} className="text-xs text-mist">You asked to: {line}</p>)}
        <p className="text-sm text-chalk">{reply.message}</p>
        {!!reply.reasons?.length && (
          <ul className="list-disc space-y-1 pl-4 text-xs text-mist">{reply.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        )}
        {!!reply.lines?.length && (
          <ul className="max-h-64 space-y-1 overflow-y-auto text-xs text-chalk">{reply.lines.map((l) => <li key={l} className="rounded-sm bg-panel px-2 py-1">{l}</li>)}</ul>
        )}
        {!!reply.options?.length && (
          <div className="flex flex-wrap gap-2">
            {reply.options.map((o, i) => <button key={o.label} type="button" className={chip} disabled={busy} onClick={() => onOption(turn._id, i)}>{o.label}</button>)}
          </div>
        )}

        {chosen && (
          <>
            {reply.plans.length > 1 && (
              <div className="flex gap-1 rounded-md bg-panel p-1" role="tablist" aria-label="Choose an option">
                {reply.plans.map((p, i) => (
                  <button key={i} type="button" role="tab" aria-selected={i === plan} disabled={!!turn.appliedVersion} onClick={() => setPlan(i)} className={`min-h-9 flex-1 rounded-sm text-xs font-medium ${i === plan ? 'bg-amber text-ink' : 'text-mist'}`}>Option {i + 1}</button>
                ))}
              </div>
            )}
            {chosen.moved_others > 0 && <p className="text-xs text-warning">{chosen.moved_others === 1 ? '1 other class also has to move' : `${chosen.moved_others} other classes also have to move`} to make room.</p>}
            {chosen.other_years?.length > 0 && (
              <p role="status" className="rounded-md border border-warning/60 bg-warning/10 px-3 py-2 text-xs text-warning">
                This also changes Year {chosen.other_years.join(' and ')}, because there was no way to do it without that.
              </p>
            )}
            {chosen.warnings?.map((w) => (
              <p key={w} role="status" className="rounded-md border border-warning/60 bg-warning/10 px-3 py-2 text-xs text-warning">{w}</p>
            ))}
            <div className="space-y-1.5">
              {chosen.items.map((item, i) => {
                const [label, edge, tone] = KINDS[item.kind] || KINDS.moved;
                return (
                  <div key={i} className={`rounded-md border border-border border-l-4 ${edge} bg-panel px-3 py-2`}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 break-words text-sm font-medium text-chalk">{item.title}{item.section ? ` · ${item.section}` : ''}</p>
                      <span className={`shrink-0 text-[11px] font-semibold ${tone}`}>{label}</span>
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-mist">
                      {item.from && <span>{item.from}</span>}
                      {item.from && item.to && item.from !== item.to && <ArrowRight size={12} />}
                      {item.to && item.from !== item.to && <span className="font-medium text-chalk">{item.to}</span>}
                    </p>
                    {item.detail?.map((d) => <p key={d} className="text-xs text-chalk">{d}</p>)}
                    {item.why !== 'you asked' && <p className="text-[11px] text-warning">Moved to make room</p>}
                    {chosen.other_years?.some((y) => item.section.split(', ').some((s) => s.startsWith(`${y}-`))) && (
                      <p className="mt-1 w-fit rounded-full border border-warning px-2 text-[11px] font-semibold text-warning">Another year</p>
                    )}
                  </div>
                );
              })}
            </div>
            {!turn.appliedVersion && !outdated && (
              <>
                <button type="button" className="text-xs text-amber underline underline-offset-2" onClick={() => setShowDays(!showDays)}>{showDays ? 'Hide the day view' : 'See it on the affected days'}</button>
                {showDays && <DayPreview entries={entries} changes={chosen.changes} others={chosen.other_years} />}
                <Button variant="primary" disabled={busy} onClick={() => onApply(turn._id, plan)}><Check size={16} />{reply.date ? 'Apply for this day only' : 'Apply this change'}</Button>
              </>
            )}
            {turn.appliedVersion && <p className={`text-xs font-medium ${turn.undone ? 'text-mist' : 'text-success'}`}>{turn.undone ? 'You undid this change.' : reply.date ? 'Saved for that day only.' : 'Saved to the timetable.'}</p>}
            {outdated && <p className="text-xs text-mist">This preview is old because the timetable changed. Ask again to get a new one.</p>}
          </>
        )}
        {reply.notes?.map((n) => <p key={n} className="text-xs text-warning">{n}</p>)}
      </div>
    </div>
  );
}

// The user says what kind of request it is before typing, so nothing is guessed.
const MODES = [
  { id: 'ask', icon: Search, label: 'Just ask', hint: 'Read only. Nothing changes.', sample: 'e.g. who is free on Tuesday after lunch?' },
  { id: 'day', icon: CalendarClock, label: 'One day', hint: 'Temporary. The weekly timetable stays.', sample: "e.g. Anitha can't come" },
  { id: 'week', icon: Repeat, label: 'Every week', hint: 'Permanent. Changes the timetable.', sample: "e.g. Anitha can't come on Tuesdays" },
];

export default function TimetableAssistant({ scheduleId, entries = [], onClose, onChanged }) {
  const apiFetch = useApi();
  const url = `/api/schedules/${scheduleId}/assistant`;
  const [data, setData] = useState({ turns: [], version: null, canUndo: false });
  const [input, setInput] = useState('');
  const [pending, setPending] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const bottom = useRef(null);
  const today = new Date().toLocaleDateString('en-CA');
  const [mode, setMode] = useState('');
  const [date, setDate] = useState(today);
  const [until, setUntil] = useState('');
  const chosen = MODES.find((m) => m.id === mode);
  const ready = Boolean(mode) && (mode !== 'day' || Boolean(date));

  const load = async () => setData(await apiFetch(url));

  useEffect(() => {
    load().catch((err) => setError(err.message)).finally(() => setLoading(false));
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scheduleId]);

  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [data.turns.length, pending]);

  async function run(work) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (err) {
      setError(err.message);
      await load().catch(() => {});
    } finally {
      setBusy(false);
      setPending('');
    }
  }

  const send = (body, shown) => run(async () => {
    setPending(shown);
    const when = mode === 'day' ? { date, until } : {};
    await apiFetch(url, { method: 'POST', body: JSON.stringify({ ...body, mode, ...when, today }) });
    setInput('');
    await load();
  });
  const save = (action, body) => run(async () => {
    try {
      await apiFetch(`${url}/${action}`, { method: 'POST', body: JSON.stringify(body) });
    } finally {
      onChanged?.();
    }
    await load();
  });
  const clearChat = () => window.confirm('Delete your chat history for this timetable? The timetable itself will not change.')
    && run(async () => {
      await apiFetch(url, { method: 'DELETE' }).catch((err) => { if (!/204|JSON/.test(err.message)) throw err; });
      await load();
    });

  const teacher = entries.map((e) => meta(e, 'faculty')).find(Boolean);
  const suggestions = !teacher ? [] : ({
    ask: [`When is ${teacher} free?`, 'Who is free on Tuesday?'],
    day: [`${teacher} can't come`, 'Cancel the last class'],
    week: [`${teacher} can't come on Tuesdays`, 'No classes after 3 pm on Saturday'],
  }[mode] || []);

  return (
    <div role="dialog" aria-label="Timetable assistant" className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-border bg-panel shadow-2xl sm:max-w-lg 2xl:max-w-2xl">
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Sparkles size={18} className="text-amber" />
        <h2 className="mr-auto text-sm font-semibold text-chalk">Ask MARSHAL</h2>
        <Button variant="ghost" size="sm" disabled={busy || !data.canUndo} onClick={() => window.confirm('Undo the last saved change?') && save('undo', {})}><Undo2 size={15} />Undo</Button>
        <button type="button" onClick={clearChat} disabled={busy || !data.turns.length} aria-label="Delete chat history" className="p-2 text-mist hover:text-critical disabled:opacity-30"><Trash2 size={16} /></button>
        <button type="button" onClick={onClose} aria-label="Close" className="p-2 text-mist hover:text-chalk"><X size={18} /></button>
      </header>

      <div className="flex-1 space-y-5 overflow-y-auto p-4" aria-live="polite">
        {loading && <BlockCube label="Opening your chat" />}
        {!loading && !data.turns.length && !pending && (
          <div className="space-y-3">
            <p className="text-sm text-chalk">{ready ? 'Tell me in your own words. You will see every change before it is saved.' : 'First choose below: just asking, a change for one day, or a change for every week.'}</p>
            <div className="flex flex-col items-start gap-2">
              {suggestions.map((s) => <button key={s} type="button" className={chip} disabled={busy || !ready} onClick={() => send({ text: s }, s)}>{s}</button>)}
            </div>
          </div>
        )}
        {data.turns.map((turn) => (
          <Turn key={turn._id} turn={turn} entries={entries} version={data.version} busy={busy}
            onOption={(turnId, option) => send({ turnId, option }, turn.reply.options[option].label)}
            onApply={(turnId, plan) => save('apply', { turnId, plan })} />
        ))}
        {pending && (
          <div className="space-y-2">
            <p className="ml-auto w-fit max-w-[85%] break-words rounded-2xl rounded-br-sm bg-amber px-3.5 py-2 text-sm text-ink">{pending}</p>
            <InlineCube label="Checking the timetable" />
          </div>
        )}
        <div ref={bottom} />
      </div>

      {error && <p role="alert" className="border-t border-critical/40 px-4 py-2 text-sm text-critical">{error}</p>}
      <div className="space-y-2 border-t border-border px-3 pt-2">
        <div role="radiogroup" aria-label="What do you want to do?" className="grid grid-cols-3 gap-1.5">
          {MODES.map(({ id, icon: Icon, label }) => (
            <button key={id} type="button" role="radio" aria-checked={mode === id} onClick={() => setMode(id)}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition active:scale-95 ${mode === id ? 'border-amber bg-amber text-ink' : 'border-border text-chalk hover:border-amber/60'}`}>
              <Icon size={14} />{label}
            </button>
          ))}
        </div>
        {chosen && <p className="text-[11px] text-mist">{chosen.hint}</p>}
        {mode === 'day' && (
          <div className="flex items-center gap-2 text-xs text-mist">
            <input type="date" value={date} min={today} onChange={(e) => { setDate(e.target.value); setUntil(''); }} aria-label="Date of the change"
              className="min-h-10 min-w-0 flex-1 rounded-sm border border-border bg-panel-raised px-2 text-chalk [color-scheme:dark]" />
            to
            <input type="date" value={until} min={date} onChange={(e) => setUntil(e.target.value)} aria-label="Last date, if more than one day"
              className="min-h-10 min-w-0 flex-1 rounded-sm border border-border bg-panel-raised px-2 text-chalk [color-scheme:dark]" />
          </div>
        )}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); const text = input.trim(); if (text && ready && !busy) send({ text }, text); }} className="flex gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <input value={input} maxLength={500} onChange={(e) => setInput(e.target.value)} aria-label="Your message"
          disabled={!ready} placeholder={chosen ? chosen.sample : 'Choose an option above first'}
          className="min-w-0 flex-1 rounded-full border border-border bg-panel-raised px-4 py-2.5 text-base text-chalk outline-none focus:border-amber sm:text-sm" />
        <Button type="submit" variant="primary" disabled={busy || !ready || !input.trim()}><Send size={16} /></Button>
      </form>
    </div>
  );
}