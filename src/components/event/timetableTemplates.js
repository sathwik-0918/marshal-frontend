// Ready-made requirement texts. Anything in [ ] is a blank with a sample value.
// Every subject has one line per section, so a teacher is changed just by editing that line.
const names = (list) => list.split(', ')
const YEARS = {
  1: {
    name: '1st', meeting: ['Faculty Mentoring', 1],
    theory: {
      Mathematics: names('Dr. Ananya Rao, Prof. Kiran Reddy, Prof. Meera Nair'),
      Physics: names('Prof. Sandeep Kumar, Dr. Lakshmi Iyer, Prof. Rahul Varma'),
      'Programming in C': names('Prof. Vikram Shah, Prof. Priya Menon, Dr. Arjun Das'),
      English: names('Prof. Neha Sharma, Prof. Rakesh Rao, Prof. Divya Reddy'),
      'Electrical Basics': names('Prof. Madhav Joshi, Dr. Swathi Rao, Prof. Naveen Kumar'),
    },
    labs: ['Programming in C', 'Physics'],
  },
  2: {
    name: '2nd', meeting: ['Faculty Mentoring', 1],
    theory: {
      'Data Structures': names('Dr. Ananya Rao, Prof. Kiran Reddy, Prof. Meera Nair'),
      DBMS: names('Prof. Sandeep Kumar, Dr. Lakshmi Iyer, Prof. Rahul Varma'),
      'Operating Systems': names('Prof. Vikram Shah, Prof. Priya Menon, Dr. Arjun Das'),
      'Discrete Mathematics': names('Prof. Neha Sharma, Prof. Rakesh Rao, Prof. Divya Reddy'),
      'Computer Organization': names('Prof. Madhav Joshi, Dr. Swathi Rao, Prof. Naveen Kumar'),
    },
    labs: ['Data Structures', 'DBMS', 'Operating Systems', 'Computer Organization'],
  },
  3: {
    name: '3rd', meeting: ['Project Review', 1],
    theory: {
      'Computer Networks': names('Dr. Ananya Rao, Prof. Kiran Reddy, Prof. Meera Nair'),
      'Machine Learning': names('Dr. Kavitha Menon, Prof. Harish Patel, Dr. Sanjay Gupta'),
      'Software Engineering': names('Prof. Pooja Nair, Dr. Manoj Reddy, Prof. Akhil Verma'),
      'Automata Theory': names('Prof. Nithya Rao, Prof. Gautham Das, Dr. Farah Khan'),
      'Web Technologies': names('Prof. Sandeep Kumar, Dr. Lakshmi Iyer, Prof. Rahul Varma'),
    },
    labs: ['Machine Learning', 'Web Technologies', 'Computer Networks', 'Mini Project'],
    extra: { 'Mini Project': 'Software Engineering' }, // taught by the same people
  },
  4: {
    name: '4th', meeting: ['Placement Preparation', 3],
    theory: {
      'Artificial Intelligence': names('Dr. Kavitha Menon, Prof. Harish Patel, Dr. Sanjay Gupta'),
      'Cloud Computing': names('Prof. Vikram Shah, Prof. Priya Menon, Dr. Arjun Das'),
      'Cyber Security': names('Prof. Nithya Rao, Prof. Gautham Das, Dr. Farah Khan'),
      'Big Data Analytics': names('Prof. Pooja Nair, Dr. Manoj Reddy, Prof. Akhil Verma'),
      'Distributed Systems': names('Prof. Madhav Joshi, Dr. Swathi Rao, Prof. Naveen Kumar'),
    },
    labs: ['Artificial Intelligence', 'Cloud Computing'],
    project: ['Final Year Capstone Project', 'Big Data Analytics'],
  },
}

export function buildTemplate(year, count) {
  const { name, theory, labs, extra = {}, project, meeting } = YEARS[year]
  const letters = 'ABCDEF'.slice(0, count).split('')
  // Sections D to F start with the teachers of A to C, and use their own set of labs.
  const line = (label, section, i, subject, tail = '') =>
    `- ${label}: sections ${section} taught by [Section ${section}: ${theory[subject][i % 3]}]${tail}`
  const room = (n, i) => `[Shared Computing Lab ${n + 1 + (i > 2 ? 4 : 0)}]`
  const lab = (subject, n, each = '') => letters.map((section, i) =>
    line(`[${subject}] Lab`, section, i, extra[subject] || subject, ` in ${room(n, i)}${each}`))

  return [
    `Timetable for ${name} year, sections ${letters.join(', ')}.`,
    'Working days: Monday to Saturday.',
    '7 periods of 50 minutes a day, starting at 09:50, 10:40, 11:30, 12:20, 13:50, 14:40 and 15:30. Lunch is 1:10 to 1:50.',
    `Classrooms: ${letters.map((l, i) => `Section ${l} uses [Room ${year}0${i + 1}]`).join(', ')}.`,
    '',
    'Theory subjects, each 5 classes a week of 50 minutes:',
    ...Object.keys(theory).flatMap((s) => letters.map((section, i) => line(`[${s}]`, section, i, s))),
    '',
    ...(project
      ? [
          'Labs:',
          ...labs.flatMap((s, n) => lab(s, n, ', each once a week for 150 minutes (3 periods together).')),
          ...letters.map((section, i) => line(`[${project[0]}] Special Lab`, section, i, project[1],
            ` in [Project Lab${i > 2 ? ' 2' : ''}], each once a week for 200 minutes (4 consecutive periods together).`)),
        ]
      : ['Labs, each once a week for 150 minutes (3 periods together):', ...labs.flatMap((s, n) => lab(s, n))]),
    '',
    'Every section also has:',
    '- Sports: once a week for 100 minutes (2 periods together)',
    '- Library: 2 classes a week of 50 minutes',
    meeting[1] === 1
      ? `- ${meeting[0]}: once a week for 50 minutes, conducted by the respective section mentor.`
      : `- ${meeting[0]}: ${meeting[1]} classes a week of 50 minutes.`,
    'At most 100 minutes of the same theory subject in one day.',
  ].join('\n')
}

const BLANK = /\[([^\]\n]+)\]/g
const LABEL = /^Section [A-Z]: /
export const blanks = (text) => [...new Set([...text.matchAll(BLANK)].map((m) => m[1]))]
export const fill = (text, values) => text.replace(BLANK, (whole, key) => values[key]?.replace(/[[\]]/g, '').trim() || whole)
export const plain = (text) => text.replace(BLANK, (whole, key) => key.replace(LABEL, ''))
// Teacher names the person has not replaced yet.
export const samples = (text) => blanks(text).filter((key) => LABEL.test(key))
