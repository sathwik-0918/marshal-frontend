import { useEffect, useState } from 'react';
import { Download, Trash2, Upload, UserPlus, X } from 'lucide-react';
import Button from '../primitives/Button';
import { useApi } from '../../hooks/useApi';

const TYPES = ['Student', 'Lecturer', 'HOD', 'Principal', 'Chairman', 'Staff'];
const SAMPLE = [['Name', 'Email', 'Section'], ['Ravi Kumar', 'ravi@example.com', 'A'], ['Sneha Reddy', 'sneha@example.com', 'B']];
const EMPTY = { name: '', email: '', type: 'Lecturer', section: '' };
const field = 'min-h-11 w-full rounded-sm border border-border bg-panel-raised px-3 text-sm text-chalk outline-none focus:border-amber';

function downloadSample() {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([SAMPLE.map((r) => r.join(',')).join('\r\n')], { type: 'text/csv' }));
  link.download = 'students-sample.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function PeopleDirectory({ scheduleId, isOwner, onClose }) {
  const apiFetch = useApi();
  const url = `/api/schedules/${scheduleId}/people`;
  const [data, setData] = useState({ people: [], emailOn: false });
  const [tab, setTab] = useState('one');
  const [form, setForm] = useState(EMPTY);
  const [canManage, setCanManage] = useState(false);
  const [rows, setRows] = useState(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  const load = () => apiFetch(url).then(setData).catch((e) => setNote({ text: e.message }));
  useEffect(() => { load(); }, [scheduleId]);

  async function run(work) {
    setBusy(true); setNote(null);
    try { await work(); } catch (e) { setNote({ text: e.message }); } finally { setBusy(false); }
  }
  const save = (people, manage = false) => run(async () => {
    const r = await apiFetch(url, { method: 'POST', body: JSON.stringify({ people, canManage: manage }) });
    setNote({ ok: true, text: `Added ${r.saved}.${r.skipped ? ` Skipped ${r.skipped} repeated or incomplete.` : ''}` });
    setForm(EMPTY); setRows(null); setCanManage(false);
    await load();
  });
  const readFile = (file) => file && run(async () => {
    const body = new FormData();
    body.append('file', file);
    const token = await window.Clerk?.session?.getToken();
    const res = await fetch(`${import.meta.env.VITE_API_URL}${url}/file`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error || 'Could not read that file.');
    setRows(out.rows);
  });
  const remove = (p) => window.confirm(`Remove ${p.name}?`) && run(async () => {
    await apiFetch(`${url}/${p._id}`, { method: 'DELETE' });
    await load();
  });

  const good = rows?.filter((r) => !r.error) || [];
  const bad = rows?.filter((r) => r.error) || [];
  const found = data.people.filter((p) => `${p.name} ${p.email} ${p.type} ${p.section}`.toLowerCase().includes(search.toLowerCase()));
  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });

  return (
    <div role="dialog" aria-label="People" className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-t-2xl border border-border bg-panel sm:rounded-2xl">
        <header className="flex items-center gap-2 border-b border-border p-4">
          <UserPlus size={18} className="text-amber" />
          <h2 className="mr-auto text-base font-semibold text-chalk">People and notifications</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 text-mist hover:text-chalk"><X size={18} /></button>
        </header>
        <div className="space-y-4 overflow-y-auto p-4">
          <p className="text-xs text-mist">
            Everyone added here is told when the timetable changes. Students with a section hear only about their section.
            {data.emailOn ? ' Emails are sent too.' : ' Email is not set up, so people see updates after signing in.'}
          </p>
          <div className="flex gap-1 rounded-md bg-panel-raised p-1">
            {[['one', 'Add one person'], ['many', 'Add students from Excel']].map(([id, label]) => (
              <button key={id} type="button" onClick={() => { setTab(id); setNote(null); }} className={`min-h-10 flex-1 rounded-sm px-2 text-sm font-medium ${tab === id ? 'bg-amber text-ink' : 'text-mist'}`}>{label}</button>
            ))}
          </div>

          {tab === 'one' ? (
            <form onSubmit={(e) => { e.preventDefault(); save([form], canManage); }} className="grid gap-2 sm:grid-cols-2">
              <input required value={form.name} onChange={set('name')} placeholder="Full name" aria-label="Full name" className={field} />
              <input required type="email" value={form.email} onChange={set('email')} placeholder="Email" aria-label="Email" className={field} />
              <select value={form.type} onChange={set('type')} aria-label="Role" className={field}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
              <input value={form.section} onChange={set('section')} placeholder="Section (optional)" aria-label="Section" className={field} />
              {isOwner && (
                <label className="flex items-center gap-2 text-xs text-mist sm:col-span-2">
                  <input type="checkbox" checked={canManage} onChange={(e) => setCanManage(e.target.checked)} />Can change this timetable
                </label>
              )}
              <div className="sm:col-span-2"><Button type="submit" variant="primary" disabled={busy}>Add person</Button></div>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-chalk">Your Excel sheet should look like this. The first row must be the headings.</p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-80 border-collapse text-xs">
                  <tbody>
                    {SAMPLE.map((r, i) => (
                      <tr key={r[1]} className={i ? 'text-mist' : 'bg-amber/15 font-semibold text-chalk'}>
                        {r.map((c) => <td key={c} className="border border-border px-3 py-1.5">{c}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={downloadSample}><Download size={14} />Download sample</Button>
                <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-sm bg-amber px-3 text-sm font-medium text-ink">
                  <Upload size={14} />Choose file
                  <input type="file" accept=".xlsx,.csv" className="hidden" onChange={(e) => { readFile(e.target.files[0]); e.target.value = ''; }} />
                </label>
              </div>
              {rows && (
                <div className="space-y-2 rounded-md border border-border p-3">
                  <p className="text-sm text-chalk">{good.length} ready to add{bad.length ? `, ${bad.length} need fixing` : ''}.</p>
                  {bad.slice(0, 20).map((r) => <p key={r.row} className="text-xs text-critical">Row {r.row}: {r.error}</p>)}
                  <Button variant="primary" size="sm" disabled={busy || !good.length} onClick={() => save(good)}>Add {good.length} students</Button>
                </div>
              )}
            </div>
          )}

          {note && <p role="status" className={`text-sm ${note.ok ? 'text-success' : 'text-critical'}`}>{note.text}</p>}

          <div>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${data.people.length} people`} aria-label="Search people" className={field} />
            <ul className="mt-2 divide-y divide-border">
              {found.slice(0, 100).map((p) => (
                <li key={p._id} className="flex items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-chalk">{p.name}</p>
                    <p className="truncate text-xs text-mist">{p.email}</p>
                  </div>
                  <span className="shrink-0 text-right text-xs text-mist">{p.type}{p.section ? ` · ${p.section}` : ''}{!p.joined && <span className="block text-warning">Not signed in yet</span>}</span>
                  <button type="button" onClick={() => remove(p)} aria-label={`Remove ${p.name}`} className="p-2 text-mist hover:text-critical"><Trash2 size={15} /></button>
                </li>
              ))}
            </ul>
            {found.length > 100 && <p className="text-xs text-mist">Showing 100. Search to find others.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}