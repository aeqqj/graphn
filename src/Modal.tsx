import { useEffect, useId, useRef, type ReactNode } from 'react'

type Props = { open: boolean; title: string; onDismiss: () => void; children: ReactNode; className?: string }

export function Modal({ open, title, onDismiss, children, className = '' }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const opener = useRef<HTMLElement | null>(null)
  const lastContent = useRef({ title, children })
  useEffect(() => {
    if (open) lastContent.current = { title, children }
  }, [open, title, children])
  const content = open ? { title, children } : lastContent.current
  useEffect(() => {
    if (open && !dialog.current?.open) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      dialog.current?.showModal()
    } else if (!open && dialog.current?.open) dialog.current.close()
  }, [open])

  return (
    <dialog ref={dialog} className={`graphn-modal ${className}`} aria-labelledby={titleId}
      inert={!open} aria-hidden={!open}
      onClose={() => {
        if (!dialog.current?.open && opener.current?.isConnected && !opener.current.matches(':disabled, [inert]')) {
          opener.current.focus({ preventScroll: true })
        }
      }}
      onCancel={(event) => { event.preventDefault(); onDismiss() }}
      onKeyDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const rect = event.currentTarget.getBoundingClientRect()
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onDismiss()
      }}>
      <div className="creation-heading">
        <h2 id={titleId}>{content.title}</h2>
        <button type="button" className="tool-button modal-close" aria-label={`Close ${content.title}`} title="Close · Esc" onClick={onDismiss}>
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m4 4 8 8M12 4l-8 8" /></svg>
        </button>
      </div>
      {content.children}
    </dialog>
  )
}
