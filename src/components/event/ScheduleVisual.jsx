import { useMemo, useState } from 'react';
import { formatClock, localDateKey } from '../../utils/scheduleChanges';

const COLORS = ['#f59e0b', '#38bdf8', '#a78bfa', '#34d399', '#fb7185', '#facc15', '#2dd4bf', '#f472b6'];
const KINDS = {
  'Project / Work Schedule': 'project',
  'CRT / Training Program': 'crt',
  'Cultural / College Events': 'stage',
  'Event Schedule': 'stage',
  'Custom Schedule': 'stage',
};

const readInfo = (text) => Object.fromEntries(String(text || '').split(' | ').map((part) => {
  const i = part.indexOf(': ');
  return i < 0 ? [part, ''] : [part.slice(0, i), part.slice(i + 2)];
}));
const list = (value) => (value ? value.split('; ') : []);
const uniq = (values) => [...new Set(values)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const colorMap = (names) => { const u = uniq(names); return (n) => COLORS[u.indexOf(n) % COLORS.length]; };
const minuteOf = (d) => d.getHours() * 60 + d.getMinutes();
const dayLabel = (key) => new Date(`${key}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const chip = (on) => `rounded-full border px-2.5 py-1 text-[11px] ${on ? 'border-amber text-amber' : 'border-border text-mist'}`;

function keysBetween(a, b) {
  const out = [];
  const d = new Date(`${a}T00:00:00`);
  while (localDateKey(d) <= b && out.length < 400) { out.push(localDateKey(d)); d.setDate(d.getDate() + 1); }
  return out;
}

function Gantt({ items }) {
  const [focus, setFocus] = useState('');
  const tasks = [...items].sort((a, b) => a.start - b.start || a.title.localeCompare(b.title)).map((t) => ({
    ...t,
    from: t.day,
    to: localDateKey(new Date(t.start.getTime() + t.minutes * 60000)),
    float: t.info['Float until'],
    after: list(t.info.After),
    critical: t.info.Slack === '0',
  }));
  const days = keysBetween(
    tasks.reduce((m, t) => (t.from < m ? t.from : m), tasks[0].from),
    tasks.reduce((m, t) => { const e = t.float > t.to ? t.float : t.to; return e > m ? e : m; }, tasks[0].to),
  );
  const W = 26;
  const col = (key) => days.indexOf(key);
  const byName = new Map(tasks.map((t) => [t.title, t]));
  const walk = (name, next, seen = new Set()) => {
    next(name).forEach((n) => { if (!seen.has(n)) { seen.add(n); walk(n, next, seen); } });
    return seen;
  };
  const blockers = walk(focus, (n) => byName.get(n)?.after || []);
  const blocked = walk(focus, (n) => tasks.filter((t) => t.after.includes(n)).map((t) => t.title));
  const lit = (n) => !focus || n === focus || blockers.has(n) || blocked.has(n);
  const today = col(localDateKey(new Date()));

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-2 text-[11px]">
        <span className={chip(false)}>{tasks.length} tasks</span>
        <span className={chip(false)}>ends {dayLabel(days[days.length - 1])}</span>
        <span className="rounded-full bg-critical/15 px-2.5 py-1 text-critical">{tasks.filter((t) => t.critical).length} critical: any delay moves the finish</span>
      </div>
      <div className="max-h-[60vh] overflow-auto">
        <div style={{ width: 170 + days.length * W }}>
          <div className="flex text-[10px] text-mist">
            <div className="sticky left-0 z-10 w-[170px] shrink-0 bg-panel" />
            {days.map((d, i) => {
              const date = new Date(`${d}T00:00:00`);
              return (
                <div key={d} style={{ width: W }} className={`shrink-0 text-center ${[0, 6].includes(date.getDay()) ? 'opacity-40' : ''}`}>
                  <div className="h-3 whitespace-nowrap">{i === 0 || date.getDate() === 1 ? date.toLocaleDateString('en-IN', { month: 'short' }) : ''}</div>
                  <div>{date.getDate()}</div>
                </div>
              );
            })}
          </div>
          {tasks.map((t) => (
            <button key={t.id} type="button" onClick={() => setFocus(focus === t.title ? '' : t.title)}
              className={`flex w-full items-center border-t border-border text-left transition-opacity ${lit(t.title) ? '' : 'opacity-20'}`}>
              <span className="sticky left-0 z-10 w-[170px] shrink-0 bg-panel py-1 pr-2">
                <span className="block truncate text-xs text-chalk">{t.title}</span>
                <span className="block truncate text-[10px] text-mist">{t.info.Owner || 'no owner'}</span>
              </span>
              <span className="relative block h-9" style={{ width: days.length * W }}>
                {today >= 0 && <span className="absolute inset-y-0 w-px bg-amber" style={{ left: today * W }} />}
                <span className="absolute top-2 h-5 rounded-full" style={{
                  left: col(t.from) * W + 2,
                  width: (col(t.to) - col(t.from) + 1) * W - 4,
                  background: t.critical ? 'linear-gradient(90deg,#ef4444,#f59e0b)' : '#38bdf8',
                  boxShadow: t.critical ? '0 0 12px rgba(239,68,68,0.55)' : 'none',
                }} />
                {t.float && <span className="absolute top-3.5 h-2 rounded-full border border-dashed border-mist" style={{ left: (col(t.to) + 1) * W, width: (col(t.float) - col(t.to)) * W - 2 }} />}
              </span>
            </button>
          ))}
        </div>
      </div>
      <p className="mt-2 text-[11px] text-mist">
        {focus
          ? `${focus}: waits for ${byName.get(focus)?.after.join(', ') || 'nothing'}; holds up ${[...blocked].join(', ') || 'nothing'}.`
          : 'Glowing bars are the critical path. Dashed tails show spare time. Tap a task to trace its chain.'}
      </p>
    </div>
  );
}

function Board({ items }) {
  const [pick, setPick] = useState('');
  const now = new Date();
  const batches = uniq(items.map((i) => i.info.Batch || 'All'));
  const days = [...new Set(items.map((i) => i.day))].sort();
  const modules = uniq(items.map((i) => i.type));
  const color = colorMap(modules);
  const trainers = uniq(items.map((i) => i.info.Trainer).filter(Boolean));
  const lit = (i) => !pick || i.type === pick || i.info.Trainer === pick;

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {modules.map((m) => (
          <button key={m} type="button" className={chip(pick === m)} onClick={() => setPick(pick === m ? '' : m)}>
            <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: color(m) }} />{m}
          </button>
        ))}
        {trainers.map((t) => (
          <button key={t} type="button" className={chip(pick === t)} onClick={() => setPick(pick === t ? '' : t)}>👤 {t}</button>
        ))}
      </div>
      <div className="max-h-[60vh] overflow-auto">
        <table className="w-full border-separate border-spacing-1 text-left">
          <thead>
            <tr>
              <th className="sticky left-0 top-0 z-20 bg-panel" />
              {batches.map((b) => {
                const mine = items.filter((i) => (i.info.Batch || 'All') === b);
                const over = mine.filter((i) => i.start.getTime() + i.minutes * 60000 <= now.getTime());
                return (
                  <th key={b} className="sticky top-0 z-10 min-w-[150px] bg-panel p-1 align-top">
                    <div className="text-xs text-chalk">{b}</div>
                    <div className="my-1 flex h-1.5 overflow-hidden rounded-full bg-border">
                      {modules.map((m) => <span key={m} style={{ width: `${(over.filter((i) => i.type === m).length / mine.length) * 100}%`, background: color(m) }} />)}
                    </div>
                    <div className="text-[10px] font-normal text-mist">{over.length} of {mine.length} sessions done</div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d}>
                <th className={`sticky left-0 z-10 whitespace-nowrap bg-panel pr-2 align-top text-[11px] font-medium ${d === localDateKey(now) ? 'text-amber' : 'text-mist'}`}>{dayLabel(d)}</th>
                {batches.map((b) => (
                  <td key={b} className="space-y-1 align-top">
                    {items.filter((i) => i.day === d && (i.info.Batch || 'All') === b).sort((x, y) => x.start - y.start).map((i) => (
                      <div key={i.id} className={`rounded-sm p-1.5 text-[11px] ${lit(i) ? '' : 'opacity-20'}`} style={{ background: `${color(i.type)}26`, borderLeft: `3px solid ${color(i.type)}` }}>
                        <div className="font-medium text-chalk">{i.type}</div>
                        <div className="text-mist">{formatClock(minuteOf(i.start))} · {i.info.Session}</div>
                        <div className="text-mist">{i.info.Trainer}{i.venue ? ` · ${i.venue}` : ''}</div>
                      </div>
                    ))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Lineup({ items }) {
  const [day, setDay] = useState('');
  const [who, setWho] = useState('');
  const days = [...new Set(items.map((i) => i.day))].sort();
  const now = new Date();
  const today = localDateKey(now);
  const active = days.includes(day) ? day : (days.includes(today) ? today : days[0]);
  const shown = items.filter((i) => i.day === active);
  const stages = uniq(shown.map((i) => i.venue || 'Main'));
  const color = colorMap(items.map((i) => i.type));
  const from = Math.floor(Math.min(...shown.map((i) => minuteOf(i.start))) / 60) * 60;
  const to = Math.ceil(Math.max(...shown.map((i) => minuteOf(i.start) + i.minutes)) / 60) * 60;
  const PX = 1.6;
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, n) => from + n * 60);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        {days.map((d) => <button key={d} type="button" className={chip(d === active)} onClick={() => setDay(d)}>{dayLabel(d)}</button>)}
        {who && <button type="button" className={chip(true)} onClick={() => setWho('')}>Following {who} ✕</button>}
      </div>
      <div className="max-h-[65vh] overflow-auto">
        <div className="flex min-w-max gap-2 pt-6">
          <div className="relative w-14 shrink-0" style={{ height: (to - from) * PX }}>
            {hours.map((h) => <span key={h} className="absolute right-1 -translate-y-1/2 text-[10px] text-mist" style={{ top: (h - from) * PX }}>{formatClock(h)}</span>)}
          </div>
          {stages.map((stage) => (
            <div key={stage} className="relative min-w-[170px] flex-1 rounded-sm bg-panel-raised" style={{ height: (to - from) * PX }}>
              <div className="absolute -top-6 w-full truncate text-center text-xs font-semibold uppercase tracking-widest text-chalk">{stage}</div>
              {hours.map((h) => <span key={h} className="absolute inset-x-0 border-t border-border/50" style={{ top: (h - from) * PX }} />)}
              {active === today && minuteOf(now) >= from && minuteOf(now) <= to && <span className="absolute inset-x-0 z-10 border-t-2 border-amber" style={{ top: (minuteOf(now) - from) * PX }} />}
              {shown.filter((i) => (i.venue || 'Main') === stage).map((i) => {
                const people = list(i.info.Performers);
                const c = color(i.type);
                return (
                  <div key={i.id} title={`${i.title} ${people.join(', ')}`}
                    className={`absolute inset-x-1 overflow-hidden rounded-md px-2 py-1 ${who && !people.includes(who) ? 'opacity-20' : ''}`}
                    style={{ top: (minuteOf(i.start) - from) * PX, height: Math.max(i.minutes * PX - 3, 30), background: `linear-gradient(135deg, ${c}59, ${c}14)`, border: `1px solid ${c}80`, borderLeft: `4px solid ${c}` }}>
                    <div className="truncate text-xs font-semibold text-chalk">{i.title}</div>
                    <div className="truncate text-[10px] text-mist">{formatClock(minuteOf(i.start))} · {i.minutes} min · {i.type}</div>
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {people.map((p) => <button key={p} type="button" onClick={() => setWho(p)} className="rounded-full bg-ink/60 px-1.5 text-[10px] text-chalk">{p}</button>)}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ScheduleVisual({ type, items }) {
  const kind = KINDS[type];
  const parsed = useMemo(() => (kind ? (items || []).map((r, n) => {
    const start = new Date(r.scheduledStart);
    return {
      id: String(r._id || n), title: r.title, start, day: localDateKey(start), minutes: Number(r.durationMinutes),
      venue: r.venue || '', type: r.activityType || 'Event', status: r.status, info: readInfo(r.description),
    };
  }).filter((i) => !Number.isNaN(i.start.getTime()) && i.status !== 'cancelled') : []), [kind, items]);
  if (!parsed.length) return null;
  const View = { project: Gantt, crt: Board, stage: Lineup }[kind];
  return <div className="rounded-sm border border-border bg-panel p-3"><View items={parsed} /></div>;
}
