export type FontChoice = 'plex' | 'system' | 'mono'

export type GraphnSettings = {
  interfaceFont: FontChoice
  labelFont: FontChoice
  nodeLabelSize: number
  edgeWeightSize: number
  uiScale: 1 | 1.15 | 1.3
  playbackSpeed: number
}

export const GRAPH_TEXT_SIZE_RANGE = { min: 75, max: 175 } as const
export const PLAYBACK_SPEED_RANGE = { min: 0.5, max: 2, step: 0.05 } as const

export const DEFAULT_SETTINGS: GraphnSettings = {
  interfaceFont: 'plex',
  labelFont: 'plex',
  nodeLabelSize: 100,
  edgeWeightSize: 100,
  uiScale: 1,
  playbackSpeed: 1,
}

const SYSTEM_SANS = 'ui-sans-serif, system-ui, sans-serif'
const SYSTEM_MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace'
const PLEX_MONO = `"IBM Plex Mono", ${SYSTEM_MONO}`

export const FONT_FAMILIES: Record<FontChoice, { text: string; numbers: string }> = {
  plex: { text: `"IBM Plex Sans", ${SYSTEM_SANS}`, numbers: PLEX_MONO },
  system: { text: SYSTEM_SANS, numbers: SYSTEM_MONO },
  mono: { text: PLEX_MONO, numbers: PLEX_MONO },
}

const STORAGE_KEY = 'graphn.settings'

function isFontChoice(value: unknown): value is FontChoice {
  return value === 'plex' || value === 'system' || value === 'mono'
}

function validTextSize(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) &&
    value >= GRAPH_TEXT_SIZE_RANGE.min && value <= GRAPH_TEXT_SIZE_RANGE.max ? value : undefined
}

function validateSettings(value: unknown): GraphnSettings {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...DEFAULT_SETTINGS }

  const { interfaceFont, labelFont, graphTextSize, nodeLabelSize, edgeWeightSize, uiScale, playbackSpeed } =
    value as Record<string, unknown>
  const legacySize = validTextSize(graphTextSize)
  return {
    interfaceFont: isFontChoice(interfaceFont) ? interfaceFont : DEFAULT_SETTINGS.interfaceFont,
    labelFont: isFontChoice(labelFont) ? labelFont : DEFAULT_SETTINGS.labelFont,
    nodeLabelSize: validTextSize(nodeLabelSize) ?? legacySize ?? DEFAULT_SETTINGS.nodeLabelSize,
    edgeWeightSize: validTextSize(edgeWeightSize) ?? legacySize ?? DEFAULT_SETTINGS.edgeWeightSize,
    uiScale: uiScale === 1 || uiScale === 1.15 || uiScale === 1.3 ? uiScale : DEFAULT_SETTINGS.uiScale,
    playbackSpeed: typeof playbackSpeed === 'number' &&
      playbackSpeed >= PLAYBACK_SPEED_RANGE.min && playbackSpeed <= PLAYBACK_SPEED_RANGE.max
      ? playbackSpeed : DEFAULT_SETTINGS.playbackSpeed,
  }
}

export function loadSettings(): GraphnSettings {
  try {
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw !== null) return validateSettings(JSON.parse(raw))
    }
  } catch {
    // Storage can be unavailable or contain malformed JSON.
  }
  return { ...DEFAULT_SETTINGS }
}

export function saveSettings(settings: GraphnSettings): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(validateSettings(settings)))
    }
  } catch {
    // Preferences still work for this session if storage is unavailable.
  }
}
