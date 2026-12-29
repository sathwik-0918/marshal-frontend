import { useEffect, useState } from 'react'
import { useApi } from './useApi'

export default function useMySchedules() {
  const apiFetch = useApi()
  const [state, setState] = useState({ status: 'loading', list: [] })
  const [turn, setTurn] = useState(0)

  useEffect(() => {
    let stopped = false
    // Invitations first, so a newly invited person sees the timetable straight away.
    apiFetch('/api/users/resolve-invites', { method: 'POST', timeout: 8000 })
      .catch(() => {})
      .then(() => apiFetch('/api/schedules/mine'))
      .then((list) => {
        if (!Array.isArray(list)) throw new Error('unexpected')
        if (!stopped) setState({ status: 'ready', list })
      })
      .catch(() => !stopped && setState({ status: 'error', list: [] }))
    return () => { stopped = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn])

  return { ...state, retry: () => { setState({ status: 'loading', list: [] }); setTurn((t) => t + 1) } }
}
