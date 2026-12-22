import { useMemo, useState } from 'react';
import { Clock, MapPin } from 'lucide-react';
import StatusBadge from '../primitives/StatusBadge';
import useNow from '../../hooks/useNow';
import { formatTime } from '../../utils/scheduleTime';
import {
  buildExamModel, filterByBranch, groupByDay, computeFreeDays, sessionTag, parseExamTitle,
} from '../../utils/examGrouping';
import { badgeFor, buildChangeFeed, dateFromKey, formatClock, localDateKey } from '../../utils/scheduleChanges';
import { ChangeChip, ChangeDetail, ChangeFeed } from './ChangeMarks';

const GLOW_CSS = `
  @keyframes marshalPulseGlow {
    0%, 100% { box-shadow: 0 0 0 1px rgba(227,167,46,0.6), 0 0 12px 2px rgba(227,167,46,0.25); }
    50% { box-shadow: 0 0 0 1px rgba(227,167,46,0.9), 0 0 20px 6px rgba(227,167,46,0.45); }
  }
  .marshal-current-slot { animation: marshalPulseGlow 2.4s ease-in-out infinite; }
`;

const longDay = (key) => dateFromKey(key).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
const shortDay = (key) => dateFromKey(key).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

function relativeDay(dateKey, now) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((dateFromKey(dateKey) - today) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return diff > 1 ? `In ${diff} days` : '';
}

function Chip({ active, onClick, title, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`rounded-sm px-2.5 py-1 text-xs ${active ? 'bg-amber text-ink' : 'bg-panel-raised text-mist hover:text-chalk'}`}
    >
      {children}
    </button>
  );
}

function SubjectRow({ group, schedule, changes, branchMode, activeBranch }) {
  const rows = group.items.map((it) => ({ it, badge: badgeFor(it.activity, schedule, changes) }));
  const allCancelled = rows.every(({ it }) => it.activity.status === 'cancelled');
  const changed = rows.filter(({ badge }) => badge);
  const venues = [...new Set(rows.map(({ it }) => (it.activity.venue || '').trim()).filter(Boolean))];
  return (
    <li className="px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <p className={`min-w-0 text-sm font-medium ${allCancelled ? 'line-through opacity-60' : ''}`}>{group.subject}</p>
        {allCancelled && <StatusBadge status="cancelled" />}
        {venues.length === 1 && (
          <span className="inline-flex items-center gap-1 text-xs text-mist"><MapPin size={12} />{venues[0]}</span>
        )}
        {branchMode && !activeBranch && (
          <div className="flex flex-wrap gap-1">
            {rows.map(({ it, badge }) => (
              <span
                key={it.id}
                title={it.branchName || it.branchKey || 'Common to all branches'}
                className={`rounded-sm px-1.5 py-0.5 text-[11px] ${badge ? 'bg-info/15 text-info' : 'bg-panel-raised text-mist'} ${
                  it.activity.status === 'cancelled' ? 'line-through opacity-60' : ''
                }`}
              >
                {it.branchCode || it.branchName || 'Common'}
              </span>
            ))}
          </div>
        )}
      </div>
      {changed.map(({ it, badge }) => (
        <div key={it.id} className="mt-1.5 flex flex-wrap items-start gap-2">
          <ChangeChip badge={badge} />
          {branchMode && !activeBranch && <span className="text-[11px] text-chalk">{it.branchCode || it.branchName}</span>}
          <ChangeDetail badge={badge} />
        </div>
      ))}
    </li>
  );
}

