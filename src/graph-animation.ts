const HOVER_MS = 140
const HIGHLIGHT_MS = 300

function animateProgress(duration: number, render: (progress: number) => void) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  if (reducedMotion.matches) {
    render(1)
    return
  }

  const start = performance.now()
  let frame: number
  const stop = () => {
    cancelAnimationFrame(frame)
    reducedMotion.removeEventListener('change', finish)
  }
  const finish = () => {
    stop()
    render(1)
  }
  const tick = (now: number) => {
    const elapsed = (now - start) / duration
    if (elapsed >= 1) return finish()
    render(1 - (1 - Math.max(0, elapsed)) ** 2)
    frame = requestAnimationFrame(tick)
  }
  render(0)
  frame = requestAnimationFrame(tick)
  reducedMotion.addEventListener('change', finish)
  return stop
}

export function animateIncidentHighlight(render: (progress: number) => void) {
  return animateProgress(HIGHLIGHT_MS, render)
}

export function createHoverTransition<T>(render: (item: T, amount: number) => void) {
  const amounts = new Map<T, number>()
  const stops = new Map<T, () => void>()
  let hovered: T | null = null

  const get = (item: T) => amounts.get(item) ?? 0
  const move = (item: T, target: number) => {
    stops.get(item)?.()
    stops.delete(item)
    const from = get(item)
    if (from === target) return
    const stop = animateProgress(HOVER_MS, (progress) => {
      const amount = from + (target - from) * progress
      if (progress === 1) stops.delete(item)
      if (amount === 0) amounts.delete(item)
      else amounts.set(item, amount)
      render(item, amount)
    })
    if (stop) stops.set(item, stop)
  }

  return {
    get,
    set(item: T | null) {
      if (item === hovered) return
      const previous = hovered
      hovered = item
      if (previous !== null) move(previous, 0)
      if (item !== null) move(item, 1)
    },
    dispose() {
      for (const stop of stops.values()) stop()
      stops.clear()
      amounts.clear()
      hovered = null
    },
  }
}
