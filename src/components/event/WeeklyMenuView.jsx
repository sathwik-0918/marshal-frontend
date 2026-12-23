import { Fragment, useMemo, useState } from 'react';
import { Coffee, Cookie, Moon, Utensils } from 'lucide-react';
import useNow from '../../hooks/useNow';
import { parseMetadata, WEEKDAY_ORDER, MEAL_ORDER } from '../../utils/referenceEntry';
import { badgeFor, buildChangeFeed, formatChangeValue, formatClock, makeChangeBaseline, splitMenuItems } from '../../utils/scheduleChanges';
import { ChangeChip, ChangeDetail, ChangeFeed } from './ChangeMarks';

// Presentational only - for the "NOW serving" glow. The document itself states no exact times.
const MEAL_WINDOWS = { Breakfast: [360, 600], Lunch: [720, 900], Snacks: [960, 1080], Dinner: [1140, 1320] };
const MEAL_ICONS = { Breakfast: Coffee, Lunch: Utensils, Snacks: Cookie, Dinner: Moon };
// Deliberately conservative: only words that unambiguously mean non-veg. No "veg" label is ever shown.
const NON_VEG = /\b(?:chicken|mutton|lamb|fish|eggs?|omelette|omelet|prawns?|shrimp|crab|beef|pork|bacon|sausage|tuna)\b/i;
const PLACEHOLDER = /^(?:x{2,}|\?+|-+|tbd|tba|to be announced|n\/a)$/i;
const GLOW_CSS = `
  @keyframes marshalPulseGlow {
    0%, 100% { box-shadow: 0 0 0 1px rgba(227,167,46,0.6), 0 0 12px 2px rgba(227,167,46,0.25); }
    50% { box-shadow: 0 0 0 1px rgba(227,167,46,0.9), 0 0 20px 6px rgba(227,167,46,0.45); }
  }
  .marshal-current-slot { animation: marshalPulseGlow 2.4s ease-in-out infinite; }
`;

const mealRank = (m) => { const i = MEAL_ORDER.indexOf(m); return i === -1 ? 99 : i; };

