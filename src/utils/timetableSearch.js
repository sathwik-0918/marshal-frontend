import { parseMetadata } from './referenceEntry';

const HONORIFICS = { mr: 'm', sir: 'm', mrs: 'f', ms: 'f', miss: 'f', smt: 'f', madam: 'f', mam: 'f', dr: '', prof: '' };
const FILLER = new Set(['where', 'is', 'are', 'now', 'who', 'what', 'the', 'teacher', 'lecturer', 'faculty', 'subject', 'room',
  'free', 'busy', 'in', 'on', 'at', 'of', 'doing', 'teaching', 'currently', 'class', 'today']);
const SMALL = new Set(['and', 'of', 'to', 'the', 'for', 'in', 'lab']);

const toMin = (t) => { const [h, m] = String(t || '').split(':').map(Number); return h * 60 + m; };
const clock = (t) => String(t || '').padStart(5, '0');
export const people = (text) => String(text || '')
  .replace(/\((?:[^)]*\b(?:asst|assistant|co-?faculty|in-?charge|coordinator)\b[^)]*)\)/gi, '')
  .split(/[,;/&+]|\band\b/i).map((s) => s.trim()).filter(Boolean);
const wordsOf = (text) => String(text).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
export const weekdayOf = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long' });
const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };

export function classesOn(iso, entries, saved = []) {
  const day = weekdayOf(iso);
  const rows = entries.filter((e) => e.entryType === 'recurring_weekly' && e.weekday === day && e.startTime).map((e) => {
    const meta = parseMetadata(e.metadata);
    return { id: String(e._id), title: e.title, start: clock(e.startTime), end: clock(e.endTime),
      venue: e.venue || '', faculty: meta.faculty || '', section: meta.section || '' };
  });
  saved.filter((s) => s.date === iso).forEach((s, n) => (s.changes || []).forEach((c, i) => {
    const row = rows.find((r) => r.id === c.id);
    const next = c.to && { title: c.to.title, start: clock(c.to.start), end: clock(c.to.end), venue: c.to.venue || '', faculty: c.to.faculty || '' };
    if (!c.id) rows.push({ ...next, id: `extra-${n}-${i}`, section: c.section || '', note: 'Extra class' });
    else if (row && !next) Object.assign(row, { note: 'Cancelled', off: true });
    else if (row) Object.assign(row, next, { note: c.from.start !== c.to.start ? `Moved from ${c.from.start}` : 'Changed for this day' });
  }));
  return rows.sort((a, b) => a.start.localeCompare(b.start));
}

// "Mrs.Aparna" and "Mrs. M. Aparna" are one teacher (same rule as the change engine).
function teacherNames(names) {
  const groups = new Map();
  new Set(names).forEach((name) => {
    const words = name.toLowerCase().split(/[\s.]+/).filter(Boolean);
    const gender = words.map((w) => HONORIFICS[w]).find(Boolean) || '';
    const rest = words.filter((w) => !(w in HONORIFICS));
    const core = rest.filter((w) => w.length > 1).join(' ') || name.toLowerCase();
    groups.set(core, [...(groups.get(core) || []), { name, gender, initials: rest.filter((w) => w.length === 1).join('') }]);
  });
  const alias = new Map();
  groups.forEach((items) => {
    const one = (key) => new Set(items.map((i) => i[key]).filter(Boolean)).size <= 1;
    const best = items.reduce((a, i) => (i.name.length > a.length ? i.name : a), '');
    items.forEach((i) => alias.set(i.name, one('initials') && one('gender') ? best : i.name));
  });
  return alias;
}

export function buildIndex(entries, saved = []) {
  const weekly = entries.filter((e) => e.entryType === 'recurring_weekly' && e.startTime)
    .map((e) => ({ ...parseMetadata(e.metadata), title: e.title, venue: e.venue }));
  const extra = saved.flatMap((s) => (s.changes || []).filter((c) => c.to).map((c) => ({ ...c.to, section: c.section })));
  const all = [...weekly, ...extra];
  const alias = teacherNames(all.flatMap((r) => people(r.faculty)));
  const teachers = (r) => people(r.faculty).map((p) => alias.get(p) || p);
  const of = (type, names, has) => [...new Set(names.filter(Boolean))].sort().map((name) => ({ type, name, has: (r) => has(r, name) }));
  return [
    ...of('Teacher', all.flatMap(teachers), (r, n) => teachers(r).includes(n)),
    ...of('Subject', all.map((r) => r.title), (r, n) => r.title === n),
    ...of('Room', all.map((r) => r.venue), (r, n) => r.venue === n),
    ...of('Section', all.flatMap((r) => people(r.section)), (r, n) => people(r.section).includes(n)),
  ];
}

