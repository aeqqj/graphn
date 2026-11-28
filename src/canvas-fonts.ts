export type CanvasFonts = { text: string; numbers: string; textScale: number }

export function nodeLabelFont(fonts: CanvasFonts, scale = 1, selected = false) {
  return `${selected ? 700 : 500} ${11 * fonts.textScale / scale}px ${fonts.text}`
}

export function edgeWeightFont(fonts: CanvasFonts, scale = 1) {
  return `400 ${11 * fonts.textScale / scale}px ${fonts.numbers}`
}

export function loadCanvasFonts(fonts: CanvasFonts) {
  return Promise.allSettled([
    document.fonts.load(nodeLabelFont(fonts)),
    document.fonts.load(nodeLabelFont(fonts, 1, true)),
    document.fonts.load(edgeWeightFont(fonts)),
  ])
}
