// Teacher names in an imported timetable: one teacher, one full name.
const TITLES = /^\s*(?:(?:mr|mrs|ms|miss|dr|prof|smt)\b\.?\s*)+(?=\S)/i
const HONORIFIC = /(?<=\S)[\s.]+(?:sir|madam|mam|ma'am)\.?\s*$/i
const SPLIT = /\s*(?:[,;&/+|]|\band\b)\s*/i
const NOT_A_PERSON = /^(professor of practice|staff|faculty|tba|tbd|n\/?a|undefined|unknown|guest( faculty| lecturer)?|-+)$/i
const FACULTY = /^\s*faculty\s*:\s*/i

export const hasFaculty = (entry) => (entry.metadata || []).some((m) => FACULTY.test(m))
export const facultyOf = (entry) => (entry.metadata || []).find((m) => FACULTY.test(m))?.replace(FACULTY, '') || ''
export const withFaculty = (entry, value) => ({ ...entry, metadata: entry.metadata.map((m) => (FACULTY.test(m) ? `faculty: ${value}` : m)) })

export function splitNames(text) {
  const whole = String(text || '').trim()
  if (!whole || NOT_A_PERSON.test(whole)) return whole ? [whole] : []
  const names = whole.split(SPLIT).map((n) => n.trim()).filter(Boolean)
  return names.some((n) => n.length < 2) ? [whole] : names // "T&P" is one name, not two
}

const hasTitle = (name) => TITLES.test(name) || HONORIFIC.test(name)
const stripTitle = (name) => name.replace(TITLES, '').replace(HONORIFIC, '').trim()

function parts(name) {
  const tokens = stripTitle(name).toLowerCase().split(/[\s.]+/).filter(Boolean)
  return { words: tokens.filter((t) => t.length > 1), initials: tokens.filter((t) => t.length === 1) }
}

// "R. Kiran", "Kiran R" and "Mr. R.Kiran" are one person; "S.Kiran" is another.
// "Lal Bahadhur" and "Lalbahadur" are the same name written two ways.
export function personKey(name) {
  const { words, initials } = parts(name)
  return words.length ? `${words.join('').replace(/([dt])h/g, '$1')}|${initials.join('')}` : name.trim().toLowerCase()
}

export const samePeople = (text) => splitNames(text).map(personKey).sort().join('+')

export function teacherProblems(entries, kept = new Set()) {
  const people = new Map()
  const titled = { names: new Set(), first: -1 }
  entries.forEach((entry, i) => {
    for (const name of splitNames(facultyOf(entry))) {
      if (NOT_A_PERSON.test(name)) continue
      if (hasTitle(name)) {
        titled.names.add(name)
        if (titled.first < 0) titled.first = i
      }
      const key = personKey(name)
      const person = people.get(key) || { key, name: stripTitle(name), count: 0, first: i, ...parts(name) }
      person.count += 1
      people.set(key, person)
    }
  })
  const all = [...people.values()]
  const within = (a, b) => a.every((t) => b.includes(t))
  // A name that fits inside another ("Kiran" and "R.Kiran") could be either: ask for the full one.
  const short = all.filter((a) => a.words.length && !kept.has(a.key))
    .map((a) => ({ ...a, choices: all.filter((b) => b.key !== a.key && within(a.words, b.words) && within(a.initials, b.initials)).map((b) => b.name) }))
    .filter((a) => a.choices.length)
  return { titled, short, count: titled.names.size + short.length }
}

export function entryProblems(entry, problems) {
  const names = splitNames(facultyOf(entry)).filter((n) => !NOT_A_PERSON.test(n))
  const found = names.some(hasTitle) ? ['Remove Mr., Mrs. or Dr. from the teacher name'] : []
  for (const name of names) {
    const short = problems.short.find((p) => p.key === personKey(name))
    if (short) found.push(`Write the full name for "${short.name}" (there is also ${short.choices.join(', ')})`)
  }
  return found
}

const editNames = (entries, change) => entries.map((entry) => {
  const names = splitNames(facultyOf(entry))
  const next = names.map(change)
  return next.every((n, i) => n === names[i]) ? entry : withFaculty(entry, next.join(', '))
})

export const removeTitles = (entries) => editNames(entries, (n) => stripTitle(n))
export const renameTeacher = (entries, key, full) => editNames(entries, (n) => (personKey(n) === key ? full.trim() : n))

// Before saving: every teacher and subject gets its most used spelling, so equal classes join up.
export function cleanTimetable(entries) {
  const subject = (title) => String(title || '').toLowerCase().replace(/[^a-z0-9+#]/g, '')
  const tally = (map, key, spelling) => {
    const seen = map.get(key) || new Map()
    map.set(key, seen.set(spelling, (seen.get(spelling) || 0) + 1))
  }
  const best = (map, key) => [...map.get(key)].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0]
  const names = new Map()
  const titles = new Map()
  for (const entry of entries.filter(hasFaculty)) {
    splitNames(facultyOf(entry)).forEach((n) => tally(names, personKey(n), n))
    tally(titles, subject(entry.title), String(entry.title || '').trim())
  }
  return entries.map((entry) => {
    if (!hasFaculty(entry)) return entry
    const list = [...new Set(splitNames(facultyOf(entry)).map((n) => best(names, personKey(n))))]
    const next = { ...entry, title: best(titles, subject(entry.title)) }
    return list.length ? withFaculty(next, list.join(', ')) : { ...next, metadata: next.metadata.filter((m) => !FACULTY.test(m)) }
  })
}
