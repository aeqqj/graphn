export type PanelSize = { width: number; height: number }
export type ResizeEdge = 'top' | 'bottom' | 'left' | 'corner'
export type PanelKind = 'tree' | 'details'

export function resizeSplit(treeHeight: number, delta: number, available: number, minimum: number) {
  const minHeight = Math.min(minimum, available / 2)
  return Math.min(available - minHeight, Math.max(minHeight, treeHeight + delta)) / available
}

export function resizePanel(start: PanelSize, delta: PanelSize, bounds: PanelSize, edge: ResizeEdge, kind: PanelKind = 'details'): PanelSize {
  const clamp = (value: number, min: number, max: number) => Math.max(0, Math.min(max, Math.max(Math.min(min, max), value)))
  const horizontal = edge === 'left' || edge === 'corner'
  const verticalDirection = kind === 'tree' ? 1 : -1
  const minWidth = kind === 'tree' ? 132 : 280
  return {
    width: horizontal ? clamp(start.width - delta.width, minWidth, bounds.width) : start.width,
    height: edge === 'left' ? start.height : clamp(start.height + verticalDirection * delta.height, 150, bounds.height),
  }
}
