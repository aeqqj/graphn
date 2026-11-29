import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import '../../styles/dropdowns.css'

type Option<T> = readonly [value: T, label: string, disabled?: boolean]

type Props<T> = {
  label: string
  value: T
  options: readonly Option<T>[]
  onChange: (value: T) => void
  className?: string
}

export function Dropdown<T extends string | number>({ label, value, options, onChange, className = '' }: Props<T>) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLSpanElement>(null)
  const active = useRef<HTMLSpanElement>(null)
  const search = useRef({ text: '', time: 0 })
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const open = activeIndex !== null
  const selectedIndex = options.findIndex(([key]) => key === value)
  const enabled = options.flatMap(([, , disabled], index) => disabled ? [] : [index])
  const selected = enabled.includes(selectedIndex) ? selectedIndex : enabled[0] ?? null

  const close = () => {
    search.current.text = ''
    setActiveIndex(null)
  }
  const choose = (index: number) => {
    const option = options[index]
    if (!option || option[2]) return
    close()
    trigger.current?.focus({ preventScroll: true })
    if (option[0] !== value) onChange(option[0])
  }

  useLayoutEffect(() => {
    if (!open || !trigger.current || !list.current) return
    const button = trigger.current
    const menu = list.current
    const position = () => {
      const bounds = button.getBoundingClientRect()
      const gutter = 8
      const gap = 5
      const width = Math.min(Math.max(156, bounds.width), document.documentElement.clientWidth - 2 * gutter)
      const above = bounds.top - gutter - gap
      const below = window.innerHeight - bounds.bottom - gutter - gap
      menu.style.width = `${width}px`
      const placeAbove = below < Math.min(260, menu.scrollHeight) && above > below
      menu.style.left = `${Math.max(gutter, Math.min(bounds.left, document.documentElement.clientWidth - gutter - width))}px`
      menu.style.top = placeAbove ? 'auto' : `${bounds.bottom + gap}px`
      menu.style.bottom = placeAbove ? `${window.innerHeight - bounds.top + gap}px` : 'auto'
      menu.style.maxHeight = `${Math.min(260, Math.max(0, placeAbove ? above : below))}px`
    }
    const dismiss = (event: PointerEvent) => {
      const target = event.target as Node
      if (!button.contains(target) && !menu.contains(target)) close()
    }
    menu.showPopover?.()
    position()
    document.addEventListener('pointerdown', dismiss, true)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss, true)
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!list.current || !active.current) return
    const menu = list.current.getBoundingClientRect()
    const option = active.current.getBoundingClientRect()
    if (option.top < menu.top) list.current.scrollTop += option.top - menu.top
    else if (option.bottom > menu.bottom) list.current.scrollTop += option.bottom - menu.bottom
  }, [activeIndex])

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'Escape' && !open) return
    event.stopPropagation()
    switch (event.key) {
      case 'Escape':
        event.preventDefault()
        close()
        return
      case 'Tab':
        close()
        return
      case 'Enter':
      case ' ':
        event.preventDefault()
        if (activeIndex !== null) choose(activeIndex)
        else setActiveIndex(selected)
        return
      case 'Home':
      case 'End':
        event.preventDefault()
        setActiveIndex((event.key === 'Home' ? enabled[0] : enabled.at(-1)) ?? null)
        return
      case 'ArrowUp':
      case 'ArrowDown': {
        event.preventDefault()
        const direction = event.key === 'ArrowDown' ? 1 : -1
        const position = activeIndex === null ? -1 : enabled.indexOf(activeIndex)
        const next = enabled[Math.max(0, Math.min(enabled.length - 1, position + direction))]
        setActiveIndex(open ? next ?? null : selected)
        return
      }
    }
    if (event.key.length !== 1) return
    event.preventDefault()
    const now = performance.now()
    const key = event.key.toLocaleLowerCase()
    const previous = now - search.current.time < 650 ? search.current.text : ''
    const text = previous === key ? key : previous + key
    search.current = { text, time: now }
    const start = enabled.indexOf(activeIndex ?? selectedIndex) + (text.length === 1 ? 1 : 0)
    const match = [...enabled.slice(start), ...enabled.slice(0, start)].find((index) => options[index][1].toLocaleLowerCase().startsWith(text))
    if (match !== undefined) setActiveIndex(match)
  }

  return (
    <>
      <button ref={trigger} className={`dropdown-control ${className}`} type="button" role="combobox"
        aria-label={label} aria-expanded={open} aria-controls={open ? `${id}-options` : undefined}
        aria-activedescendant={activeIndex === null ? undefined : `${id}-${activeIndex}`}
        onClick={() => open ? close() : setActiveIndex(selected)} onKeyDown={onKeyDown}
        onBlur={(event) => { if (event.relatedTarget && !list.current?.contains(event.relatedTarget)) close() }}>
        <span>{options[selectedIndex]?.[1] ?? 'Choose…'}</span>
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m4 6 4 4 4-4" /></svg>
      </button>
      {open && <span ref={list} id={`${id}-options`} role="listbox" aria-label={label} className="dropdown-list" popover="manual">
        {options.map(([key, text, disabled], index) => (
          <span key={key} ref={activeIndex === index ? active : undefined} id={`${id}-${index}`} role="option"
            className="dropdown-option" aria-selected={key === value} aria-disabled={disabled || undefined} data-active={index === activeIndex}
            onMouseDown={(event) => event.preventDefault()} onClick={() => choose(index)}>
            <span>{text}</span>
            {key === value && <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m3 8 3 3 7-7" /></svg>}
          </span>
        ))}
      </span>}
    </>
  )
}
