import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { DEFAULT_SETTINGS, FONT_FAMILIES, loadSettings, saveSettings, type GraphnSettings } from '../src/settings.ts'

function mockWindow(t: TestContext, value: { readonly localStorage: Pick<Storage, 'getItem' | 'setItem'> } | undefined) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', { configurable: true, value })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'window', original)
    else Reflect.deleteProperty(globalThis, 'window')
  })
}

test('preferences round-trip and default to the Plex Sans/Mono pair', (t) => {
  const storage = new Map<string, string>()
  mockWindow(t, { localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => { storage.set(key, value) },
  } })

  assert.deepEqual(loadSettings(), { interfaceFont: 'plex', labelFont: 'plex', graphTextSize: 100, uiScale: 1, playbackSpeed: 1 })
  assert.match(FONT_FAMILIES.plex.text, /IBM Plex Sans/)
  assert.match(FONT_FAMILIES.plex.numbers, /IBM Plex Mono/)

  const settings: GraphnSettings = { interfaceFont: 'system', labelFont: 'mono', graphTextSize: 145, uiScale: 1.15, playbackSpeed: 0.5 }
  saveSettings(settings)
  assert.deepEqual(loadSettings(), settings)
})

test('invalid preferences fall back without dropping valid fields', (t) => {
  let raw = '{not json'
  mockWindow(t, { localStorage: { getItem: () => raw, setItem: (_, value) => { raw = value } } })
  for (const value of ['{not json', 'null', '[]', 'true']) {
    raw = value
    assert.deepEqual(loadSettings(), DEFAULT_SETTINGS)
  }
  raw = '{"interfaceFont":"mono","labelFont":"constructor","uiScale":"1.3","playbackSpeed":2,"extra":true}'
  assert.deepEqual(loadSettings(), { ...DEFAULT_SETTINGS, interfaceFont: 'mono', playbackSpeed: 2 })
})

test('graph text size uses the default for older or invalid settings and accepts both range endpoints', (t) => {
  let raw = '{}'
  mockWindow(t, { localStorage: { getItem: () => raw, setItem: (_, value) => { raw = value } } })

  raw = JSON.stringify({ labelFont: 'system', uiScale: 1.3 })
  assert.deepEqual(loadSettings(), { ...DEFAULT_SETTINGS, labelFont: 'system', uiScale: 1.3 })
  for (const graphTextSize of [74, 176, '125', 100.5, null]) {
    raw = JSON.stringify({ interfaceFont: 'mono', graphTextSize })
    assert.deepEqual(loadSettings(), { ...DEFAULT_SETTINGS, interfaceFont: 'mono' })
  }
  for (const graphTextSize of [75, 175]) {
    saveSettings({ ...DEFAULT_SETTINGS, graphTextSize })
    assert.equal(loadSettings().graphTextSize, graphTextSize)
  }
})

test('missing window or blocked storage never throws', (t) => {
  mockWindow(t, undefined)
  assert.deepEqual(loadSettings(), DEFAULT_SETTINGS)
  assert.doesNotThrow(() => saveSettings(DEFAULT_SETTINGS))

  const blocked = () => { throw new Error('Storage blocked') }
  Object.defineProperty(globalThis, 'window', { value: { get localStorage() { return blocked() } } })
  assert.deepEqual(loadSettings(), DEFAULT_SETTINGS)
  assert.doesNotThrow(() => saveSettings(DEFAULT_SETTINGS))

  Object.defineProperty(globalThis, 'window', { value: { localStorage: { getItem: blocked, setItem: blocked } } })
  assert.deepEqual(loadSettings(), DEFAULT_SETTINGS)
  assert.doesNotThrow(() => saveSettings(DEFAULT_SETTINGS))
})
