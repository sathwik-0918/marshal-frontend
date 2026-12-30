export default function SubjectTable({ rows }) {
  if (!rows.some((r) => r.teachers.length)) return null;
  return (
    <div className="mt-4 overflow-hidden rounded-md border border-border">
      <table className="w-full text-left text-xs [overflow-wrap:anywhere] sm:text-sm">
        <thead className="bg-panel text-mist">
          <tr>
            <th className="px-3 py-2 font-medium">Subject</th>
            <th className="px-3 py-2 font-medium">Faculty</th>
            <th className="w-16 px-2 py-2 text-center font-medium sm:w-28">Periods<span className="hidden sm:inline"> a week</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-t border-border align-top">
              <td className="px-3 py-2 text-chalk">{r.name}</td>
              <td className="px-3 py-2 text-mist">{r.teachers.join(' / ') || '\u2014'}</td>
              <td className="px-2 py-2 text-center text-chalk">{r.periods}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
