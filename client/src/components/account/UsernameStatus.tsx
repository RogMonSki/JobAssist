import type { UsernameAvailability } from '../../hooks/useUsernameAvailability'

const MESSAGES: Record<UsernameAvailability, { text: string; className: string }> = {
  idle: { text: '', className: '' },
  invalid: { text: '3-30 characters: letters, numbers and underscores only', className: 'text-slate-500' },
  checking: { text: 'Checking…', className: 'text-slate-500' },
  available: { text: '✓ Available', className: 'text-emerald-700' },
  taken: { text: 'That username is already taken', className: 'text-red-700' },
  error: { text: "Couldn't check availability right now", className: 'text-slate-500' },
}

interface UsernameStatusProps {
  id: string
  status: UsernameAvailability
}

function UsernameStatus({ id, status }: UsernameStatusProps) {
  const { text, className } = MESSAGES[status]
  return (
    <p id={id} aria-live="polite" className={`mt-1 min-h-4 text-xs ${className}`}>
      {text}
    </p>
  )
}

export default UsernameStatus