const DAY_WORDS = /\b(?:mon|tue(?:s)?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?s?\b/gi;
const FILLER = /\b(?:menu|mess|hostel|morning|afternoon|evening|night)\b/gi;

/** "Breakfast - Friday" and "Friday Breakfast" are both the Breakfast row. */
function mealName(title) {
  const cleaned = String(title || '').replace(DAY_WORDS, ' ').replace(/[()[\]\-–—:|,/]+/g, ' ').replace(/\s+/g, ' ').trim();
  const core = cleaned.replace(FILLER, ' ').replace(/\s+/g, ' ').trim().toLowerCase().replace(/s$/, '');
  const known = MEAL_ORDER.find((m) => m.toLowerCase().replace(/s$/, '') === core);
  return known || cleaned || String(title || '').trim();
}

const TIME_LINE = /^\s*(?:serving\s*)?(?:time|timings?|hours)\s*:\s*(.+)$/i;
const RANGE = /(\d{1,2})(?:[:.](\d{2}))?\s*([ap]\.?m\.?)?\s*(?:-|–|—|to)\s*(\d{1,2})(?:[:.](\d{2}))?\s*([ap]\.?m\.?)?/i;

const toMin = (h, m, suffix) => {
  let hour = Number(h);
  if (suffix === 'pm' && hour < 12) hour += 12;
  if (suffix === 'am' && hour === 12) hour = 0;
  return hour * 60 + Number(m || 0);
};

function parseRange(text) {
  const r = String(text || '').match(RANGE);
  if (!r) return null;
  const [, h1, m1, raw1, h2, m2, raw2] = r;
  const clean = (x) => (x || '').toLowerCase().replace(/\./g, '');
  const s1 = clean(raw1);
  const s2 = clean(raw2);
  const end = toMin(h2, m2, s2);
  let start = toMin(h1, m1, s1 || (Number(h1) <= 12 ? s2 : ''));
  if (!s1 && s2 && start >= end) start = toMin(h1, m1, s2 === 'pm' ? 'am' : 'pm');
  return end > start && end <= 1440 ? [start, end] : null;
}

/** Serving times the menu itself states, or null. */
function statedWindow(entries) {
  for (const e of entries) {
    const line = (e.metadata || []).map((x) => String(x).match(TIME_LINE)).find(Boolean);
    const found = (e.startTime && e.endTime && parseRange(`${e.startTime} - ${e.endTime}`)) || (line && parseRange(line[1]));
    if (found) return found;
  }
  return null;
}

function prettyItem(item) {
  const s = item.replace(/\s*\/\s*/g, ' / ').replace(/\s+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function itemsOf(entry) {
  const meta = parseMetadata(entry.metadata);
  return splitMenuItems(meta.menu || entry.description || '');
}

const asItems = (field, value) => {
  const text = formatChangeValue(field, value);
  return text === '—' ? [] : splitMenuItems(text);
};

/** What the menu change did, item by item: which dishes were added and which were dropped. */
function menuDiff(badge) {
  if (!badge || badge.kind !== 'changed') return null;
  const menuChange = badge.items.find((x) => x.field === 'metadata' || x.field === 'description');
  if (!menuChange) return null;
  const before = asItems(menuChange.field, menuChange.from);
  const after = asItems(menuChange.field, menuChange.to);
  const has = (list, x) => list.some((y) => y.toLowerCase() === x.toLowerCase());
  return {
    added: new Set(after.filter((x) => !has(before, x)).map((x) => x.toLowerCase())),
    removed: before.filter((x) => !has(after, x)),
    others: badge.items.filter((x) => x !== menuChange),
  };
}

function MenuCell({ cell, badge }) {
  const diff = menuDiff(badge);
  return (
    <div className="space-y-1">
      {cell.items.length === 0 ? (
        <p className="text-xs italic text-mist/60">Not listed</p>
      ) : (
        <ul className="space-y-0.5">
          {cell.items.map((raw, i) => {
            if (PLACEHOLDER.test(raw)) {
              return <li key={`ph-${i}`} className="pl-3 text-xs italic text-mist/60">To be announced</li>;
            }
            const nonVeg = NON_VEG.test(raw);
            const isNew = diff?.added.has(raw.toLowerCase());
            return (
              <li key={`${raw}-${i}`} className={`flex items-start gap-1.5 text-xs leading-snug ${isNew ? 'text-success' : 'text-chalk/90'}`}>
                <span
                  title={nonVeg ? 'Non-veg' : undefined}
                  className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${nonVeg ? 'bg-critical' : 'bg-transparent'}`}
                />
                <span>
                  {prettyItem(raw)}
                  {isNew && <span className="ml-1 text-[10px] font-medium uppercase">new</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {diff?.removed.length > 0 && (
        <p className="text-[11px] text-mist line-through opacity-70">{diff.removed.map(prettyItem).join(', ')}</p>
      )}
      {diff?.others.length > 0 && <ChangeDetail badge={{ kind: 'changed', items: diff.others }} />}
      {badge?.kind === 'changed' && !diff && <ChangeDetail badge={badge} />}
    </div>
  );
}

export default function WeeklyMenuView({ entries, schedule, changes }) {
  const now = useNow();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const today = now.toLocaleDateString('en-US', { weekday: 'long' });
  const [mode, setMode] = useState('week');
  const [pickedDay, setPickedDay] = useState(''); // '' = follow today
  const changeSchedule = useMemo(() => makeChangeBaseline(schedule, entries), [schedule, entries]);
  const days = useMemo(() => WEEKDAY_ORDER.filter((d) => entries.some((e) => e.weekday === d)), [entries]);
  const meals = useMemo(
    () => [...new Set(entries.map((e) => mealName(e.title)))].sort((a, b) => mealRank(a) - mealRank(b) || a.localeCompare(b)),
    [entries]
  );
  // (day|meal) -> merged cell. Duplicates for one slot merge instead of hiding each other.
  const grid = useMemo(() => {
    const map = new Map();
    entries.forEach((e) => {
      const key = `${e.weekday}|${mealName(e.title)}`;
      const cell = map.get(key) || { entries: [], items: [], hasPlaceholder: false };
      cell.entries.push(e);
      itemsOf(e).forEach((item) => {
        if (PLACEHOLDER.test(item)) {
          if (!cell.hasPlaceholder) { cell.hasPlaceholder = true; cell.items.push(item); }
        } else if (!cell.items.some((x) => x.toLowerCase() === item.toLowerCase())) {
          cell.items.push(item);
        }
      });
      map.set(key, cell);
    });
    return map;
  }, [entries]);
  const feedRows = useMemo(
    () => buildChangeFeed({
      changes, removed: [], entities: entries, schedule: changeSchedule,
      labelOf: (e) => `${e.weekday} · ${mealName(e.title)}`,
    }),
    [changes, entries, changeSchedule]
  );
  const anyNonVeg = useMemo(() => entries.some((e) => itemsOf(e).some((i) => NON_VEG.test(i))), [entries]);

  if (days.length === 0) return <p className="text-sm text-mist">No menu entries.</p>;

  const day = days.includes(pickedDay) ? pickedDay : days.includes(today) ? today : days[0];
  const serving = (cell, meal) => {
    const times = statedWindow(cell.entries);
    const w = times || MEAL_WINDOWS[meal];
    return { times, live: Boolean(w) && nowMin >= w[0] && nowMin < w[1] };
  };
  const nowLabel = (s) => (s.times ? 'NOW' : 'Likely now');
  const timeText = (s) => (s.times ? `${formatClock(s.times[0])} – ${formatClock(s.times[1])}` : '');
  const hasGuessedTimes = [...grid.entries()].some(([key, cell]) => MEAL_WINDOWS[key.split('|')[1]] && !statedWindow(cell.entries));
  const cellBadge = (cell) => cell.entries.map((e) => badgeFor(e, changeSchedule, changes)).find(Boolean) || null;

  return (
    <div className="space-y-3">
      <style>{GLOW_CSS}</style>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {['week', 'day'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-sm px-2.5 py-1 text-xs ${mode === m ? 'bg-amber text-ink' : 'bg-panel-raised text-mist hover:text-chalk'}`}
            >
              {m === 'week' ? 'Week at a glance' : 'Single day'}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 text-[11px] text-mist">
          {anyNonVeg && <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-critical" /> Non-veg</span>}
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-info" /> Updated</span>
        </div>
      </div>
      <ChangeFeed rows={feedRows} label="Menu changes" />
      {mode === 'week' ? (
        <div className="overflow-x-auto rounded-md border border-border bg-panel">
          <div className="grid" style={{ gridTemplateColumns: `104px repeat(${days.length}, minmax(150px, 1fr))`, minWidth: 104 + days.length * 150 }}>
            <div className="border-b border-border p-2" />
            {days.map((d) => (
              <div key={d} className={`border-b border-l border-border p-2 text-center text-xs font-medium ${d === today ? 'bg-amber/10 text-amber' : 'text-mist'}`}>
                {d.slice(0, 3)}
                {d === today && <span className="ml-1 text-[10px]">TODAY</span>}
              </div>
            ))}
            {meals.map((meal) => {
              const Icon = MEAL_ICONS[meal] || Utensils;
              return (
                <Fragment key={meal}>
                  <div className="sticky left-0 z-10 flex items-start gap-1.5 border-b border-border bg-panel p-2 text-xs font-semibold">
                    <Icon size={13} className="mt-0.5 text-mist" />{meal}
                  </div>
                  {days.map((d) => {
                    const cell = grid.get(`${d}|${meal}`);
                    const isToday = d === today;
                    const s = cell ? serving(cell, meal) : null;
                    const live = isToday && Boolean(s?.live);
                    const badge = cell ? cellBadge(cell) : null;
                    return (
                      <div key={`${d}-${meal}`} className={`border-b border-l border-border p-2 ${isToday ? 'bg-amber/5' : ''} ${live ? 'marshal-current-slot' : ''}`}>
                        {cell ? (
                          <>
                            {live && <p className="mb-1 text-[10px] font-medium text-amber">{nowLabel(s)}</p>}
                            {s.times && <p className="mb-1 text-[10px] text-mist">{timeText(s)}</p>}
                            {badge && <div className="mb-1"><ChangeChip badge={badge} /></div>}
                            <MenuCell cell={cell} badge={badge} />
                          </>
                        ) : (
                          <span className="text-xs text-mist/40">—</span>
                        )}
                      </div>
                    );
                  })}
                </Fragment>
              );
            })}
          </div>
        </div>
      ) : (
        <div>
          <div className="mb-3 flex gap-1 overflow-x-auto">
            {days.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setPickedDay(d)}
                className={`shrink-0 rounded-sm px-3 py-1.5 text-xs ${day === d ? 'bg-amber text-ink' : 'bg-panel-raised text-mist hover:text-chalk'}`}
              >
                {d.slice(0, 3)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {meals.map((meal) => {
              const cell = grid.get(`${day}|${meal}`);
              if (!cell) return null;
              const Icon = MEAL_ICONS[meal] || Utensils;
              const s = serving(cell, meal);
              const live = day === today && s.live;
              const badge = cellBadge(cell);
              return (
                <div key={meal} className={`rounded-md border p-3 ${live ? 'marshal-current-slot border-amber bg-amber/10' : 'border-border bg-panel-raised'}`}>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-sm font-semibold"><Icon size={14} className="text-mist" />{meal}</h3>
                    <div className="flex items-center gap-2">
                      <ChangeChip badge={badge} />
                      {live && <span className="text-[10px] font-medium text-amber">{nowLabel(s)}</span>}
                    </div>
                  </div>
                  {s.times && <p className="mb-2 text-[11px] text-mist">{timeText(s)}</p>}
                  <MenuCell cell={cell} badge={badge} />
                </div>
              );
            })}
          </div>
        </div>
      )}
      {hasGuessedTimes && (
        <p className="text-[11px] text-mist">"Likely now" uses typical hostel timings, because this menu doesn't state serving times for every meal.</p>
      )}
    </div>
  );
}
