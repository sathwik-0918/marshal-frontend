import { localDateKey, dateFromKey } from './scheduleChanges';

// "Subject - Branch Name (CODE)". The code is the LAST bracket; the branch is whatever follows
// the LAST " - ". Subjects may themselves contain " - " and brackets, e.g. "Structural Engineering - I (RCC)".
const CODE_AT_END = /\(([^()]{1,30})\)\s*$/;
// "Engineering Physics - II", "Maths - Unit 3" are subject parts, not branches.
// (Roman numerals are limited to I-X on purpose: a looser pattern would swallow "CIVIL".)
const NOT_A_BRANCH = /^(?:(?:I{1,3}|IV|VI{0,3}|IX|X)|\d+|(?:unit|part|paper|set|module)\b.*)$/i;

export function parseExamTitle(title) {
  const raw = String(title || '').trim();
  const codeMatch = raw.match(CODE_AT_END);
  const code = codeMatch ? codeMatch[1].trim() : '';
  const body = codeMatch ? raw.slice(0, codeMatch.index).trim() : raw;
  const cut = body.lastIndexOf(' - ');
  if (cut > 0) {
    const subject = body.slice(0, cut).trim();
    const branchName = body.slice(cut + 3).trim();
    if (subject && branchName.length >= 2 && !NOT_A_BRANCH.test(branchName)) {
      return { subject, branchName, branchCode: code, branchKey: code || branchName, courseCode: '' };
    }
  }
  return { subject: body || raw, branchName: '', branchCode: '', branchKey: '', courseCode: code };
}

/** Normalises activities into exam items and decides whether this is a many-branch sheet
 *  (branch chips + grouping) or a plain single-class list. Branch mode needs >= 2 distinct
 *  branches AND >= 60% of titles parsed with one, so an ordinary list is never mangled. */
export function buildExamModel(activities) {
  const valid = (activities || []).filter((a) => !Number.isNaN(new Date(a.scheduledStart).getTime()));
  const parsed = valid.map((a) => ({ a, p: parseExamTitle(a.title) }));
  const withBranch = parsed.filter((x) => x.p.branchKey);
  const distinct = new Set(withBranch.map((x) => x.p.branchKey));
  const branchMode = parsed.length > 0 && distinct.size >= 2 && withBranch.length / parsed.length >= 0.6;

  const items = parsed.map(({ a, p }) => {
    const start = new Date(a.scheduledStart);
    const minutes = a.durationMinutes > 0 ? a.durationMinutes : 120;
    return {
      id: String(a._id),
      activity: a,
      subject: branchMode ? p.subject : String(a.title || 'Untitled').trim(),
      branchKey: branchMode ? p.branchKey : '',
      branchName: branchMode ? p.branchName : '',
      branchCode: branchMode ? p.branchCode : '',
      common: branchMode && !p.branchKey, // an exam with no branch (e.g. a common paper) shows for everyone
      start,
      end: new Date(start.getTime() + minutes * 60000),
      dateKey: localDateKey(start),
      startMin: start.getHours() * 60 + start.getMinutes(),
    };
  });

  const seen = new Map();
  if (branchMode) {
    items.forEach((it) => {
      if (it.branchKey && !seen.has(it.branchKey)) {
        seen.set(it.branchKey, { key: it.branchKey, label: it.branchCode || it.branchName, name: it.branchName });
      }
    });
  }
  const branches = [...seen.values()].sort((x, y) => x.key.localeCompare(y.key, undefined, { numeric: true }));
  return { items, branchMode, branches };
}

export function filterByBranch(items, branchKey) {
  return branchKey ? items.filter((it) => it.common || it.branchKey === branchKey) : items;
}

function groupSubjects(list, branchMode) {
  const map = new Map();
  list.forEach((it) => {
    // Only merge same-named subjects in branch mode; otherwise two rows stay two rows.
    const key = branchMode ? it.subject.toLowerCase().replace(/\s+/g, ' ') : it.id;
    if (!map.has(key)) map.set(key, { key, subject: it.subject, items: [] });
    map.get(key).items.push(it);
  });
  return [...map.values()].sort((a, b) => b.items.length - a.items.length || a.subject.localeCompare(b.subject));
}

/** days -> sessions (by start time) -> subjects (same subject across branches merged). */
export function groupByDay(items, branchMode) {
  const days = new Map();
  items.forEach((it) => {
    if (!days.has(it.dateKey)) days.set(it.dateKey, new Map());
    const sessions = days.get(it.dateKey);
    if (!sessions.has(it.startMin)) sessions.set(it.startMin, []);
    sessions.get(it.startMin).push(it);
  });
  return [...days.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([dateKey, sessions]) => ({
      dateKey,
      sessions: [...sessions.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([startMin, list]) => ({
          startMin,
          start: list[0].start,
          end: list.reduce((latest, it) => (it.end > latest ? it.end : latest), list[0].end),
          count: list.length,
          subjects: groupSubjects(list, branchMode),
        })),
    }));
}

/** dateKey -> number of exam-free days since the previous exam day (first day has none). */
export function computeFreeDays(items) {
  const keys = [...new Set(items.map((it) => it.dateKey))].sort();
  const gaps = new Map();
  for (let i = 1; i < keys.length; i += 1) {
    const diff = Math.round((dateFromKey(keys[i]) - dateFromKey(keys[i - 1])) / 86400000) - 1;
    gaps.set(keys[i], Math.max(0, diff));
  }
  return gaps;
}

export function sessionTag(startMin) {
  return startMin < 720 ? 'FN' : 'AN';
}
