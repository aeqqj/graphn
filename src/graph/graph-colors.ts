export const BACKGROUND = '#101010'
export const LABEL_COLOR = '#cdcdcd'
export const EDGE_COLOR = '#878787'
export const SELECTED_EDGE_COLOR = '#c3c3d5'
export const INCIDENT_EDGE_COLOR = '#e0a363'
export const HOVER_COLOR = '#c48282'

export function mixHexColors(from: string, to: string, amount: number) {
  if (amount === 0) return from
  if (amount === 1) return to
  const channels = [1, 3, 5].map((offset) => {
    const start = parseInt(from.slice(offset, offset + 2), 16)
    const end = parseInt(to.slice(offset, offset + 2), 16)
    return Math.round(start + (end - start) * amount)
  })
  return `rgb(${channels.join(', ')})`
}

export const MST_START_COLOR = INCIDENT_EDGE_COLOR
export const MST_CANDIDATE_COLOR = '#f3be7c'
export const MST_ACCEPTED_COLOR = '#b4d4cf'
export const MST_REJECTED_COLOR = '#d8647e'
export const DIJKSTRA_PATH_COLOR = '#7e98e8'

export const GROUP_COLORS = {
  blue: '#6e94b2',
  teal: '#9bb4bc',
  yellow: MST_CANDIDATE_COLOR,
  pink: '#bb9dbd',
} as const
