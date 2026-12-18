import { useEffect, useId, useRef, type ReactNode, type SyntheticEvent } from 'react'

interface ModalProps {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  size?: 'md' | 'xl'
}

const SIZE_CLASSES = {
  md: 'max-w-md',
  xl: 'max-w-4xl',
}

function Modal({ title, onClose, children, size = 'md' }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const pressStartedOnBackdrop = useRef(false)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()

    return () => {
      dialog.close()
      if (opener?.isConnected) {
        opener.focus()
      }
    }
  }, [])

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault()
    onClose()
  }

  // Browsers may close a modal dialog without a cancelable `cancel` event (e.g. Escape pressed twice
  // without user activation). React decides whether the dialog exists, so reopen it if it's still mounted.
  // A `close` event that arrives while the dialog is open again is the late echo of a close() call made
  // by the effect cleanup (StrictMode re-runs effects in dev) and is ignored.
  function handleNativeClose() {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) {
      return
    }
    onClose()
    dialog.showModal()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onClose={handleNativeClose}
      onPointerDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (pressStartedOnBackdrop.current && event.target === event.currentTarget) {
          onClose()
        }
      }}
      className={`m-auto w-[calc(100%-2rem)] ${SIZE_CLASSES[size]} overflow-hidden rounded-xl bg-white p-0 shadow-lg backdrop:bg-slate-900/50`}
    >
      <div className="max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between">
          <h2 id={titleId} className="flex min-w-0 items-center gap-2 text-xl font-bold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-slate-400 hover:text-slate-600"
          >
            ✕
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </dialog>
  )
}

export default Modal
