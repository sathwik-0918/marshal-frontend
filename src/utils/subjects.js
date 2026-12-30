export const splitTeachers = (text) => [...new Set(String(text || '')
  .split(/\s*[,;/&+]\s*|\s+and\s+/i).map((name) => name.trim()).filter(Boolean))];

// "DBMS Assignment/Tut" belongs to DBMS in the subject list.
const baseTitle = (title) => String(title).replace(/(?:[\s/&+-]*\(?\b(?:assignment|assgn|tutorial|tut)s?\b\)?)+$/i, '').trim() || title;

// One row per subject: who teaches it and how many periods it has in the week.
export function subjectRows(items, rows) {
  const subjects = new Map();
  for (const item of items) {
    const name = baseTitle(item.title);
    const key = name.toLowerCase();
    const subject = subjects.get(key) || { name, teachers: new Map(), periods: 0 };
    splitTeachers(item.meta.faculty).forEach((t) => subject.teachers.set(t.toLowerCase(), t));
    subject.periods += rows.filter((r) => r.type === 'slot' && r.start >= item._start && r.end <= item._end).length;
    subjects.set(key, subject);
  }
  return [...subjects.values()]
    .map((s) => ({ ...s, teachers: [...s.teachers.values()] }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