function OverviewGrid({ items, activeBranch, schedule, changes, todayKey }) {
  const slots = [...new Set(items.map((it) => it.startMin))].sort((a, b) => a - b);
  const dateKeys = [...new Set(items.map((it) => it.dateKey))].sort();
  return (
    <div className="overflow-x-auto rounded-md border border-border bg-panel">
      <table className="w-full min-w-max text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs text-mist">
            <th className="px-3 py-2 font-medium">Date</th>
            {slots.map((m) => (
              <th key={m} className="px-3 py-2 font-medium">
                {formatClock(m)} <span className="ml-1 rounded-sm bg-panel-raised px-1 text-[10px]">{sessionTag(m)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {dateKeys.map((key) => (
            <tr key={key}>
              <td className={`whitespace-nowrap px-3 py-2 text-xs font-medium ${key === todayKey ? 'text-amber' : 'text-chalk'}`}>
                {shortDay(key)}
              </td>
              {slots.map((m) => {
                const list = items.filter((it) => it.dateKey === key && it.startMin === m);
                const anyChange = list.some((it) => badgeFor(it.activity, schedule, changes));
                return (
                  <td key={m} className="px-3 py-2 align-top">
                    {list.length === 0 ? (
                      <span className="text-mist/40">—</span>
                    ) : activeBranch ? (
                      list.map((it) => <p key={it.id} className="text-xs text-chalk">{it.subject}</p>)
                    ) : (
                      <span className="text-xs text-mist">{list.length} {list.length === 1 ? 'exam' : 'exams'}</span>
                    )}
                    {anyChange && <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-info align-middle" title="Updated" />}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ExamTimetableView({ activities, schedule, changes, removed }) {
  const now = useNow();
  const model = useMemo(() => buildExamModel(activities), [activities]);
  const storageKey = schedule?._id ? `marshal.exam.branch.${schedule._id}` : null;
  const [branch, setBranch] = useState(() => {
    try { return (storageKey && window.localStorage.getItem(storageKey)) || ''; } catch { return ''; }
  });
  const [tab, setTab] = useState('days');
  const activeBranch = model.branches.some((b) => b.key === branch) ? branch : '';

  const pickBranch = (key) => {
    setBranch(key);
    try {
      if (storageKey) {
        if (key) window.localStorage.setItem(storageKey, key);
        else window.localStorage.removeItem(storageKey);
      }
    } catch { /* remembered branch is a convenience only */ }
  };

  const visible = useMemo(() => filterByBranch(model.items, activeBranch), [model.items, activeBranch]);
  const days = useMemo(() => groupByDay(visible, model.branchMode), [visible, model.branchMode]);
  const freeDays = useMemo(() => (activeBranch ? computeFreeDays(visible) : new Map()), [visible, activeBranch]);

  const feedRows = useMemo(() => {
    const all = buildChangeFeed({ changes, removed, entities: activities, schedule });
    if (!activeBranch) return all;
    const ids = new Set(visible.map((it) => it.id));
    return all.filter((row) => (row.kind === 'removed'
      ? ['', activeBranch].includes(parseExamTitle(row.title).branchKey)
      : ids.has(row.id)));
  }, [changes, removed, activities, schedule, visible, activeBranch]);

  const upcoming = useMemo(
    () => visible.filter((it) => it.end > now && it.activity.status !== 'cancelled').sort((a, b) => a.start - b.start),
    [visible, now]
  );

  if (model.items.length === 0) return <p className="text-sm text-mist">No exam sessions found.</p>;

  const next = upcoming[0];
  const nextGroup = next ? upcoming.filter((it) => it.start.getTime() === next.start.getTime()) : [];
  const nextSubjects = [...new Set(nextGroup.map((it) => it.subject))];
  const todayKey = localDateKey(now);

  return (
    <div className="space-y-4">
      <style>{GLOW_CSS}</style>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-border bg-panel p-3 sm:col-span-2">
          {next ? (
            <>
              <p className="text-[11px] uppercase tracking-wide text-mist">
                {now >= next.start ? 'In progress' : 'Next exam'} · {relativeDay(next.dateKey, now) || shortDay(next.dateKey)}
              </p>
              <p className="mt-1 text-base font-semibold">
                {nextSubjects[0]}{nextSubjects.length > 1 ? ` + ${nextSubjects.length - 1} more` : ''}
              </p>
              <p className="mt-0.5 text-xs text-mist">{formatTime(next.start)} – {formatTime(next.end)}</p>
            </>
          ) : (
            <p className="text-sm text-mist">No upcoming exams{activeBranch ? ' for this branch' : ''} - all sessions are over.</p>
          )}
        </div>
        <div className="rounded-md border border-border bg-panel p-3">
          <p className="text-[11px] uppercase tracking-wide text-mist">Overview</p>
          <p className="mt-1 text-base font-semibold">{visible.length} {visible.length === 1 ? 'exam' : 'exams'}</p>
          <p className="mt-0.5 text-xs text-mist">
            {days.length} {days.length === 1 ? 'day' : 'days'}
            {days.length > 0 && ` · ${shortDay(days[0].dateKey)}${days.length > 1 ? ` – ${shortDay(days[days.length - 1].dateKey)}` : ''}`}
          </p>
        </div>
      </div>

      <ChangeFeed rows={feedRows} />

      {model.branchMode && (
        <div>
          <p className="mb-1.5 text-xs text-mist">Show exams for</p>
          <div className="flex flex-wrap gap-1.5">
            <Chip active={!activeBranch} onClick={() => pickBranch('')}>All branches</Chip>
            {model.branches.map((b) => (
              <Chip key={b.key} active={activeBranch === b.key} onClick={() => pickBranch(b.key)} title={b.name}>
                {b.label}
              </Chip>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-1.5">
        <Chip active={tab === 'days'} onClick={() => setTab('days')}>Day by day</Chip>
        <Chip active={tab === 'overview'} onClick={() => setTab('overview')}>Overview grid</Chip>
      </div>

      {tab === 'overview' ? (
        <OverviewGrid items={visible} activeBranch={activeBranch} schedule={schedule} changes={changes} todayKey={todayKey} />
      ) : (
        <div className="space-y-5">
          {days.map((day) => {
            const isToday = day.dateKey === todayKey;
            const free = freeDays.get(day.dateKey);
            return (
              <section key={day.dateKey} id={`exam-day-${day.dateKey}`}>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <h3 className={`text-sm font-medium ${isToday ? 'text-amber' : 'text-chalk'}`}>{longDay(day.dateKey)}</h3>
                  {isToday && <span className="text-[10px] font-medium text-amber">TODAY</span>}
                  {free > 0 && (
                    <span className="rounded-sm bg-panel-raised px-1.5 py-0.5 text-[11px] text-mist">
                      {free} free {free === 1 ? 'day' : 'days'} before this
                    </span>
                  )}
                  {free === 0 && (
                    <span className="rounded-sm bg-warning/10 px-1.5 py-0.5 text-[11px] text-warning">Day right after an exam</span>
                  )}
                </div>
                <div className="space-y-2">
                  {day.sessions.map((s) => {
                    const live = now >= s.start && now < s.end;
                    return (
                      <div
                        key={s.startMin}
                        className={`rounded-md border ${live ? 'marshal-current-slot border-amber bg-amber/10' : 'border-border bg-panel'}`}
                      >
                        <div className="flex items-center justify-between gap-3 border-b border-border/60 px-3 py-2">
                          <div className="flex items-center gap-2">
                            <Clock size={13} className="text-mist" />
                            <span className="text-sm font-medium">{formatTime(s.start)} – {formatTime(s.end)}</span>
                            <span className="rounded-sm bg-panel-raised px-1.5 py-0.5 text-[10px] font-medium text-mist">{sessionTag(s.startMin)}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-mist">
                            {live && <span className="font-medium text-amber">NOW</span>}
                            <span>{s.count} {s.count === 1 ? 'exam' : 'exams'}</span>
                          </div>
                        </div>
                        <ul className="divide-y divide-border/60">
                          {s.subjects.map((g) => (
                            <SubjectRow
                              key={g.key}
                              group={g}
                              schedule={schedule}
                              changes={changes}
                              branchMode={model.branchMode}
                              activeBranch={activeBranch}
                            />
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
