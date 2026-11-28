export type PanelSize = { width: number; height: number }
export type ResizeEdge = 'top' | 'left' | 'corner'

export function resizeTree(start: PanelSize, delta: PanelSize, bounds: PanelSize): PanelSize {
  const change = Math.abs(delta.width) >= Math.abs(delta.height) ? delta.width : delta.height
  const max = Math.min(bounds.width, bounds.height)
  const side = Math.max(0, Math.min(max, Math.max(Math.min(96, max), start.width + change)))
  return { width: side, height: side }
}

export function resizePanel(start: PanelSize, delta: PanelSize, bounds: PanelSize, edge: ResizeEdge): PanelSize {
  const clamp = (value: number, min: number, max: number) => Math.max(0, Math.min(max, Math.max(Math.min(min, max), value)))
  return {
    width: clamp(start.width - (edge === 'top' ? 0 : delta.width), 280, bounds.width),
    height: clamp(start.height - (edge === 'left' ? 0 : delta.height), 150, bounds.height),
  }
}
