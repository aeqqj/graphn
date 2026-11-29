import type { GraphSelection } from '../rendering/GraphCanvas'
import { createConnectionHold } from './connection-hold'

type Point = { x: number; y: number }
export type ConnectionNode = Point & { id: string; radius: number }

type Options = {
  enabled: () => boolean
  nodeAt: (point: Point, pointerType: string) => ConnectionNode | undefined
  locate: (id: string) => ConnectionNode | undefined
  onConnect: (source: string, target: string) => string | undefined
}

export function attachConnectionGesture(host: HTMLElement, options: Options) {
  const svgNS = 'http://www.w3.org/2000/svg'
  const overlay = document.createElementNS(svgNS, 'svg')
  const ring = document.createElementNS(svgNS, 'circle')
  const track = document.createElementNS(svgNS, 'circle')
  const line = document.createElementNS(svgNS, 'line')
  overlay.setAttribute('class', 'pointer-events-none absolute inset-0 z-1 size-full text-(color:--iris)')
  overlay.setAttribute('aria-hidden', 'true')
  overlay.style.display = 'none'
  for (const shape of [line, track, ring]) {
    shape.setAttribute('fill', 'none')
    shape.setAttribute('stroke', 'currentColor')
    shape.setAttribute('stroke-width', '2')
    shape.setAttribute('stroke-linecap', 'round')
    overlay.append(shape)
  }
  track.setAttribute('opacity', '0.25')
  ring.setAttribute('pathLength', '1')
  ring.setAttribute('stroke-dasharray', '1')
  line.setAttribute('stroke-dasharray', '5 5')
  const message = document.createElement('div')
  message.className = 'pointer-events-none absolute top-3 left-1/2 z-1 -translate-x-1/2 rounded border border-(--divider) bg-(--surface) px-3 py-1.5 text-center text-(length:--ui-caption) text-(color:--text) empty:hidden'
  message.setAttribute('role', 'status')
  host.append(overlay, message)

  let press: { pointerId: number; source: string; hold: ReturnType<typeof createConnectionHold> } | null = null
  let source: string | null = null
  let armPointer: number | null = null
  let suppressPick = false
  let cursor: Point = { x: 0, y: 0 }
  let frame = 0

  const clear = () => {
    press = null
    source = null
    armPointer = null
    cancelAnimationFrame(frame)
    frame = 0
    overlay.style.display = 'none'
    overlay.removeAttribute('data-connection-phase')
    message.textContent = ''
  }

  const position = (event: PointerEvent) => {
    const rect = host.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const draw = (now: number) => {
    frame = 0
    const id = source ?? press?.source
    const node = id && options.locate(id)
    if (!options.enabled() || !node) return clear()
    const progress = source ? 1 : press?.hold.progress(now)
    if (progress == null) return clear()
    if (progress === 1 && press) {
      source = press.source
      armPointer = press.pointerId
      suppressPick = true
      press = null
      message.textContent = 'Select another node to connect. Esc to cancel.'
    }

    const { x, y, radius } = node
    overlay.style.display = ''
    overlay.setAttribute('data-connection-phase', source ? 'ready' : 'holding')
    for (const circle of [track, ring]) {
      circle.setAttribute('cx', String(x))
      circle.setAttribute('cy', String(y))
      circle.setAttribute('r', String(radius + 6))
    }
    ring.setAttribute('transform', `rotate(-90 ${x} ${y})`)
    ring.setAttribute('stroke-dashoffset', String(1 - progress))
    line.style.display = source ? '' : 'none'
    line.setAttribute('x1', String(x))
    line.setAttribute('y1', String(y))
    line.setAttribute('x2', String(cursor.x))
    line.setAttribute('y2', String(cursor.y))
    frame = requestAnimationFrame(draw)
  }

  const down = (event: PointerEvent) => {
    if (!event.isPrimary) return clear()
    if (event.button !== 0) return
    suppressPick = false
    cursor = position(event)
    if (source || !options.enabled()) return
    const node = options.nodeAt(cursor, event.pointerType)
    if (!node) return
    press = { pointerId: event.pointerId, source: node.id, hold: createConnectionHold(performance.now(), event.clientX, event.clientY) }
    if (!frame) frame = requestAnimationFrame(draw)
  }
  const move = (event: PointerEvent) => {
    if (!event.isPrimary || (!press && !source)) return
    cursor = position(event)
    if (armPointer === event.pointerId) event.stopImmediatePropagation()
    if (press?.pointerId !== event.pointerId) return
    press.hold.move(event.clientX, event.clientY)
    if (press.hold.progress(performance.now()) === null) clear()
  }
  const up = (event: PointerEvent) => {
    if (press?.pointerId === event.pointerId) clear()
    if (armPointer === event.pointerId) armPointer = null
  }
  // Prevent the arming press from becoming a drag if the pointer moves before release.
  const blockArmedDrag = (event: Event) => { if (armPointer !== null) event.stopImmediatePropagation() }
  const escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    if (press) suppressPick = true
    clear()
  }
  const contextMenu = (event: Event) => { if (press || source) event.preventDefault() }

  host.addEventListener('pointerdown', down, true)
  host.addEventListener('contextmenu', contextMenu)
  window.addEventListener('pointermove', move, true)
  window.addEventListener('pointerup', up, true)
  window.addEventListener('pointercancel', clear, true)
  window.addEventListener('mousemove', blockArmedDrag, true)
  window.addEventListener('touchmove', blockArmedDrag, true)
  window.addEventListener('keydown', escape, true)
  window.addEventListener('blur', clear)

  return {
    onDrag() { if (press) clear() },
    handlePick(hit: GraphSelection) {
      if (suppressPick) return true
      if (!source) return false
      if (hit?.kind !== 'node') {
        clear()
      } else {
        const error = options.onConnect(source, hit.id)
        if (error) message.textContent = error
        else clear()
      }
      return true
    },
    dispose() {
      clear()
      host.removeEventListener('pointerdown', down, true)
      host.removeEventListener('contextmenu', contextMenu)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', clear, true)
      window.removeEventListener('mousemove', blockArmedDrag, true)
      window.removeEventListener('touchmove', blockArmedDrag, true)
      window.removeEventListener('keydown', escape, true)
      window.removeEventListener('blur', clear)
      overlay.remove()
      message.remove()
    },
  }
}
