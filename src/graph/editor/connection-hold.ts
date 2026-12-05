export const CONNECTION_HOLD_MS = 1000
export const CONNECTION_DRAG_SLOP = 4

export function createConnectionHold(start: number, x: number, y: number) {
  let canceled = false
  return {
    move(nextX: number, nextY: number) {
      if (Math.hypot(nextX - x, nextY - y) > CONNECTION_DRAG_SLOP) canceled = true
    },
    cancel() { canceled = true },
    progress(now: number) {
      return canceled ? null : Math.min(1, Math.max(0, (now - start) / CONNECTION_HOLD_MS))
    },
  }
}
