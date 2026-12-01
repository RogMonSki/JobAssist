import { useState, type ReactNode, type SubmitEvent } from 'react'
import { useAuth } from '../../context/useAuth'
import { useUsernameAvailability } from '../../hooks/useUsernameAvailability'
import type { User } from '../../types'
import UsernameStatus from './UsernameStatus'

const INPUT_CLASSES =
  'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-200 disabled:opacity-60'

interface EditableRowProps {
  dirty: boolean
  saveDisabled?: boolean
  onSave: () => Promise<void>
  onCancel: () => void
  children: ReactNode
}

function EditableRow({ dirty, saveDisabled = false, onSave, onCancel, children }: EditableRowProps) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dirty || saveDisabled) {
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSave()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your changes')
    } finally {
      setSaving(false)
    }
  }

  function handleCancel() {
    setError(null)
    onCancel()
  }

  return (
    <form onSubmit={handleSubmit} onChange={() => setError(null)} className="py-4">
      <fieldset disabled={saving}>{children}</fieldset>
      {dirty && (
        <div className="mt-3 flex gap-2">
          <button
            type="submit"
            disabled={saving || saveDisabled}
            className="rounded-lg bg-linear-to-br from-cyan-500 to-teal-600 px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Confirm'}
          </button>
          <button
            type="button"
            onClick={handleCancel}
            disabled={saving}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      )}
      {dirty && error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    </form>
  )
}

function AccountDetails({ user }: { user: User }) {
  const { updateAccount } = useAuth()
  const [firstName, setFirstName] = useState(user.firstName)
  const [lastName, setLastName] = useState(user.lastName)
  const [username, setUsername] = useState(user.username)

  const nameDirty = firstName.trim() !== user.firstName || lastName.trim() !== user.lastName
  const usernameDirty = username !== user.username
  const usernameStatus = useUsernameAvailability(username, user.username)

  async function saveName() {
    const fields = { firstName: firstName.trim(), lastName: lastName.trim() }
    await updateAccount(fields)
    setFirstName(fields.firstName)
    setLastName(fields.lastName)
  }

  function cancelName() {
    setFirstName(user.firstName)
    setLastName(user.lastName)
  }

  return (
    <section className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white px-6 shadow-sm">
      <EditableRow dirty={nameDirty} onSave={saveName} onCancel={cancelName}>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="account-first-name" className="block text-sm font-medium text-slate-700">
              First name
            </label>
            <input
              id="account-first-name"
              autoComplete="given-name"
              required
              maxLength={100}
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              className={INPUT_CLASSES}
            />
          </div>
          <div>
            <label htmlFor="account-last-name" className="block text-sm font-medium text-slate-700">
              Last name
            </label>
            <input
              id="account-last-name"
              autoComplete="family-name"
              required
              maxLength={100}
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              className={INPUT_CLASSES}
            />
          </div>
        </div>
      </EditableRow>

      <EditableRow
        dirty={usernameDirty}
        saveDisabled={usernameStatus === 'taken' || usernameStatus === 'invalid'}
        onSave={() => updateAccount({ username })}
        onCancel={() => setUsername(user.username)}
      >
        <label htmlFor="account-username" className="block text-sm font-medium text-slate-700">
          Username
        </label>
        <input
          id="account-username"
          autoComplete="username"
          required
          minLength={3}
          maxLength={30}
          pattern="[A-Za-z0-9_]+"
          title="Letters, numbers, and underscores only"
          aria-describedby="account-username-status"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          className={INPUT_CLASSES}
        />
        <UsernameStatus id="account-username-status" status={usernameStatus} />
      </EditableRow>

      <div className="py-4">
        <p className="text-sm font-medium text-slate-700">Email</p>
        <p className="mt-1 text-slate-900">{user.email}</p>
        <p className="mt-1 text-xs text-slate-500">Changing your email address isn't supported yet.</p>
      </div>
    </section>
  )
}

export default AccountDetails
