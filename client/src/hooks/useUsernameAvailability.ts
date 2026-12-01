import { useEffect, useState } from 'react'
import { apiRequest } from '../api'

// Mirrors USERNAME_PATTERN in server/users.ts.
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,30}$/
const DEBOUNCE_MS = 300

export type UsernameAvailability = 'idle' | 'invalid' | 'checking' | 'available' | 'taken' | 'error'

type CheckResult = { username: string; available: boolean } | { username: string; error: string }

export function useUsernameAvailability(username: string, currentUsername?: string): UsernameAvailability {
  const [result, setResult] = useState<CheckResult | null>(null)

  const unchanged = username === '' || username === currentUsername
  const valid = USERNAME_PATTERN.test(username)
  const ownNameRecased = currentUsername !== undefined && username.toLowerCase() === currentUsername.toLowerCase()
  const needsCheck = !unchanged && valid && !ownNameRecased

  useEffect(() => {
    if (!needsCheck) {
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(() => {
      apiRequest<{ available: boolean }>(
        `/api/auth/username-available?username=${encodeURIComponent(username)}`,
        { signal: controller.signal }
      )
        .then(({ available }) => setResult({ username, available }))
        .catch((err: unknown) => {
          if (!controller.signal.aborted) {
            setResult({ username, error: err instanceof Error ? err.message : 'Could not check username' })
          }
        })
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [username, needsCheck])

  if (unchanged) {
    return 'idle'
  }
  if (!valid) {
    return 'invalid'
  }
  if (ownNameRecased) {
    return 'available'
  }
  if (result?.username !== username) {
    return 'checking'
  }
  if ('error' in result) {
    return 'error'
  }
  return result.available ? 'available' : 'taken'
}
