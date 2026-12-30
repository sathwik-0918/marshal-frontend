import { useAuth } from '../lib/auth';
import { Link } from 'react-router-dom';
import { ArrowRight, FileUp, Sparkles } from 'lucide-react';
import AppShell from '../layouts/AppShell';
import ScheduleList from '../components/ui/ScheduleList';
import useMySchedules from '../hooks/useMySchedules';
import { spot } from '../utils/spot';

const ACTIONS = [
  { to: '/schedules/new', icon: Sparkles, title: 'Create a timetable', text: 'Describe it in your own words', main: true },
  { to: '/schedules/new?mode=document', icon: FileUp, title: 'Import a file', text: 'PDF, text or CSV you already have' },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const mine = useMySchedules();
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const stats = [['Schedules', mine.list.length], ['Live', mine.list.filter((s) => s.status === 'live').length], ['Drafts', mine.list.filter((s) => s.status === 'draft').length]];

  return (
    <AppShell topBarContent={<h1 className="text-sm font-semibold">Overview</h1>}>
      <div className="mx-auto max-w-[100rem] space-y-6">
        <section className="rise relative overflow-hidden rounded-2xl border border-border bg-panel p-5 sm:p-8">
          <div className="aurora -right-10 -top-24 h-64 w-64 bg-cat-fest/30" />
          <div className="aurora -bottom-28 left-10 h-64 w-64 bg-amber/25" />
          <div className="relative">
            <p className="text-xs text-mist">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-4xl">{hello}, <span className="text-shine">{user?.name?.split(' ')[0] || 'there'}</span></h2>
            <p className="mt-2 text-sm text-mist">What shall we plan today?</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:max-w-3xl">
              {ACTIONS.map(({ to, icon: Icon, title, text, main }) => (
                <Link key={to} to={to} onPointerMove={spot}
                  className={`group flex items-center gap-3 rounded-xl border p-4 transition hover:-translate-y-0.5 active:scale-[0.98] ${main ? 'btn-glow border-amber bg-amber text-ink' : 'spotlight border-border bg-panel-raised/70 hover:border-amber/60'}`}>
                  <Icon size={22} className={main ? '' : 'text-amber'} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{title}</span>
                    <span className={`block text-xs ${main ? 'text-ink/70' : 'text-mist'}`}>{text}</span>
                  </span>
                  <ArrowRight size={18} className="transition group-hover:translate-x-1" />
                </Link>
              ))}
            </div>
          </div>
        </section>

        {mine.status === 'ready' && mine.list.length > 0 && (
          <div className="grid grid-cols-3 gap-3 lg:max-w-xl">
            {stats.map(([label, value], i) => (
              <div key={label} className="rise rounded-lg border border-border bg-panel p-3" style={{ '--i': i + 1 }}>
                <p className="font-mono text-2xl text-amber">{value}</p>
                <p className="text-xs text-mist">{label}</p>
              </div>
            ))}
          </div>
        )}

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-mist">Your schedules</h2>
            {mine.list.length > 4 && <Link to="/schedules" className="text-xs text-amber hover:underline">See all</Link>}
          </div>
          <ScheduleList {...mine} list={mine.list.slice(0, 4)} />
        </section>
      </div>
    </AppShell>
  );
}
