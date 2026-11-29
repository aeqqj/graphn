import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const asset = (path: string) => readFileSync(new URL(`../public/${path}`, import.meta.url))

for (const theme of ['light', 'dark']) {
  test(`${theme} logo preserves the graph, outlined lettering and exact palette`, () => {
    const svg = asset(`brand/graphn-logo-${theme}.svg`).toString()
    assert.match(svg, /viewBox="0 0 381 98"/)
    assert.match(svg, /points="16,69 46,39 75,68 110,33"/)
    assert.match(svg, /stroke-width="4\.5"/)
    assert.equal((svg.match(/<circle\b/g) ?? []).length, 6)
    assert.match(svg, /<path fill=/)
    assert.doesNotMatch(svg, /<(?:text|filter|linearGradient|radialGradient|image)\b|font-family|@font-face|<metadata/)
    const colors = new Set(svg.match(/#[0-9A-F]{6}/g))
    assert.deepEqual(colors, new Set(theme === 'light' ? ['#036387', '#8A8A8A', '#171717'] : ['#7DD3FC', '#727272', '#F2F2F2']))
  })
}

test('standalone marks are square and retain the two off-path nodes', () => {
  for (const name of ['graphn-mark.svg', 'graphn-mark-dark.svg']) {
    const svg = asset(`brand/${name}`).toString()
    assert.match(svg, /viewBox="0 0 127 127"/)
    assert.equal((svg.match(/<circle\b/g) ?? []).length, 6)
  }
})

test('favicon uses the full graph mark on a charcoal tile', () => {
  const svg = asset('favicon.svg').toString()
  assert.match(svg, /rx="22"/)
  assert.match(svg, /stroke-width="6\.5"/)
  assert.match(svg, /stroke-width="4\.33"/)
  assert.equal((svg.match(/<circle\b/g) ?? []).length, 6)
  assert.deepEqual(new Set(svg.match(/#[0-9A-F]{6}/g)), new Set(['#333333', '#171717', '#7DD3FC', '#727272']))
})

test('favicon.ico bundles 16, 32, and 48 px PNGs', () => {
  const ico = asset('favicon.ico')
  assert.equal(ico.readUInt16LE(0), 0)
  assert.equal(ico.readUInt16LE(2), 1)
  assert.equal(ico.readUInt16LE(4), 3)
  const sizes = Array.from({ length: 3 }, (_, index) => ico[6 + index * 16])
  assert.deepEqual(sizes, [16, 32, 48])
  for (let index = 0; index < 3; index++) {
    const offset = ico.readUInt32LE(6 + index * 16 + 12)
    assert.equal(ico.subarray(offset, offset + 8).toString('hex'), '89504e470d0a1a0a')
  }
})

test('PNG exports have exact dimensions and an alpha channel', () => {
  const expected: [string, number, number][] = [
    ['favicon-16.png', 16, 16], ['favicon-32.png', 32, 32], ['apple-touch-icon.png', 180, 180],
    ...['light', 'dark'].flatMap((theme): [string, number, number][] => [
      [`brand/graphn-logo-${theme}.png`, 381, 98],
      [`brand/graphn-logo-${theme}@2x.png`, 762, 196],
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
