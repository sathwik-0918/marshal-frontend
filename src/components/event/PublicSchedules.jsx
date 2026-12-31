import { useEffect, useState } from 'react';
import ScheduleList from '../ui/ScheduleList';
import { request } from '../../lib/request';

// Timetables their owners made public, searched on the server.
export default function PublicSchedules({ query }) {
  const [state, setState] = useState({ status: 'loading', list: [] });
  const [turn, setTurn] = useState(0);
  const text = query.trim();

  useEffect(() => {
    const stop = new AbortController();
    const timer = setTimeout(() => {
      request(`/api/schedules/discover?search=${encodeURIComponent(text)}`, {}, { signal: stop.signal, timeout: 90000 })
        .then((list) => {
          if (!Array.isArray(list)) throw new Error('unexpected');
          if (!stop.signal.aborted) setState({ status: 'ready', list });
        })
        .catch(() => !stop.signal.aborted && setState({ status: 'error', list: [] }));
    }, text ? 350 : 0); // wait for typing to pause
    return () => { clearTimeout(timer); stop.abort(); };
  }, [text, turn]);

  return (
    <ScheduleList {...state} create={false} retry={() => { setState({ status: 'loading', list: [] }); setTurn((t) => t + 1); }}
      empty={text ? 'No public timetable has that name.' : 'No one has made a timetable public yet.'} />
  );
}
