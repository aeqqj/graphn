import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHoverTransition } from '../src/graph/rendering/graph-animation.ts'
import { EDGE_COLOR, HOVER_COLOR, mixHexColors } from '../src/graph/graph-colors.ts'

test('hover colors ease in and out, reverse from the current blend, and skip reduced motion', (t) => {
  const motion = Object.assign(new EventTarget(), { matches: false })
  const frames = new Map<number, FrameRequestCallback>()
  let nextFrameId = 0
  let now = 0
  t.mock.method(performance, 'now', () => now)
  const browser = {
    window: { matchMedia: () => motion },
    requestAnimationFrame: (callback: FrameRequestCallback) => {
      frames.set(++nextFrameId, callback)
      return nextFrameId
    },
    cancelAnimationFrame: (id: number) => frames.delete(id),
  }
  for (const [key, value] of Object.entries(browser)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  const advance = (ms: number) => {
    now += ms
    for (const [id, callback] of [...frames]) {
      if (frames.delete(id)) callback(now)
    }
  }

  const colors = new Map<string, string>()
  const hover = createHoverTransition<string>((id, amount) => colors.set(id, mixHexColors(EDGE_COLOR, HOVER_COLOR, amount)))
  hover.set('ab')
  assert.equal(colors.get('ab'), EDGE_COLOR)
  advance(70)
  assert.equal(hover.get('ab'), 0.75)
  assert.equal(colors.get('ab'), 'rgb(181, 131, 131)')

  hover.set('bc')
  assert.equal(hover.get('ab'), 0.75)
  advance(70)
  assert.equal(hover.get('ab'), 0.1875)
  assert.equal(hover.get('bc'), 0.75)
  hover.set('ab')
  assert.equal(hover.get('ab'), 0.1875)
  advance(140)
  assert.equal(colors.get('ab'), HOVER_COLOR)
  assert.equal(colors.get('bc'), EDGE_COLOR)
  assert.equal(frames.size, 0)

  hover.set(null)
  advance(70)
  assert.equal(hover.get('ab'), 0.25)
  motion.matches = true
  motion.dispatchEvent(new Event('change'))
  assert.equal(colors.get('ab'), EDGE_COLOR)
  assert.equal(frames.size, 0)
  hover.set('bc')
  assert.equal(colors.get('bc'), HOVER_COLOR)
  hover.set(null)
  assert.equal(colors.get('bc'), EDGE_COLOR)
  assert.equal(frames.size, 0)

  motion.matches = false
  hover.set('ab')
  hover.dispose()
  assert.equal(hover.get('ab'), 0)
  assert.equal(frames.size, 0)
})
