import { useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/useAuth'

function Account() {
  const { user, setRemindersEnabled } = useAuth()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!user) {
    return null
  }
  const enabled = user.remindersEnabled

  async function handleToggle() {
    setSaving(true)
    setError(null)
    try {
      await setRemindersEnabled(!enabled)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your settings')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto w-full max-w-2xl space-y-6 p-8">
        <Link to="/dashboard" className="text-sm font-medium text-teal-700 hover:underline">
          ← Back to dashboard
        </Link>
        <h1 className="text-3xl font-bold">Account</h1>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
            <dt className="text-slate-500">Name</dt>
            <dd className="text-slate-900">
              {user.firstName} {user.lastName}
            </dd>
            <dt className="text-slate-500">Username</dt>
            <dd className="text-slate-900">{user.username}</dd>
            <dt className="text-slate-500">Email</dt>
            <dd className="text-slate-900">{user.email}</dd>
          </dl>
        </section>

        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-6">
            <div>
              <h2 id="reminders-label" className="font-semibold text-slate-900">
                Email reminders
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                A daily digest at 9am (UK time) when a saved application still hasn't been applied to after 7 days,
                or an applied or interview-stage application hasn't changed for 14 days. Each status is reminded
                about once.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="text-sm text-slate-600">{enabled ? 'On' : 'Off'}</span>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-labelledby="reminders-label"
                disabled={saving}
                onClick={handleToggle}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-60 ${
                  enabled ? 'bg-teal-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    enabled ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </div>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        </section>
      </main>
    </div>
  )
}

export default Account
