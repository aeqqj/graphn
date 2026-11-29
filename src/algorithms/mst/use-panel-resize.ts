import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { resizePanel, resizeSplit, type PanelKind, type PanelSize, type ResizeEdge } from './panel-size'

type ResizeOverride = Partial<PanelSize>
type SharedSplit = { treeHeight: number; available: number; minimum: number; previous: number }
type Drag = { id: number; x: number; y: number; start: PanelSize; previous: ResizeOverride | null; edge: ResizeEdge; split: SharedSplit | null }

export function usePanelResize(kind: PanelKind, onSplitChange?: (ratio: number) => void) {
  const panelRef = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [size, setSize] = useState<ResizeOverride | null>(null)
  const [resizing, setResizing] = useState(false)
  const bounds = (): PanelSize => {
    const panel = panelRef.current!
    const overlay = panel.closest<HTMLElement>('.canvas-overlays')!
    const grid = getComputedStyle(overlay)
    const panelStyle = getComputedStyle(panel)
    return {
      width: Number.parseFloat(panelStyle.maxWidth.endsWith('px') ? panelStyle.maxWidth : grid.gridTemplateColumns),
      height: Number.parseFloat(kind === 'tree' ? grid.gridTemplateRows : panelStyle.maxHeight),
    }
  }
  const readSplit = (): SharedSplit | null => {
    const overlay = panelRef.current?.closest<HTMLElement>('.canvas-overlays')
    if (!onSplitChange || !overlay) return null
    const grid = getComputedStyle(overlay)
    if (grid.getPropertyValue('--stacked-panels').trim() !== '1') return null
    const available = overlay.getBoundingClientRect().height - Number.parseFloat(grid.rowGap)
    if (available <= 0) return null
    return {
      available,
      treeHeight: Number.parseFloat(grid.gridTemplateRows),
      minimum: Number.parseFloat(grid.getPropertyValue('--panel-min-height')),
      previous: Number.parseFloat(grid.getPropertyValue('--tree-split')) || 0.5,
    }
  }
  const currentSize = (): PanelSize => {
    const { width, height } = panelRef.current!.getBoundingClientRect()
    return { width, height }
  }
  const resize = (start: PanelSize, delta: PanelSize, edge: ResizeEdge, previous: ResizeOverride | null, split: SharedSplit | null) => {
    const next = resizePanel(start, delta, bounds(), edge, kind)
    if (split && edge !== 'left') {
      onSplitChange?.(delta.height ? resizeSplit(split.treeHeight, delta.height, split.available, split.minimum) : split.previous)
    }
    return {
      width: delta.width && (edge === 'left' || edge === 'corner') ? next.width : previous?.width,
      height: !split && delta.height && edge !== 'left' ? next.height : previous?.height,
    }
  }
  const restore = ({ previous, split }: Drag) => {
    setSize(previous)
    if (split) onSplitChange?.(split.previous)
  }
  const reset = (edge: ResizeEdge) => {
    setSize((previous) => {
      if (!previous || edge === 'corner') return null
      return edge === 'left' ? { height: previous.height } : { width: previous.width }
    })
    if (edge !== 'left' && readSplit()) onSplitChange?.(0.5)
  }
  const finish = (event: PointerEvent<HTMLButtonElement>, cancelled = false) => {
    if (drag.current?.id !== event.pointerId) return
    if (cancelled) restore(drag.current)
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
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start: currentSize(), previous: size, edge, split: readSplit() }
      setResizing(true)
    },
    onPointerMove(event: PointerEvent<HTMLButtonElement>) {
      const active = drag.current
      if (!active || active.id !== event.pointerId) return
      setSize(resize(active.start, { width: event.clientX - active.x, height: event.clientY - active.y }, active.edge, active.previous, active.split))
    },
    onPointerUp: (event: PointerEvent<HTMLButtonElement>) => finish(event),
    onPointerCancel: (event: PointerEvent<HTMLButtonElement>) => finish(event, true),
    onLostPointerCapture() {
      drag.current = null
      setResizing(false)
    },
    onDoubleClick() { reset(edge) },
    onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
      if (event.key === 'Escape' && drag.current) {
        event.stopPropagation()
        restore(drag.current)
        const id = drag.current.id
        drag.current = null
        setResizing(false)
        if (event.currentTarget.hasPointerCapture(id)) event.currentTarget.releasePointerCapture(id)
        return
      }
      if (event.key === 'Home') {
        event.preventDefault()
        event.stopPropagation()
        reset(edge)
        return
      }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
      event.preventDefault()
      event.stopPropagation()
      const step = event.shiftKey ? 40 : 10
      setSize(resize(currentSize(), {
        width: event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0,
        height: event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0,
      }, edge, size, readSplit()))
    },
  })
  const sizeStyle = size ? {
    ...(size.width !== undefined ? { '--panel-width': `${size.width}px` } : {}),
    ...(size.height !== undefined ? { '--panel-height': `${size.height}px` } : {}),
  } as CSSProperties : undefined
  return { panelRef, sizeStyle, resizing, handleProps }
}
