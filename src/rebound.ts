type Point = { x: number; y: number }

export type Rebound = {
  target: Point
  peak: Point
  startedAt: number
}

export const REBOUND_DURATION_MS = 300

export function createRebound(target: Point, direction: Point, dragDistance: number, zoom: number, now: number): Rebound | null {
  const length = Math.hypot(direction.x, direction.y)
  if (!length) return null
  const limit = Math.min(13, 7 + dragDistance * 0.12)
  const scale = limit / (zoom * length)
  return { target, peak: { x: direction.x * scale, y: direction.y * scale }, startedAt: now }
}

export function reboundPosition(rebound: Rebound, now: number): Point {
  const t = (now - rebound.startedAt) / REBOUND_DURATION_MS
  if (t <= 0 || t >= 1) return rebound.target
  // One damped cycle, with a smaller return past the target and a smooth stop.
  const wave = 1.8 * Math.sin(2 * Math.PI * t) * Math.exp(-2.9 * t) * (1 - t * t)
  return {
    x: rebound.target.x + rebound.peak.x * wave,
    y: rebound.target.y + rebound.peak.y * wave,
  }
}
