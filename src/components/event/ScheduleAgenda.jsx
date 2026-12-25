import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Clock, GitBranch, LayoutGrid, List, MapPin, Search, Star, Users } from 'lucide-react';
import StatusBadge from '../primitives/StatusBadge';
import useNow from '../../hooks/useNow';
import { formatTime, getCurrentActivities } from '../../utils/scheduleTime';
import { badgeFor, buildChangeFeed, dateFromKey, formatClock, localDateKey, makeChangeBaseline } from '../../utils/scheduleChanges';
import { buildCategoryResolver, findVenueClashes, groupByDaySlot, naturalCompare } from '../../utils/activityGrouping';
import { ChangeChip, ChangeDetail, ChangeFeed } from './ChangeMarks';
import ScheduleVisual from './ScheduleVisual';

const GLOW_CSS = `
  @keyframes marshalPulseGlow {
    0%, 100% { box-shadow: 0 0 0 1px rgba(227,167,46,0.6), 0 0 12px 2px rgba(227,167,46,0.25); }
    50% { box-shadow: 0 0 0 1px rgba(227,167,46,0.9), 0 0 20px 6px rgba(227,167,46,0.45); }
  }
  .marshal-current-slot { animation: marshalPulseGlow 2.4s ease-in-out infinite; }
`;
const ROW_MIN = 15; // grid resolution: one row = 15 minutes
const ROW_PX = 20;

const fullDay = (key) => dateFromKey(key).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

