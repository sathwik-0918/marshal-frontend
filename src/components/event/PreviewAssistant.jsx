import { useEffect, useState } from 'react';
import { InlineCube } from '../ui/Busy';
import { ArrowRight, Check, Info, Send, Sparkles, Undo2, X } from 'lucide-react';
import Button from '../primitives/Button';
import { useApi } from '../../hooks/useApi';

const API = '/api/schedules/generate';
const chip = 'min-h-10 rounded-full border border-border bg-panel-raised px-3.5 py-1.5 text-left text-xs text-chalk transition hover:border-amber hover:text-amber disabled:opacity-40';
const SUGGESTIONS = ['Swap the Wednesday and Friday labs', 'Move the last class on Saturday to another day', 'Which labs are there?'];

function applyChanges(entries, changes) {
  const byId = new Map(changes.filter((c) => c.id != null).map((c) => [Number(c.id), c]));
  const withTeacher = (metadata, name) => [
    ...(metadata || []).filter((m) => !/^\s*faculty\s*:/i.test(m)), ...(name ? [`faculty: ${name}`] : []),
  ];
  const kept = entries.flatMap((e, i) => {
    const c = byId.get(i);
    if (!c) return [e];
    if (!c.to) return [];
    return [{
      ...e, title: c.to.title, weekday: c.to.day, start_time: c.to.start, end_time: c.to.end,
      venue: c.from.venue === c.to.venue ? e.venue : c.to.venue,
      metadata: c.from.faculty === c.to.faculty ? e.metadata : withTeacher(e.metadata, c.to.faculty),
    }];
  });
  const added = changes.filter((c) => c.id == null).map((c) => ({
    title: c.to.title, entry_type: 'recurring_weekly', weekday: c.to.day, start_time: c.to.start,
    end_time: c.to.end, venue: c.to.venue || '',
    metadata: [c.section && `section: ${c.section}`, c.to.faculty && `faculty: ${c.to.faculty}`].filter(Boolean),
  }));
  return [...kept, ...added];
}

