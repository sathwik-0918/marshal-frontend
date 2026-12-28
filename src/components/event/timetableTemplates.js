// Ready-made requirement texts. Anything in [ ] is a blank with a sensible default.
// `labs` points at the theory subjects that also have a lab.
const YEARS = {
  1: { name: '1st', theory: ['Mathematics', 'Physics', 'Programming in C', 'English', 'Electrical Basics'], labs: [2, 1] },
  2: { name: '2nd', theory: ['Data Structures', 'DBMS', 'Operating Systems', 'Discrete Maths', 'Computer Organization'], labs: [0, 1] },
  3: { name: '3rd', theory: ['Computer Networks', 'Machine Learning', 'Software Engineering', 'Automata Theory', 'Web Technologies'], labs: [1, 4] },
  4: { name: '4th', theory: ['Cloud Computing', 'Big Data', 'Cyber Security', 'Professional Elective'], labs: [0, 1], project: true },
}

export function buildTemplate(year, count) {
  const { name, theory, labs, project } = YEARS[year]
  const letters = 'ABCDEF'.slice(0, count).split('')
  // Six sections get two teachers per subject, so nobody is overloaded.
  const groups = count > 3 ? [letters.slice(0, 3), letters.slice(3)] : [letters]
  const teacher = (subject, g) => `[${subject} teacher${groups.length > 1 ? ` ${g + 1}` : ''}]`
  const rows = (subject, label, room) => groups.map((group, g) =>
    `- ${label}: sections ${group.join(',')} taught by ${teacher(subject, g)}${room}`)

  return [
    `Timetable for ${name} year, sections ${letters.join(', ')}.`,
    'Working days: Monday to Saturday.',
    '7 periods of 50 minutes a day, starting at 09:50, 10:40, 11:30, 12:20, 13:50, 14:40 and 15:30. Lunch is 1:10 to 1:50.',
    `Classrooms: ${letters.map((l, i) => `Section ${l} uses [Room ${year}0${i + 1}]`).join(', ')}.`,
    '',
    'Theory subjects, each 5 classes a week of 50 minutes:',
    ...theory.flatMap((s) => rows(s, `[${s}]`, '')),
    '',
    'Labs, each once a week for 150 minutes (3 periods together):',
    ...labs.flatMap((i) => rows(theory[i], `[${theory[i]}] Lab`, ` in [${theory[i]} Lab room]`)),
    '',
    'Every section also has:',
    '- Sports: once a week for 100 minutes (2 periods together)',
    '- Library: 2 classes a week of 50 minutes',
    ...(project ? ['- Project Work: 2 times a week, 150 minutes each'] : []),
    'At most 100 minutes of the same theory subject in one day.',
  ].join('\n')
}

const BLANK = /\[([^\]\n]+)\]/g
export const blanks = (text) => [...new Set([...text.matchAll(BLANK)].map((m) => m[1]))]
export const fill = (text, names) => text.replace(BLANK, (whole, key) => names[key]?.replace(/[[\]]/g, '').trim() || whole)
export const plain = (text) => text.replace(BLANK, '$1')