function Pill({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-sm px-2.5 py-1 text-xs ${active ? 'bg-amber text-ink' : 'bg-panel-raised text-mist hover:text-chalk'}`}
    >
      {children}
    </button>
  );
}

function ActivityCard({
  a, color, category, badge, isLive, isClash, starred, onStar, canEdit, onManageStakeholders, onManageDependencies,
}) {
  const start = new Date(a.scheduledStart);
  const end = new Date(start.getTime() + (a.durationMinutes || 0) * 60000);
  const done = a.status === 'completed' || a.status === 'cancelled';
  const showStatus = isLive || (a.status && a.status !== 'scheduled');
  return (
    <div
      className={`rounded-md border bg-panel p-3 ${isLive ? 'marshal-current-slot border-amber' : 'border-border'} ${done ? 'opacity-60' : ''}`}
      style={{ borderLeftWidth: 3, borderLeftColor: color }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide" style={{ color }}>{category}</p>
          <p className={`mt-0.5 text-sm font-semibold leading-snug ${a.status === 'cancelled' ? 'line-through' : ''}`}>{a.title}</p>
        </div>
        <button
          type="button"
          onClick={onStar}
          aria-label={starred ? 'Stop following this event' : 'Follow this event'}
          aria-pressed={starred}
          className={`shrink-0 ${starred ? 'text-info' : 'text-mist hover:text-chalk'}`}
        >
          <Star size={16} fill={starred ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mist">
        <span className="inline-flex items-center gap-1">
          <Clock size={12} />{formatTime(start)}{a.durationMinutes ? ` – ${end.toDateString() === start.toDateString() ? '' : `${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, `}${formatTime(end)}` : ''}
        </span>
        {a.venue && <span className="inline-flex items-center gap-1"><MapPin size={12} />{a.venue}</span>}
        {a.durationMinutes ? <span>{a.durationMinutes} min</span> : null}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {showStatus && <StatusBadge status={isLive && a.status === 'scheduled' ? 'in_progress' : a.status} />}
        <ChangeChip badge={badge} />
        {isClash && (
          <span className="inline-flex items-center gap-1 rounded-sm bg-critical/10 px-1.5 py-0.5 text-[10px] font-medium text-critical">
            <AlertTriangle size={10} /> Venue clash
          </span>
        )}
        {canEdit && (
          <span className="ml-auto flex items-center gap-2">
            <button onClick={() => onManageStakeholders(a)} aria-label="Manage participants" className="text-mist hover:text-chalk">
              <Users size={16} />
            </button>
            <button onClick={() => onManageDependencies(a)} aria-label="Manage dependencies" className="text-mist hover:text-chalk">
              <GitBranch size={16} />
            </button>
          </span>
        )}
      </div>
      <ChangeDetail badge={badge} className="mt-1.5" />
    </div>
  );
}

/** Side-by-side lanes for overlapping blocks in one venue (interval partitioning). */
function assignLanes(blocks) {
  let cluster = [];
  let ends = [];
  let clusterEnd = 0;
  const flush = () => { cluster.forEach((b) => { b.lanes = ends.length; }); cluster = []; ends = []; };
  [...blocks].sort((a, b) => a.row0 - b.row0 || b.span - a.span).forEach((b) => {
    if (cluster.length && b.row0 >= clusterEnd) flush();
    let lane = ends.findIndex((end) => end <= b.row0);
    if (lane === -1) lane = ends.length;
    ends[lane] = b.row0 + b.span;
    b.lane = lane;
    cluster.push(b);
    clusterEnd = Math.max(clusterEnd, b.row0 + b.span);
  });
  flush();
}

/** Venues across, time down. Block height = duration. */
function VenueGrid({ items, dayKey, now, colorOf, resolve, clashIds, changes, schedule, liveIds }) {
  if (items.length === 0) {
    return <p className="rounded-md border border-border bg-panel p-4 text-sm text-mist">Nothing scheduled for this day with these filters.</p>;
  }
  const spans = items.map((a) => {
    const s = new Date(a.scheduledStart);
    const startMin = s.getHours() * 60 + s.getMinutes();
    const dur = a.durationMinutes > 0 ? a.durationMinutes : 30;
    return { a, start: s, startMin, endMin: Math.min(startMin + dur, 1440) };
  });
  const gridStart = Math.floor(Math.min(...spans.map((x) => x.startMin)) / 30) * 30;
  const gridEnd = Math.max(Math.ceil(Math.max(...spans.map((x) => x.endMin)) / 30) * 30, gridStart + 60);
  const rows = (gridEnd - gridStart) / ROW_MIN;

  const venueMap = new Map();
  spans.forEach((x) => {
    const label = (x.a.venue || '').trim();
    const key = label.toLowerCase().replace(/[\s_-]+/g, ' ');
    if (!venueMap.has(key)) venueMap.set(key, { key, label: label || 'No venue', blocks: [] });
    venueMap.get(key).blocks.push({
      ...x, key,
      row0: Math.floor((x.startMin - gridStart) / ROW_MIN) + 2,
      span: Math.max(2, Math.ceil((x.endMin - gridStart) / ROW_MIN) - Math.floor((x.startMin - gridStart) / ROW_MIN)),
    });
  });
  const venues = [...venueMap.values()].sort((p, q) => (p.key === '' ? 1 : q.key === '' ? -1 : naturalCompare(p.label, q.label)));
  venues.forEach((v) => {
    assignLanes(v.blocks);
    v.width = Math.max(...v.blocks.map((b) => b.lanes));
  });
  const colOf = new Map(venues.map((v, i) => [v.key, i + 2]));

  const labels = [];
  for (let m = gridStart; m < gridEnd; m += 30) labels.push(m);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const showNow = dayKey === localDateKey(now) && nowMin >= gridStart && nowMin < gridEnd;

  return (
    <div className="overflow-x-auto rounded-md border border-border bg-panel">
      <div
        className="grid"
        style={{
          gridTemplateColumns: `64px ${venues.map((v) => `minmax(${140 * v.width}px, ${v.width}fr)`).join(' ')}`,
          gridTemplateRows: `28px repeat(${rows}, ${ROW_PX}px)`,
          minWidth: 64 + venues.reduce((n, v) => n + 140 * v.width, 0),
          backgroundImage: 'linear-gradient(to bottom, transparent 39px, var(--color-border) 39px, var(--color-border) 40px)',
          backgroundSize: `100% ${ROW_PX * 2}px`,
          backgroundPosition: '0 28px',
        }}
      >
        {venues.map((v, i) => (
          <div key={v.key || 'none'} style={{ gridColumn: i + 2, gridRow: 1 }} className="truncate px-2 py-1.5 text-xs font-medium text-chalk" title={v.label}>
            {v.label}
          </div>
        ))}
        {labels.map((m) => (
          <div key={m} style={{ gridColumn: 1, gridRow: `${(m - gridStart) / ROW_MIN + 2} / span 2` }} className="px-2 pt-0.5 text-[10px] text-mist">
            {formatClock(m)}
          </div>
        ))}
        {venues.flatMap((v) => v.blocks).map((b) => {
          const { a, start } = b;
          const color = colorOf(resolve(a));
          const live = liveIds.has(String(a._id));
          const clash = clashIds.has(String(a._id));
          const badge = badgeFor(a, schedule, changes);
          const end = new Date(start.getTime() + (a.durationMinutes || 0) * 60000);
          return (
            <div
              key={a._id}
              title={`${a.title} · ${formatTime(start)}${a.durationMinutes ? ` – ${formatTime(end)}` : ''}${a.venue ? ` · ${a.venue}` : ''}`}
              style={{
                gridColumn: colOf.get(b.key),
                gridRow: `${b.row0} / span ${b.span}`,
                justifySelf: 'start',
                width: `calc(${100 / b.lanes}% - 4px)`,
                marginLeft: `calc(${(100 * b.lane) / b.lanes}% + 2px)`,
                marginTop: 1,
                marginBottom: 1,
                backgroundColor: `${color}26`,
                borderLeft: `3px solid ${color}`,
              }}
              className={`relative overflow-hidden rounded-sm px-1.5 py-0.5 text-[11px] leading-tight ${
                live ? 'marshal-current-slot ring-1 ring-amber' : clash ? 'ring-1 ring-critical' : ''
              } ${a.status === 'cancelled' ? 'line-through opacity-50' : ''}`}
            >
              <p className="truncate font-medium text-chalk">{a.title}</p>
              <p className="truncate text-mist">{formatTime(start)}</p>
              {badge && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-info" />}
            </div>
          );
        })}
        {showNow && (
          <div
            className="z-10 bg-amber"
            style={{
              gridColumn: '1 / -1',
              gridRow: Math.floor((nowMin - gridStart) / ROW_MIN) + 2,
              alignSelf: 'start',
              marginTop: (((nowMin - gridStart) % ROW_MIN) / ROW_MIN) * ROW_PX,
              height: 2,
            }}
          />
        )}
      </div>
    </div>
  );
}

export default function ScheduleAgenda({
  activities, schedule, changes, removed, canEdit, onManageStakeholders, onManageDependencies,
}) {
  const now = useNow();
  const [view, setView] = useState('agenda');
  const [dayPick, setDayPick] = useState(''); // '' = follow the default day, 'all' = every day
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [onlyStarred, setOnlyStarred] = useState(false);

  const starKey = schedule?._id ? `marshal.stars.${schedule._id}` : null;
  const [stars, setStars] = useState(() => {
    try {
      const saved = starKey ? window.localStorage.getItem(starKey) : null;
      return new Set(saved ? JSON.parse(saved) : []);
    } catch { return new Set(); }
  });
  useEffect(() => {
    try { if (starKey) window.localStorage.setItem(starKey, JSON.stringify([...stars])); } catch { /* per-viewer convenience only */ }
  }, [stars, starKey]);
  const toggleStar = (id) => setStars((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const valid = useMemo(() => activities.filter((a) => !Number.isNaN(new Date(a.scheduledStart).getTime())), [activities]);
  const cat = useMemo(() => buildCategoryResolver(valid), [valid]);
  const clashIds = useMemo(() => findVenueClashes(valid), [valid]);
  const liveIds = useMemo(() => new Set(getCurrentActivities(valid, now).map((a) => String(a._id))), [valid, now]);
  const dayKeys = useMemo(() => [...new Set(valid.map((a) => localDateKey(a.scheduledStart)))].sort(), [valid]);
  const changeSchedule = useMemo(() => makeChangeBaseline(schedule, activities), [schedule, activities]);
  const feedRows = useMemo(
    () => buildChangeFeed({ changes, removed, entities: activities, schedule: changeSchedule }),
    [changes, removed, activities, changeSchedule]
  );

  const todayKey = localDateKey(now);
  const defaultDay = dayKeys.includes(todayKey) ? todayKey : (dayKeys.find((k) => k > todayKey) || 'all');
  const selected = dayPick || defaultDay;
  const effDay = view === 'grid' && selected === 'all' ? (dayKeys[0] || '') : selected;
  const activeCategory = cat.names.includes(category) ? category : '';
  const q = query.trim().toLowerCase();

  const filtered = useMemo(() => valid.filter((a) => {
    if (activeCategory && cat.resolve(a) !== activeCategory) return false;
    if (onlyStarred && !stars.has(String(a._id))) return false;
    if (q && !`${a.title} ${a.venue || ''} ${a.description || ''} ${cat.resolve(a)}`.toLowerCase().includes(q)) return false;
    return true;
  }), [valid, activeCategory, onlyStarred, stars, q, cat]);

  const dayCounts = useMemo(() => {
    const m = new Map();
    filtered.forEach((a) => {
      const k = localDateKey(a.scheduledStart);
      m.set(k, (m.get(k) || 0) + 1);
    });
    return m;
  }, [filtered]);

  const dayScoped = useMemo(
    () => (effDay && effDay !== 'all' ? filtered.filter((a) => localDateKey(a.scheduledStart) === effDay) : filtered),
    [filtered, effDay]
  );
  const agendaDays = useMemo(() => groupByDaySlot(dayScoped), [dayScoped]);
  const categoryCounts = useMemo(
    () => cat.names.map((n) => ({ name: n, count: valid.filter((a) => cat.resolve(a) === n).length })),
    [cat, valid]
  );

  const clearFilters = () => { setCategory(''); setQuery(''); setOnlyStarred(false); };
  const hasFilters = Boolean(activeCategory || q || onlyStarred);

  if (valid.length === 0) return <p className="text-sm text-mist">No activities yet.</p>;

  return (
    <div className="space-y-3">
      <style>{GLOW_CSS}</style>
      <ScheduleVisual type={schedule?.sourceDocumentType} items={valid} />

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1.5">
          <Pill active={view === 'agenda'} onClick={() => setView('agenda')}><span className="inline-flex items-center gap-1"><List size={12} /> Agenda</span></Pill>
          {schedule?.sourceDocumentType !== 'Project / Work Schedule' && (
            <Pill active={view === 'grid'} onClick={() => setView('grid')}><span className="inline-flex items-center gap-1"><LayoutGrid size={12} /> Venue grid</span></Pill>
          )}
        </div>
        <Pill active={onlyStarred} onClick={() => setOnlyStarred((s) => !s)}>
          <span className="inline-flex items-center gap-1"><Star size={12} fill={onlyStarred ? 'currentColor' : 'none'} /> Following{stars.size ? ` (${stars.size})` : ''}</span>
        </Pill>
        <div className="relative min-w-[180px] flex-1">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-mist" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search event, team or venue"
            className="w-full rounded-sm border border-border bg-panel py-1.5 pl-8 pr-2 text-sm text-chalk placeholder:text-mist focus:outline-none focus:ring-1 focus:ring-info"
          />
        </div>
      </div>

      {dayKeys.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {view === 'agenda' && <Pill active={effDay === 'all'} onClick={() => setDayPick('all')}>All days</Pill>}
          {dayKeys.map((k, i) => (
            <Pill key={k} active={effDay === k} onClick={() => setDayPick(k)}>
              Day {i + 1} · {dateFromKey(k).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              <span className="ml-1.5 opacity-70">{dayCounts.get(k) || 0}</span>
            </Pill>
          ))}
        </div>
      )}

      {cat.names.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          <Pill active={!activeCategory} onClick={() => setCategory('')}>All</Pill>
          {categoryCounts.map(({ name, count }) => (
            <Pill key={name} active={activeCategory === name} onClick={() => setCategory(name)}>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.colorOf(name) }} />
                {name}<span className="opacity-70">{count}</span>
              </span>
            </Pill>
          ))}
        </div>
      )}

      <ChangeFeed rows={feedRows} />

      <p className="text-xs text-mist">
        {dayScoped.length} of {valid.length} events
        {hasFilters && <button type="button" onClick={clearFilters} className="ml-2 text-info hover:underline">Clear filters</button>}
      </p>

      {view === 'grid' ? (
        <VenueGrid
          items={dayScoped}
          dayKey={effDay}
          now={now}
          colorOf={cat.colorOf}
          resolve={cat.resolve}
          clashIds={clashIds}
          changes={changes}
          schedule={changeSchedule}
          liveIds={liveIds}
        />
      ) : agendaDays.length === 0 ? (
        <p className="rounded-md border border-border bg-panel p-4 text-sm text-mist">No events match these filters.</p>
      ) : (
        <div className="space-y-5">
          {agendaDays.map((day) => (
            <section key={day.dayKey} className="space-y-3">
              {effDay === 'all' && (
                <h3 className={`text-sm font-medium ${day.dayKey === todayKey ? 'text-amber' : 'text-chalk'}`}>
                  {fullDay(day.dayKey)}
                  {day.dayKey === todayKey && <span className="ml-2 text-[10px]">TODAY</span>}
                </h3>
              )}
              {day.slots.map((slot) => (
                <div key={slot.minute}>
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="font-mono text-sm text-chalk">{formatClock(slot.minute)}</span>
                    {slot.list.length > 1 && <span className="text-[11px] text-mist">{slot.list.length} at the same time</span>}
                    <span className="h-px flex-1 bg-border" />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {slot.list.map((a) => {
                      const id = String(a._id);
                      const name = cat.resolve(a);
                      return (
                        <ActivityCard
                          key={id}
                          a={a}
                          color={cat.colorOf(name)}
                          category={name}
                          badge={badgeFor(a, changeSchedule, changes)}
                          isLive={liveIds.has(id)}
                          isClash={clashIds.has(id)}
                          starred={stars.has(id)}
                          onStar={() => toggleStar(id)}
                          canEdit={canEdit}
                          onManageStakeholders={onManageStakeholders}
                          onManageDependencies={onManageDependencies}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
