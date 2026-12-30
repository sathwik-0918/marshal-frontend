// Automatic checks on a class timetable before it is saved. They point at places to look;
// they cannot know what the original document says.
import { facultyOf, personKey, splitNames } from './teacherNames'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const minutes = (time) => {
  const [h, m] = String(time || '').split(':').map(Number)
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null
}
const clock = (value) => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
const simple = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '')
const sectionOf = (entry) => (entry.metadata || []).map((m) => /^\s*section\s*:\s*(.*)/i.exec(m)?.[1]).find(Boolean)?.trim() || ''
const who = (section) => (section ? `Section ${section}` : 'The class')

// null when this is not a class timetable (no teachers named).
export function timetableChecks(entries) {
  const classes = []
  entries.forEach((e, index) => {
    const start = minutes(e.start_time)
    const end = minutes(e.end_time)
    if (e.entry_type !== 'recurring_weekly' || !DAYS.includes(e.weekday) || start === null || end === null || end <= start) return
    classes.push({ index, day: e.weekday, start, end, title: e.title || '', venue: e.venue || '', section: sectionOf(e), names: splitNames(facultyOf(e)) })
  })
  if (!classes.some((c) => c.names.length)) return null

  const found = new Map()
  const add = (key, issue) => { if (!found.has(key)) found.set(key, issue) }
  const teachers = new Map()
  const days = DAYS.filter((d) => classes.some((c) => c.day === d))
  for (const day of days) {
    const today = classes.filter((c) => c.day === day).sort((a, b) => a.start - b.start)
    today.forEach((a, i) => {
      for (const b of today.slice(i + 1)) {
        if (b.start >= a.end) break
        const at = `${day} ${clock(b.start)}`
        if (a.section === b.section) {
          add(`own|${a.section}|${at}|${b.index}`, { index: b.index, text: `${who(a.section)}: "${a.title}" and "${b.title}" are both on ${at}.` })
          continue
        }
        const shared = a.names.filter((n) => b.names.some((m) => personKey(m) === personKey(n)))
        for (const name of shared) {
          const key = `${personKey(name)}|${at}`
          const group = teachers.get(key) || { name, at, index: b.index, places: new Set() }
          group.places.add(`${a.section} ${a.title}`).add(`${b.section} ${b.title}`)
          teachers.set(key, group)
        }
        if (!shared.length && a.venue && simple(a.venue) === simple(b.venue)) {
          add(`room|${simple(a.venue)}|${at}`, { index: b.index, text: `${a.venue} is used by both ${a.section} and ${b.section} on ${at}.` })
        }
      }
    })
  }
  for (const [key, { name, at, index, places }] of teachers) {
    add(`teacher|${key}`, { index, text: `${name} is in ${places.size} places on ${at}: ${[...places].join(', ')}. Fine only if it is one combined class.` })
  }

  // Periods that exist somewhere in the timetable but are empty for a section.
  const marks = [...new Set(classes.flatMap((c) => [c.start, c.end]))].sort((a, b) => a - b)
  const covers = (c, slot) => c.start <= slot.start && c.end >= slot.end
  const slots = marks.slice(1).map((end, i) => ({ start: marks[i], end })).filter((slot) => classes.some((c) => covers(c, slot)))
  for (const section of [...new Set(classes.map((c) => c.section))].sort()) {
    for (const day of days) {
      const mine = classes.filter((c) => c.section === section && c.day === day)
      let gap = null
      const flush = () => {
        if (gap) add(`gap|${section}|${day}|${gap.start}`, { text: `${who(section)}: nothing on ${day} ${clock(gap.start)} to ${clock(gap.end)}.` })
        gap = null
      }
      for (const slot of slots) {
        if (mine.some((c) => covers(c, slot))) flush()
        else if (gap && gap.end === slot.start) gap.end = slot.end
        else {
          flush()
          gap = { ...slot }
        }
      }
      flush()
    }
  }
  return [...found.values()]
}
