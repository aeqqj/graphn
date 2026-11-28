import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { resizePanel, resizeTree, type PanelSize, type ResizeEdge } from './panel-size'

type Drag = { id: number; x: number; y: number; start: PanelSize; previous: PanelSize | null; edge: ResizeEdge }

export function usePanelResize(onResize?: (size: PanelSize | null) => void, kind: 'details' | 'tree' = 'details') {
  const panelRef = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [size, setSize] = useState<PanelSize | null>(null)
  const [resizing, setResizing] = useState(false)
  useEffect(() => { onResize?.(size) }, [size, onResize])

  const bounds = (): PanelSize => {
    const panel = panelRef.current!
    const workspace = panel.closest<HTMLElement>('.graph-workspace')!
    const mobile = window.matchMedia('(max-width: 760px)').matches
    if (kind === 'tree') {
      const dock = panel.closest<HTMLElement>('.mst-docks')!
      const max = Math.min(dock.clientWidth, window.innerHeight * (mobile ? 0.22 : 0.5), mobile ? window.innerWidth * 0.44 : Infinity)
      return { width: max, height: max }
    }
    return {
      width: mobile ? panel.parentElement!.clientWidth : Math.min(560, workspace.clientWidth * 0.48),
      height: workspace.clientHeight * (mobile ? 0.35 : 0.7),
    }
  }
  const currentSize = (): PanelSize => {
    const panel = panelRef.current!
    const rect = (kind === 'tree' ? panel.querySelector('.mst-tree')! : panel).getBoundingClientRect()
    return { width: rect.width, height: rect.height }
  }
  const resize = (start: PanelSize, delta: PanelSize, edge: ResizeEdge) => kind === 'tree'
    ? resizeTree(start, delta, bounds()) : resizePanel(start, delta, bounds(), edge)
  const finish = (event: PointerEvent<HTMLButtonElement>, cancelled = false) => {
    if (drag.current?.id !== event.pointerId) return
    if (cancelled) setSize(drag.current.previous)
    drag.current = null
    setResizing(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }
  const handleProps = (edge: ResizeEdge) => ({
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (event.button !== 0 || drag.current) return
      event.preventDefault()
      event.stopPropagation()
      event.currentTarget.focus({ preventScroll: true })
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start: currentSize(), previous: size, edge }
      setResizing(true)
    },
    onPointerMove(event: PointerEvent<HTMLButtonElement>) {
      const active = drag.current
      if (!active || active.id !== event.pointerId) return
      setSize(resize(active.start, { width: event.clientX - active.x, height: event.clientY - active.y }, active.edge))
    },
    onPointerUp: (event: PointerEvent<HTMLButtonElement>) => finish(event),
    onPointerCancel: (event: PointerEvent<HTMLButtonElement>) => finish(event, true),
    onLostPointerCapture() {
      drag.current = null
      setResizing(false)
    },
    onDoubleClick() { setSize(null) },
    onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
      if (event.key === 'Escape' && drag.current) {
        event.stopPropagation()
        setSize(drag.current.previous)
        const id = drag.current.id
        drag.current = null
        setResizing(false)
        if (event.currentTarget.hasPointerCapture(id)) event.currentTarget.releasePointerCapture(id)
        return
      }
      if (event.key === 'Home') {
        event.preventDefault()
        event.stopPropagation()
        setSize(null)
        return
      }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
      event.preventDefault()
      event.stopPropagation()
      const step = event.shiftKey ? 40 : 10
      setSize(resize(currentSize(), {
        width: event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0,
        height: event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0,
      }, edge))
    },
  })
  const sizeStyle = size ? {
    [kind === 'tree' ? '--tree-size' : '--details-width']: `${size.width}px`,
    ...(kind === 'details' ? { '--details-height': `${size.height}px` } : {}),
  } as CSSProperties : undefined
  return { panelRef, sizeStyle, resized: size !== null, resizing, handleProps }
}
