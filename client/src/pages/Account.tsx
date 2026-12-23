import { useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/layout/Navbar'
import PageTitle from '../components/layout/PageTitle'
import AccountDetails from '../components/account/AccountDetails'
import DeleteAccountDialog from '../components/account/DeleteAccountDialog'
import PasswordForm from '../components/account/PasswordForm'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { useAuth } from '../context/useAuth'

function Account() {
  const { user, updateAccount, signOutEverywhere, deleteAccount } = useAuth()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmingSignOut, setConfirmingSignOut] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState(false)

  if (!user) {
    return null
  }
  const enabled = user.remindersEnabled

  async function handleToggle() {
    setSaving(true)
    setError(null)
    try {
      await updateAccount({ remindersEnabled: !enabled })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your settings')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <PageTitle page="Account" />
      <Navbar />

      <main className="mx-auto w-full max-w-2xl space-y-6 p-8">
        <Link to="/dashboard" className="text-sm font-medium text-teal-700 hover:underline">
          ← Back to dashboard
        </Link>
        <h1 className="text-3xl font-bold">Account</h1>

        <AccountDetails user={user} />

        <PasswordForm username={user.username} />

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

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">Sessions</h2>
          <p className="mt-1 text-sm text-slate-600">
            You stay signed in on each device until you go about a week without using it. Signing out everywhere ends every
            session, including this one.
          </p>
          <button
            type="button"
            onClick={() => setConfirmingSignOut(true)}
            className="mt-4 rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
          >
            Sign out everywhere
          </button>
        </section>

        <section className="rounded-xl border border-red-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">Delete account</h2>
          <p className="mt-1 text-sm text-slate-600">
            Permanently deletes your account and all of its data. This can't be undone.
          </p>
          <button
            type="button"
            onClick={() => setDeletingAccount(true)}
            className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            Delete account
          </button>
        </section>
      </main>

      {deletingAccount && (
        <DeleteAccountDialog onConfirm={deleteAccount} onCancel={() => setDeletingAccount(false)} />
      )}

      {confirmingSignOut && (
        <ConfirmDialog
          title="Sign out everywhere?"
          message="You'll be signed out on every device, including this one, and will need to log in again."
          confirmLabel="Sign out everywhere"
          pendingLabel="Signing out..."
          onConfirm={signOutEverywhere}
          onCancel={() => setConfirmingSignOut(false)}
        />
      )}
    </div>
  )
}

export default Account
