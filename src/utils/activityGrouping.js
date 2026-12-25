import { localDateKey } from './scheduleChanges';

const GENERIC_TYPES = new Set(['', 'session', 'event', 'activity', 'match', 'game', 'meeting', 'other', 'general']);
// Neutral hues only: amber is reserved for "live", red/orange/green for status.
const PALETTE = ['#e8547c', '#8b7fe8', '#4fc1b0', '#5b8def', '#c78bd8', '#6fb1c9', '#b5a36b', '#9aa3b5'];

export function naturalCompare(a, b) {
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

function titleCase(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** "Volleyball Match A" -> Volleyball, "Day 1 Opening Match" -> Opening, "Kho-Kho Match B" -> Kho-Kho. */
function fromTitle(title) {
  let s = String(title || '').trim();
  s = s.replace(/^day\s*\d+\s*[-:–]?\s*/i, '');
  s = s.split(/\s*[:–—]\s+|\s+-\s+|\s+vs\.?\s+/i)[0];
  s = s.replace(
    /\b(?:match|game|finals?|semi[- ]?finals?|quarter[- ]?finals?|round|heats?|qualifiers?|trials?|group|pool|league|knockout|eliminator|playoffs?|ceremony|inauguration)\b.*$/i,
    ''
  );
  return titleCase(s.trim());
}

/** Picks the grouping automatically: real activity types when the schedule has >= 2 of them,
 *  otherwise the sport/event name read from the title. One-off categories fold into "Other". */
export function buildCategoryResolver(activities) {
  const types = new Set();
  activities.forEach((a) => {
    const t = String(a.activityType || '').trim().toLowerCase();
    if (!GENERIC_TYPES.has(t)) types.add(t);
  });
  const useType = types.size >= 2;

  const canon = new Map();
  const canonical = (s) => {
    const k = s.toLowerCase();
    if (!canon.has(k)) canon.set(k, s);
    return canon.get(k);
  };
  const raw = (a) => {
    if (useType) {
      const t = String(a.activityType || '').trim();
      return canonical(GENERIC_TYPES.has(t.toLowerCase()) ? 'General' : titleCase(t));
    }
    return canonical(fromTitle(a.title) || 'General');
  };

  const counts = new Map();
  activities.forEach((a) => {
    const c = raw(a);
    counts.set(c, (counts.get(c) || 0) + 1);
  });
  const keepSingles = counts.size <= 6;
  const resolve = (a) => {
    const c = raw(a);
    return keepSingles || counts.get(c) >= 2 ? c : 'Other';
  };
  const names = [...new Set(activities.map(resolve))].sort((x, y) => x.localeCompare(y));
  const colorOf = (name) => PALETTE[Math.max(0, names.indexOf(name)) % PALETTE.length];
  return { resolve, names, colorOf };
}

/** Sweep-line clash detection: per venue, sort by start and track the interval that ends latest.
 *  O(n log n) instead of comparing every pair. Returns the set of activity ids involved in a clash. */
export function findVenueClashes(activities) {
  const byVenue = new Map();
  activities.forEach((a) => {
    if (a.status === 'cancelled') return;
    const venue = String(a.venue || '').trim().toLowerCase().replace(/[\s_-]+/g, ' ');
    if (!venue) return;
    if (!byVenue.has(venue)) byVenue.set(venue, []);
    byVenue.get(venue).push(a);
  });
  const clashing = new Set();
  byVenue.forEach((list) => {
    const spans = list
      .map((a) => {
        const s = new Date(a.scheduledStart).getTime();
        return { id: String(a._id), s, e: s + (a.durationMinutes || 0) * 60000 };
      })
      .filter((x) => !Number.isNaN(x.s))
      .sort((x, y) => x.s - y.s);
    let active = null;
    spans.forEach((cur) => {
      if (active && cur.s < active.e) {
        clashing.add(cur.id);
        clashing.add(active.id);
      }
      if (!active || cur.e > active.e) active = cur;
    });
  });
  return clashing;
}

/** days -> time slots -> activities starting at that minute (parallel matches share one slot). */
export function groupByDaySlot(activities) {
  const days = new Map();
  activities.forEach((a) => {
    const start = new Date(a.scheduledStart);
    if (Number.isNaN(start.getTime())) return;
    const dayKey = localDateKey(start);
    const minute = start.getHours() * 60 + start.getMinutes();
    if (!days.has(dayKey)) days.set(dayKey, new Map());
    const slots = days.get(dayKey);
    if (!slots.has(minute)) slots.set(minute, []);
    slots.get(minute).push(a);
  });
  const order = (a, b) => naturalCompare(a.venue || '', b.venue || '') || String(a.title).localeCompare(String(b.title));
  return [...days.entries()]
    .sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))
    .map(([dayKey, slots]) => ({
      dayKey,
      slots: [...slots.entries()]
        .sort((x, y) => x[0] - y[0])
        .map(([minute, list]) => ({ minute, list: list.sort(order) })),
    }));
}
