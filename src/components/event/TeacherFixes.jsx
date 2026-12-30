import { useState } from 'react'

const action = 'min-h-11 rounded-lg border border-border px-3 text-sm text-chalk transition hover:border-amber disabled:opacity-40'

function ShortName({ person, onRename, onKeep, onShow }) {
  const [full, setFull] = useState('')
  return (
    <div className="space-y-2 rounded-lg bg-panel p-3">
      <p className="text-sm text-chalk">Write the full name for <b>{person.name}</b> ({person.count} class{person.count === 1 ? '' : 'es'}). Same person as one of these? Tap it.</p>
      <div className="flex flex-wrap gap-2">
        {person.choices.map((choice) => <button key={choice} type="button" className={action} onClick={() => onRename(person.key, choice)}>{choice}</button>)}
      </div>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (full.trim()) onRename(person.key, full) }}>
        <input value={full} onChange={(e) => setFull(e.target.value)} placeholder="Or type the full name" aria-label={`Full name for ${person.name}`}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-panel-raised px-3 text-sm text-chalk" />
        <button type="submit" className={action} disabled={!full.trim()}>Use for all</button>
        <button type="button" className={action} onClick={() => onKeep(person.key)}>Different teacher, keep it</button>
        <button type="button" className={action} onClick={() => onShow(person.first)}>Edit each class</button>
      </form>
    </div>
  )
}

export default function TeacherFixes({ problems, onRemoveTitles, onRename, onKeep, onShow }) {
  if (!problems.count) return null
  const titled = [...problems.titled.names]
  return (
    <section aria-live="polite" className="rise mb-4 space-y-3 rounded-xl border border-critical/50 bg-critical/10 p-3 sm:p-4">
      <div>
        <h2 className="text-sm font-semibold text-chalk">Fix teacher names to create this timetable</h2>
        <p className="text-xs text-mist">Each teacher needs one full name, or their classes look like different people.</p>
      </div>
      {titled.length > 0 && (
        <div className="space-y-2 rounded-lg bg-panel p-3">
          <p className="break-words text-sm text-chalk">Remove Mr., Mrs. and Dr.: {titled.slice(0, 4).join(', ')}{titled.length > 4 ? ` and ${titled.length - 4} more` : ''}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={action} onClick={onRemoveTitles}>Remove from all</button>
            <button type="button" className={action} onClick={() => onShow(problems.titled.first)}>Show me</button>
          </div>
        </div>
      )}
      {problems.short.map((person) => <ShortName key={person.key} person={person} onRename={onRename} onKeep={onKeep} onShow={onShow} />)}
    </section>
  )
}
