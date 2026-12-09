import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import { countReminderAppointments, remindersListParams } from '../lib/reminders'

const REFRESH_MS = 5 * 60 * 1000

export function useReminderCount(): number {
  const { token, user } = useAuth()
  const [count, setCount] = useState(0)

  const load = useCallback(() => {
    if (!token || !user) {
      setCount(0)
      return
    }
    api
      .appointments(token, remindersListParams(user))
      .then((rows) => setCount(countReminderAppointments(rows)))
      .catch(() => {
        /* mantém último valor em falha de rede */
      })
  }, [token, user])

  useEffect(() => {
    load()
    const interval = window.setInterval(load, REFRESH_MS)
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
    }
  }, [load])

  return count
}