function near(a, b) { // one wrong, missing, extra or swapped letter
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

function score(tokens, name) {
  const words = wordsOf(name).filter((w) => !(w in HONORIFICS));
  const joined = tokens.join('');
  if (joined.length > 1 && words.join('').startsWith(joined)) return 10 * tokens.length;
  const initials = words.filter((w) => !SMALL.has(w)).map((w) => w[0]).join('');
  let total = 0;
  for (const t of tokens) {
    if (words.includes(t)) total += 3;
    else if (words.some((w) => w.startsWith(t)) || (t.length > 1 && initials.startsWith(t))) total += 2;
    else if (words.some((w) => near(t, w) || near(t, w.slice(0, t.length)))) total += 1;
    else return 0;
  }
  return total;
}

export function search(index, query) {
  let text = query.trim().toLowerCase().replace(/\b([1-4])(?:st|nd|rd|th)?\s*year\s*(?:section\s*|sec\s*)?([a-h])\b/, 'section $1-$2');
  const found = /(?:^|\s)(?:section|sec)(?:\s+|-)([a-z0-9-]{1,3})(?=\s|$)/.exec(text) || /^([a-z])$/.exec(text);
  const section = found?.[1];
  const isSection = (name) => { const n = name.toLowerCase(); return n === section || n.endsWith(`-${section}`); };
  if (found) text = text.replace(found[0], ' ');
  const tokens = wordsOf(text).filter((t) => !FILLER.has(t) && !(t in HONORIFICS));
  if (!tokens.length) return index.filter((e) => e.type === 'Section' && isSection(e.name));
  let hits = index.map((e) => ({ e, s: score(tokens, e.type === 'Section' ? `section ${e.name}` : e.name) })).filter((h) => h.s);
  if (hits.some((h) => h.s >= tokens.length * 2)) hits = hits.filter((h) => h.s >= tokens.length * 2);
  const top = hits.sort((a, b) => b.s - a.s).map((h) => h.e);
  if (!section) return top.slice(0, 8);
  return top.filter((e) => e.type !== 'Section').slice(0, 8).map((e) => ({
    ...e, only: section.toUpperCase(),
    has: (r) => e.has(r) && people(r.section).some(isSection),
  }));
}

// Joins shared classes (sections A and B together) and back-to-back periods.
function merge(rows) {
  const blocks = [];
  rows.forEach((r) => {
    const same = (b) => b.title === r.title && b.venue === r.venue && b.faculty === r.faculty;
    const joint = blocks.find((b) => same(b) && b.start === r.start);
    if (joint) { joint.section = [...new Set([...joint.section.split(', '), r.section])].filter(Boolean).join(', '); return; }
    const before = blocks.find((b) => same(b) && b.section === r.section && b.end === r.start);
    if (before) before.end = r.end; else blocks.push({ ...r });
  });
  return blocks;
}

function explain(was, is, entity) {
  const what = `${was.title}${was.section ? ` (Section ${was.section})` : ''}`;
  if (!is || is.off) return `${what} is cancelled for this day.`;
  if (is.start !== was.start) return `${what} moved from ${was.start} to ${is.start} for this day.`;
  if (entity.has(is)) return `${what} has changed for this day.`;
  if (entity.type === 'Teacher') return `${what} is taken by ${is.faculty || 'another teacher'} for this day.`;
  if (entity.type === 'Room') return `${what} is held in ${is.venue || 'another place'} for this day.`;
  return `${what} is replaced by ${is.title} for this day.`;
}

const covers = (minute) => (r) => toMin(r.start) <= minute && minute < toMin(r.end);

export function statusOf(entity, iso, minute, entries, saved) {
  const today = classesOn(iso, entries, saved);
  const at = covers(minute);
  const live = today.filter((r) => !r.off && entity.has(r));
  const day = merge(live);
  const current = day.filter(at);
  const notes = classesOn(iso, entries)
    .filter((w) => at(w) && entity.has(w) && !live.some((r) => r.id === w.id && at(r)))
    .map((w) => explain(w, today.find((r) => r.id === w.id), entity));

  let next = day.find((r) => toMin(r.start) > minute);
  let nextDay = '';
  for (let i = 1; !next && i <= 7; i += 1) {
    const date = addDays(iso, i);
    next = merge(classesOn(date, entries, saved).filter((r) => !r.off && entity.has(r)))[0];
    if (next) nextDay = i === 1 ? 'the next day,' : weekdayOf(date);
  }

  const idle = { Teacher: 'Free, no class', Room: 'Empty', Section: 'No class', Subject: 'Not being taught' }[entity.type];
  let headline = idle;
  if (current.length) headline = { Teacher: 'In class', Room: 'In use', Section: 'In class', Subject: 'Being taught' }[entity.type];
  else if (!today.length) headline = `No classes on ${weekdayOf(iso)}`;
  else if (!notes.length) {
    if (minute < Math.min(...today.map((r) => toMin(r.start)))) headline = "Classes haven't started yet";
    else if (minute >= Math.max(...today.map((r) => toMin(r.end)))) headline = 'Classes are over for the day';
    else if (!today.some((r) => !r.off && at(r))) headline = 'Break time';
  }
  const tone = current.length ? 'busy' : notes.length ? 'changed' : 'free';
  const clash = current.length > 1 && ['Teacher', 'Room'].includes(entity.type);
  return { headline, tone, current, notes, next, nextDay, day, clash };
}

export function freeAt(index, type, iso, minute, entries, saved) {
  const busy = classesOn(iso, entries, saved).filter((r) => !r.off && covers(minute)(r));
  return index.filter((e) => e.type === type && !busy.some(e.has)).map((e) => e.name);
}
