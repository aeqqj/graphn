import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { resizePanel, type PanelKind, type PanelSize, type ResizeEdge } from './panel-size'

export type PanelResizePriority = { kind: PanelKind; set: (kind: PanelKind) => void }

type ResizeOverride = Partial<PanelSize>
type Drag = {
  id: number
  x: number
  y: number
  start: PanelSize
  previous: ResizeOverride | null
  previousPriority?: PanelKind
  edge: ResizeEdge
}
type DefaultDimensions = 'both' | 'width' | 'height'

const MIN_HEIGHT = 150

export function usePanelResize(kind: PanelKind, open: boolean, priority?: PanelResizePriority) {
  const panelRef = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const wasOpen = useRef(false)
  const [size, setSize] = useState<ResizeOverride | null>(null)
  const [resizing, setResizing] = useState(false)
  const overlay = () => panelRef.current?.closest<HTMLElement>('.canvas-overlays') ?? null
  const bounds = (): PanelSize => {
    const panel = panelRef.current!
    const area = overlay()
    const panelStyle = getComputedStyle(panel)
    const areaStyle = area ? getComputedStyle(area) : null
    const areaRect = area?.getBoundingClientRect()
    const maxWidth = Number.parseFloat(panelStyle.maxWidth)
    const maxHeight = Number.parseFloat(panelStyle.maxHeight)
    const columns = areaStyle ? Number.parseFloat(areaStyle.gridTemplateColumns) : Number.NaN
    return {
      width: panelStyle.maxWidth.endsWith('px') && Number.isFinite(maxWidth)
        ? maxWidth
        : Number.isFinite(columns) ? columns : areaRect?.width ?? panel.getBoundingClientRect().width,
      height: panelStyle.maxHeight.endsWith('px') && Number.isFinite(maxHeight)
        ? maxHeight
        : areaRect?.height ?? panel.getBoundingClientRect().height,
    }
  }
  const currentSize = (): PanelSize => {
    const { width, height } = panelRef.current!.getBoundingClientRect()
    return { width, height }
  }
  const measureDefault = (dimensions: DefaultDimensions): PanelSize => {
    const panel = panelRef.current!
    const area = overlay()
    const areaStyle = area ? getComputedStyle(area) : null
    const areaRect = area?.getBoundingClientRect()
    const gap = areaStyle ? Number.parseFloat(areaStyle.rowGap) || 0 : 0
    const defaultHeight = Math.max(MIN_HEIGHT, (areaRect?.height ?? panel.getBoundingClientRect().height) / 2 - gap / 2)
    const width = panel.style.getPropertyValue('--panel-width')
    const height = panel.style.getPropertyValue('--panel-height')
    if (dimensions !== 'height') panel.style.removeProperty('--panel-width')
    if (dimensions !== 'width') panel.style.removeProperty('--panel-height')
    const rect = panel.getBoundingClientRect()
    if (width) panel.style.setProperty('--panel-width', width)
    if (height) panel.style.setProperty('--panel-height', height)
    return { width: Math.min(rect.width, defaultHeight), height: defaultHeight }
  }
  useLayoutEffect(() => {
    if (!open) {
      wasOpen.current = false
      return
    }
    if (wasOpen.current) return
    wasOpen.current = true
    if (!size) setSize(measureDefault('both'))
  }, [open, size])
  const resize = (start: PanelSize, delta: PanelSize, edge: ResizeEdge, previous: ResizeOverride | null) => {
    const next = resizePanel(start, delta, bounds(), edge, kind)
    return {
      width: delta.width && (edge === 'left' || edge === 'corner') ? next.width : previous?.width,
      height: delta.height && edge !== 'left' ? next.height : previous?.height,
    }
  }
  const restore = ({ previous, previousPriority }: Drag) => {
    setSize(previous)
    if (previousPriority) priority?.set(previousPriority)
  }
  const reset = (edge: ResizeEdge) => {
    const dimensions: DefaultDimensions = edge === 'left' ? 'width' : edge === 'top' || edge === 'bottom' ? 'height' : 'both'
    const measured = measureDefault(dimensions)
    if (!size) {
      setSize(null)
      return
    }
    const next = { ...size }
    if (dimensions !== 'height') next.width = measured.width
    if (dimensions !== 'width') next.height = measured.height
    setSize(next)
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
      drag.current = {
        id: event.pointerId, x: event.clientX, y: event.clientY, start: currentSize(), previous: size,
        previousPriority: priority?.kind, edge,
      }
      setResizing(true)
    },
    onPointerMove(event: PointerEvent<HTMLButtonElement>) {
      const active = drag.current
      if (!active || active.id !== event.pointerId) return
      const heightDelta = event.clientY - active.y
      setSize(resize(active.start, { width: event.clientX - active.x, height: heightDelta }, active.edge, active.previous))
      if (priority && active.edge !== 'left') {
        priority.set(heightDelta ? kind : active.previousPriority ?? priority.kind)
      }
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
      }, edge, size))
      if (edge !== 'left' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) priority?.set(kind)
    },
  })
  const sizeStyle = size ? {
    ...(size.width !== undefined ? { '--panel-width': `${size.width}px` } : {}),
    ...(size.height !== undefined ? { '--panel-height': `${size.height}px` } : {}),
  } as CSSProperties : undefined
  return { panelRef, sizeStyle, resizing, handleProps }
}
