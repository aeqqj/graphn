export type TreeBounds = { x: [number, number]; y: [number, number] }

export function fitTreeCamera(bounds: TreeBounds | null, width: number, height: number) {
  if (!bounds || width <= 0 || height <= 0 ||
      ![width, height, ...bounds.x, ...bounds.y].every(Number.isFinite)) return null

  const padding = Math.min(28, width / 5, height / 5)
  const spanX = Math.max(1, bounds.x[1] - bounds.x[0])
  const spanY = Math.max(1, bounds.y[1] - bounds.y[0])
  return {
    x: (bounds.x[0] + bounds.x[1]) / 2,
    y: (bounds.y[0] + bounds.y[1]) / 2,
    zoom: Math.max(0.06, Math.min(2.4, (width - 2 * padding) / spanX, (height - 2 * padding) / spanY)),
  }
}
