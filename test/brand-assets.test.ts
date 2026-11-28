import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const asset = (path: string) => readFileSync(new URL(`../public/${path}`, import.meta.url))

for (const theme of ['light', 'dark']) {
  test(`${theme} logo preserves the graph, outlined lettering and exact palette`, () => {
    const svg = asset(`brand/graphn-logo-${theme}.svg`).toString()
    assert.match(svg, /viewBox="0 0 373 98"/)
    assert.match(svg, /points="16,64 51,39 86,54 111,19"/)
    assert.match(svg, /stroke-width="4"/)
    assert.equal((svg.match(/<circle\b/g) ?? []).length, 6)
    assert.match(svg, /<path fill=/)
    assert.doesNotMatch(svg, /<(?:text|filter|linearGradient|radialGradient|image)\b|font-family|@font-face|<metadata/)
    const colors = new Set(svg.match(/#[0-9A-F]{6}/g))
    assert.deepEqual(colors, new Set(['#4F46E5', theme === 'light' ? '#9CA3AF' : '#6B7280', theme === 'light' ? '#111827' : '#F9FAFB']))
  })
}

test('standalone marks are square and retain the two off-path nodes', () => {
  for (const name of ['graphn-mark.svg', 'graphn-mark-dark.svg']) {
    const svg = asset(`brand/${name}`).toString()
    assert.match(svg, /viewBox="0 0 127 127"/)
    assert.equal((svg.match(/<circle\b/g) ?? []).length, 6)
  }
})

test('favicon uses only a white four-node path on a rounded indigo square', () => {
  const svg = asset('favicon.svg').toString()
  assert.match(svg, /rx="22"/)
  assert.match(svg, /stroke-width="6"/)
  assert.equal((svg.match(/<circle\b/g) ?? []).length, 4)
  assert.deepEqual(new Set(svg.match(/#[0-9A-F]{6}/g)), new Set(['#4F46E5', '#FFFFFF']))
})

test('PNG exports have exact dimensions and an alpha channel', () => {
  const expected: [string, number, number][] = [
    ['favicon-16.png', 16, 16], ['favicon-32.png', 32, 32], ['apple-touch-icon.png', 180, 180],
    ...['light', 'dark'].flatMap((theme): [string, number, number][] => [
      [`brand/graphn-logo-${theme}.png`, 373, 98],
      [`brand/graphn-logo-${theme}@2x.png`, 746, 196],
    ]),
  ]
  for (const [path, width, height] of expected) {
    const png = asset(path)
    assert.equal(png.subarray(1, 4).toString(), 'PNG', path)
    assert.equal(png.readUInt32BE(16), width, path)
    assert.equal(png.readUInt32BE(20), height, path)
    assert.equal(png[25], 6, `${path} must use RGBA`)
  }
})
