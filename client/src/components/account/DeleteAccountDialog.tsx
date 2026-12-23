import { useState, type SubmitEvent } from 'react'
import Modal from '../ui/Modal'

interface DeleteAccountDialogProps {
  onConfirm: (password: string) => Promise<void>
  onCancel: () => void
}

function DeleteAccountDialog({ onConfirm, onCancel }: DeleteAccountDialogProps) {
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      await onConfirm(password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete your account')
      setPending(false)
    }
  }

  return (
    <Modal title="Delete your account?" onClose={pending ? () => {} : onCancel}>
      <form onSubmit={handleSubmit}>
        <p className="text-sm text-slate-700">
          Your account and everything in it will be permanently deleted: applications, status history, CVs, evaluations
          and interview prep. <span className="font-semibold">This can't be undone.</span>
        </p>

        <label htmlFor="delete-account-password" className="mt-4 block text-sm font-medium text-slate-700">
          Enter your password to confirm
        </label>
        <input
          id="delete-account-password"
          type="password"
          autoComplete="current-password"
          data-autofocus
          required
          disabled={pending}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            setError(null)
          }}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-200 disabled:opacity-60"
        />

        {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={pending}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={pending || password === ''}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {pending ? 'Deleting...' : 'Delete account'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default DeleteAccountDialog
