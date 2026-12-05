import { useEffect, useRef, useState } from 'react'

type Props = {
  initialValue: string
  ariaLabel: string
  className?: string
  onCommit: (label: string) => void
  onCancel: () => void
}

export function InlineNodeRenameInput({ initialValue, ariaLabel, className = '', onCommit, onCancel }: Props) {
  const [draft, setDraft] = useState(initialValue)
  const inputRef = useRef<HTMLInputElement>(null)
  const doneRef = useRef(false)

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  const finish = (save: boolean) => {
    if (doneRef.current) return
    doneRef.current = true
    if (save) onCommit(draft)
    else onCancel()
  }

  return (
    <input
      ref={inputRef}
      type="text"
      maxLength={40}
      value={draft}
      aria-label={ariaLabel}
      style={{ width: `${Math.min(18, Math.max(5, draft.length + 2))}ch` }}
      className={`h-[26px] min-w-[56px] max-w-[180px] rounded-[3px] border border-(--iris) bg-(--overlay) px-1.5 font-sans text-(length:--ui-text) font-normal text-(color:--text) outline-none focus-visible:outline-1 focus-visible:outline-(--iris) ${className}`}
      onChange={(event) => setDraft(event.target.value)}
      onClick={(event) => event.stopPropagation()}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          event.stopPropagation()
          finish(true)
        } else if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          finish(false)
        }
      }}
    />
  )
}
