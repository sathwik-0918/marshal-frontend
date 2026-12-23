import { formatFieldLabel, formatFieldValue } from './formatChange';

// Rows created within 10 minutes of the schedule itself are "the original import",
// not later additions - otherwise every row of a fresh schedule would say NEW.
const NEW_ENTITY_GRACE_MS = 10 * 60 * 1000;
const RECENT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

/** Local-time YYYY-MM-DD. (The old code used toISOString, which is UTC and can show an
 *  early-morning exam under the previous day.) */
export function localDateKey(input) {
  const d = new Date(input);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dateFromKey(key) {
  return new Date(`${key}T00:00:00`);
}

export function formatClock(totalMinutes) {
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

export function timeAgo(input, now = Date.now()) {
  const t = new Date(input).getTime();
  if (Number.isNaN(t)) return '';
  const min = Math.floor(Math.max(0, now - t) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const FIELD_LABELS = {
  scheduledStart: 'Time', durationMinutes: 'Duration', venue: 'Venue', status: 'Status',
  title: 'Name', description: 'Details', metadata: 'Menu', weekday: 'Day',
  startTime: 'Start', endTime: 'End', startDate: 'From', endDate: 'To',
};

export function changeLabel(field) {
  return FIELD_LABELS[field] || formatFieldLabel(field);
}

export function formatChangeValue(field, value) {
  if (Array.isArray(value)) {
    const menuLine = value.find((line) => /^\s*menu\s*:/i.test(String(line)));
    const text = menuLine ? String(menuLine).replace(/^\s*menu\s*:\s*/i, '') : value.join('; ');
    return text || 'â€”';
  }
  if (value === undefined || value === null || value === '') return 'â€”';
  if (field === 'durationMinutes') return `${value} min`;
  if (field === 'startDate' || field === 'endDate') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  if (field === 'status') return String(value).replace(/_/g, ' ');
  const out = formatFieldValue(field, value);
  return typeof out === 'string' ? out : String(out);
}

/** Splits "a, b (3 pcs, boneless), c" on commas that are NOT inside brackets. */
export function splitMenuItems(text) {
  const items = [];
  let depth = 0;
  let current = '';
  for (const ch of String(text || '')) {
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if ((ch === ',' || ch === ';' || ch === '\n') && depth === 0) {
      if (current.trim()) items.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) items.push(current.trim());
  return items;
}

/** "Original" rows are those made with the first row, not with the schedule record. */
export function makeChangeBaseline(schedule, entities) {
  const times = (entities || []).map((e) => new Date(e.createdAt).getTime()).filter((t) => !Number.isNaN(t));
  if (!schedule || !times.length) return schedule;
  return { ...schedule, changeBaseline: Math.min(...times) };
}

export function isAddedLater(entity, schedule, now = Date.now()) {
  const created = new Date(entity?.createdAt).getTime();
  const base = new Date(schedule?.changeBaseline ?? schedule?.createdAt).getTime();
  if (Number.isNaN(created) || Number.isNaN(base)) return false;
  return created - base > NEW_ENTITY_GRACE_MS && now - created < RECENT_WINDOW_MS;
}

/** The marker one row/card should show: 'changed' (with details), 'new', or null. */
export function badgeFor(entity, schedule, changes) {
  const change = changes?.[String(entity?._id)];
  if (change?.items?.length) return { kind: 'changed', items: change.items, at: change.at };
  if (isAddedLater(entity, schedule)) return { kind: 'new', items: [], at: entity.createdAt };
  return null;
}

/** Newest-first list for the "Recent changes" panel. */
export function buildChangeFeed({ changes, removed, entities, schedule, labelOf }) {
  const label = labelOf || ((e) => e.title);
  const list = entities || [];
  const byId = new Map(list.map((e) => [String(e._id), e]));
  const rows = [];
  Object.entries(changes || {}).forEach(([id, c]) => {
    const entity = byId.get(id);
    if (entity && c?.items?.length) rows.push({ id, kind: 'changed', title: label(entity), at: c.at, items: c.items });
  });
  const added = list.filter((e) => isAddedLater(e, schedule) && !changes?.[String(e._id)]);
  if (added.length > 3) {
    const at = added.map((e) => e.createdAt).sort((a, b) => new Date(b) - new Date(a))[0];
    rows.push({ id: 'added-group', kind: 'added', title: `${added.length} new items`, at, items: [] });
  } else {
    added.forEach((e) => rows.push({ id: String(e._id), kind: 'added', title: label(e), at: e.createdAt, items: [] }));
  }
  (removed || []).forEach((r) => {
    rows.push({ id: `removed-${r.id}`, kind: 'removed', title: r.title, at: r.at, items: [], was: r.scheduledStart });
  });
  return rows.sort((a, b) => new Date(b.at) - new Date(a.at));
}
