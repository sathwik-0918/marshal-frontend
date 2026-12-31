import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import PublicSchedules from '../components/event/PublicSchedules';
import AppShell from '../layouts/AppShell';
import ScheduleList from '../components/ui/ScheduleList';
import useMySchedules from '../hooks/useMySchedules';

const FILTERS = [['', 'All'], ['live', 'Live'], ['draft', 'Draft'], ['completed', 'Completed']];

export default function SchedulesPage() {
  const mine = useMySchedules();
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState('');
  const [params, setParams] = useSearchParams(); // in the address, so Back returns to the same tab
  const open = params.get('view') === 'public';
  const text = query.trim().toLowerCase();
  const list = mine.list.filter((s) => (!only || s.status === only) && `${s.name} ${s.location || ''}`.toLowerCase().includes(text));

  return (
    <AppShell topBarContent={<h1 className="text-sm font-semibold">Schedules</h1>}>
      <div className="mx-auto max-w-[100rem] space-y-4">
        <div className="inline-flex rounded-full border border-border bg-panel p-1">
          {[[false, 'Mine'], [true, 'Public']].map(([value, label]) => (
            <button key={label} type="button" aria-pressed={open === value} onClick={() => setParams(value ? { view: 'public' } : {}, { replace: true })}
              className={`min-h-10 rounded-full px-5 text-sm transition active:scale-95 ${open === value ? 'bg-amber font-semibold text-ink' : 'text-mist hover:text-chalk'}`}>{label}</button>
          ))}
        </div>
        <label className="relative block lg:max-w-xl">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-amber" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={open ? 'Search public timetables' : 'Search your schedules'} placeholder={open ? 'Search public timetables by name' : 'Search by name or place'}
            className="min-h-12 w-full rounded-full border border-border bg-panel-raised pl-11 pr-4 text-sm text-chalk outline-none transition focus:border-amber" />
        </label>
        {open ? <PublicSchedules query={query} /> : (<>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(([value, label]) => (
            <button key={label} type="button" onClick={() => setOnly(value)} aria-pressed={only === value}
              className={`min-h-10 rounded-full border px-4 text-xs transition active:scale-95 ${only === value ? 'border-amber bg-amber/15 text-amber' : 'border-border text-mist hover:text-chalk'}`}>{label}</button>
          ))}
        </div>
        <ScheduleList {...mine} list={list} empty={mine.list.length ? 'Nothing matches. Try another word or filter.' : undefined} />
        </>)}
      </div>
    </AppShell>
  );
}
