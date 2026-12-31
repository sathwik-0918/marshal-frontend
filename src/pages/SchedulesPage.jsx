import { useState } from 'react';
import { Search } from 'lucide-react';
import AppShell from '../layouts/AppShell';
import ScheduleList from '../components/ui/ScheduleList';
import useMySchedules from '../hooks/useMySchedules';

const FILTERS = [['', 'All'], ['live', 'Live'], ['draft', 'Draft'], ['completed', 'Completed']];

export default function SchedulesPage() {
  const mine = useMySchedules();
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState('');
  const text = query.trim().toLowerCase();
  const list = mine.list.filter((s) => (!only || s.status === only) && `${s.name} ${s.location || ''}`.toLowerCase().includes(text));

  return (
    <AppShell topBarContent={<h1 className="text-sm font-semibold">My schedules</h1>}>
      <div className="mx-auto max-w-[100rem] space-y-4">
        <label className="relative block lg:max-w-xl">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-amber" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search your schedules" placeholder="Search by name or place"
            className="min-h-12 w-full rounded-full border border-border bg-panel-raised pl-11 pr-4 text-sm text-chalk outline-none transition focus:border-amber" />
        </label>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(([value, label]) => (
            <button key={label} type="button" onClick={() => setOnly(value)} aria-pressed={only === value}
              className={`min-h-10 rounded-full border px-4 text-xs transition active:scale-95 ${only === value ? 'border-amber bg-amber/15 text-amber' : 'border-border text-mist hover:text-chalk'}`}>
              {label}
              {mine.status === 'ready' && <span className="ml-1.5 font-mono opacity-70">{value ? mine.list.filter((s) => s.status === value).length : mine.list.length}</span>}
            </button>
          ))}
        </div>
        <ScheduleList {...mine} list={list} empty={mine.list.length ? 'Nothing matches. Try another word or filter.' : undefined} />
      </div>
    </AppShell>
  );
}
