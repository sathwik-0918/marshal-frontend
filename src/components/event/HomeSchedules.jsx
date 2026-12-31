import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import ScheduleList from '../ui/ScheduleList';
import usePublicSchedules from '../../hooks/usePublicSchedules';

const TABS = [['all', 'All'], ['mine', 'Mine'], ['public', 'Public']];
const newest = (a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));

// Everything you can open: your own timetables and the ones others made public.
export default function HomeSchedules({ mine }) {
  const [params, setParams] = useSearchParams(); // in the address, so Back returns to the same tab
  const view = TABS.some(([key]) => key === params.get('view')) ? params.get('view') : 'all';
  const [query, setQuery] = useState('');
  const shared = usePublicSchedules(query);
  const text = query.trim().toLowerCase();

  const byId = new Map(mine.list.map((s) => [s._id, s]));
  const own = mine.list.filter((s) => `${s.name} ${s.location || ''}`.toLowerCase().includes(text));
  const published = shared.list.filter((s) => s.name.toLowerCase().includes(text));
  const reload = () => { mine.retry(); shared.retry(); }; // a deleted timetable is in both

  let status;
  let list;
  if (view === 'mine') {
    status = mine.status;
    list = own;
  } else if (view === 'public') {
    status = shared.status;
    list = published.map((s) => byId.get(s._id) || s); // your own keep their menu
  } else {
    const both = [mine.status, shared.status];
    status = both.includes('loading') ? 'loading' : both.every((s) => s === 'error') ? 'error' : 'ready';
    list = [...own, ...published.filter((s) => !byId.has(s._id))].sort(newest);
  }
  const missing = view === 'all' && status === 'ready' && (mine.status === 'error' ? 'your' : shared.status === 'error' ? 'the public' : '');
  const empty = text ? 'No timetable has that name.' : view === 'public' ? 'No one has made a timetable public yet.' : undefined;

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex self-start rounded-full border border-border bg-panel p-1">
          {TABS.map(([key, label]) => (
            <button key={key} type="button" aria-pressed={view === key} onClick={() => setParams(key === 'all' ? {} : { view: key }, { replace: true })}
              className={`min-h-10 rounded-full px-5 text-sm transition active:scale-95 ${view === key ? 'bg-amber font-semibold text-ink' : 'text-mist hover:text-chalk'}`}>{label}</button>
          ))}
        </div>
        <label className="relative block sm:w-72">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-amber" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search timetables" placeholder="Search timetables by name"
            className="min-h-11 w-full rounded-full border border-border bg-panel-raised pl-11 pr-4 text-sm text-chalk outline-none transition focus:border-amber" />
        </label>
      </div>
      {missing && (
        <p role="alert" className="text-sm text-mist">We couldn&apos;t load {missing} timetables. <button type="button" onClick={reload} className="min-h-8 text-amber underline">Try again</button></p>
      )}
      <ScheduleList status={status} list={list} retry={reload} empty={empty} create={!text && view !== 'public'} tag={view !== 'mine'} />
    </section>
  );
}