export default function PreviewAssistant({ entries, context = [], shareWith, focus, onCloseFocus, onChange }) {
  const apiFetch = useApi();
  const [input, setInput] = useState('');
  const [asked, setAsked] = useState('');
  const [reply, setReply] = useState(null);
  const [option, setOption] = useState(0);
  const [past, setPast] = useState([]);
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState(null);
  const chosen = reply?.plans?.[option];

  useEffect(() => {
    let alive = true;
    setWhy(focus == null ? null : { message: <InlineCube label="Looking at this class" /> });
    if (focus != null) {
      apiFetch(`${API}/why`, { method: 'POST', body: JSON.stringify({ entries: [...entries, ...context], id: focus }) })
        .then((d) => alive && setWhy(d))
        .catch((err) => alive && setWhy({ message: err.message }));
    }
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, entries]);

  async function send(body, shown) {
    if (busy) return;
    const previous = reply?.status === 'ask' ? `User: ${asked}\nAssistant asked: ${reply.message}` : '';
    setBusy(true); setAsked(shown); setReply(null); setOption(0); onCloseFocus();
    try {
      setReply(await apiFetch(`${API}/assist`, { method: 'POST', body: JSON.stringify({ entries: [...entries, ...context], shareWith, previous, ...body }) }));
      setInput('');
    } catch (err) {
      setReply({ status: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  }
  const apply = () => { setPast([...past, entries]); onChange(applyChanges(entries, chosen.changes)); setReply(null); setAsked(''); onCloseFocus(); };
  const undo = () => { onChange(past[past.length - 1]); setPast(past.slice(0, -1)); setReply(null); onCloseFocus(); };

  return (
    <div className="mt-4 space-y-3 rounded-2xl border border-border bg-panel p-4">
      <div className="flex items-center gap-2">
        <Sparkles size={17} className="text-amber" />
        <h3 className="mr-auto text-sm font-semibold text-chalk">Want something different? Just say it</h3>
        {!!past.length && <Button variant="ghost" size="sm" disabled={busy} onClick={undo}><Undo2 size={14} />Undo</Button>}
      </div>

      {!reply && !busy && (
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => <button key={s} type="button" className={chip} onClick={() => send({ text: s }, s)}>{s}</button>)}
        </div>
      )}
      {asked && <p className="ml-auto w-fit max-w-[85%] break-words rounded-2xl rounded-br-sm bg-amber px-3.5 py-2 text-sm text-ink">{asked}</p>}
      {busy && <InlineCube label="Checking the timetable" />}

      {reply && (
        <div className="space-y-2" aria-live="polite">
          {reply.understood?.map((u) => <p key={u} className="text-xs text-mist">You asked to: {u}</p>)}
          <p className={`text-sm ${['impossible', 'error'].includes(reply.status) ? 'text-critical' : 'text-chalk'}`}>
            {reply.status === 'ready' ? 'Here is what would change in this preview.' : reply.message}
          </p>
          {reply.reasons?.map((r) => <p key={r} className="text-xs text-mist">{r}</p>)}
          {!!reply.lines?.length && <ul className="max-h-56 space-y-1 overflow-y-auto text-xs text-chalk">{reply.lines.map((l, i) => <li key={i} className="rounded-sm bg-panel-raised px-2 py-1">{l}</li>)}</ul>}
          <div className="flex flex-wrap gap-2">
            {reply.options?.map((o) => <button key={o.label} type="button" className={chip} disabled={busy} onClick={() => send({ ops: o.ops }, o.label)}>{o.label}</button>)}
            {reply.plans?.length > 1 && reply.plans.map((p, i) => <button key={i} type="button" className={`${chip} ${i === option ? '!border-amber !text-amber' : ''}`} onClick={() => setOption(i)}>Option {i + 1}</button>)}
          </div>
          {chosen && (
            <>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2 2xl:grid-cols-3">
                {chosen.items.map((item, i) => (
                  <div key={i} className="rounded-md border border-border border-l-4 border-l-amber bg-panel-raised px-3 py-2">
                    <p className="break-words text-sm font-medium text-chalk">{item.title}{item.section ? ` · ${item.section}` : ''}</p>
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-mist">
                      {item.from || 'New class'} <ArrowRight size={12} /> <span className="text-chalk">{item.to || 'Removed'}</span>
                    </p>
                    {item.detail?.map((d) => <p key={d} className="text-xs text-chalk">{d}</p>)}
                    {item.why !== 'you asked' && <p className="text-[11px] text-warning">Moved to make room</p>}
                  </div>
                ))}
              </div>
              <Button variant="primary" onClick={apply}><Check size={16} />Apply to preview</Button>
            </>
          )}
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); const text = input.trim(); if (text) send({ text }, text); }} className="flex gap-2">
        <input value={input} maxLength={500} onChange={(e) => setInput(e.target.value)} aria-label="Describe a change"
          placeholder="e.g. keep Saturday afternoon free"
          className="min-w-0 flex-1 rounded-full border border-border bg-panel-raised px-4 py-2.5 text-base text-chalk outline-none focus:border-amber sm:text-sm" />
        <Button type="submit" variant="primary" disabled={busy || !input.trim()}><Send size={16} /></Button>
      </form>

      {why && (
        <div role="dialog" aria-label="About this class" className="fixed inset-x-0 bottom-0 z-[60] max-h-[70vh] overflow-y-auto rounded-t-2xl border border-amber/50 bg-panel p-4 shadow-2xl sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-96 sm:rounded-2xl">
          <div className="mb-2 flex items-start gap-2">
            <Info size={17} className="mt-0.5 shrink-0 text-amber" />
            <div className="mr-auto text-sm font-semibold text-chalk">{why.message}</div>
            <button type="button" onClick={onCloseFocus} aria-label="Close" className="p-1 text-mist hover:text-chalk"><X size={16} /></button>
          </div>
          <ul className="space-y-1.5">
            {why.lines?.map((l, i) => <li key={i} className="flex gap-2 text-xs text-mist"><span className="text-amber">•</span>{l}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
