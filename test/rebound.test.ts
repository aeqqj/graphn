import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRebound, reboundPosition, REBOUND_DURATION_MS } from '../src/rebound.ts'

test('release has one forward overshoot and a smaller recoil before returning exactly', () => {
  const target = { x: 42.25, y: 100.5 }
  const rebound = createRebound(target, { x: 3, y: 4 }, 100, 1, 20)!
  assert.deepEqual(reboundPosition(rebound, 20), target)
  const forward = reboundPosition(rebound, 75)
  const recoil = reboundPosition(rebound, 210)
  assert.ok(forward.x > target.x + 5 && forward.y > target.y + 5)
  assert.ok(recoil.x < target.x && recoil.y < target.y)
  assert.ok(Math.hypot(recoil.x - target.x, recoil.y - target.y) < 3)
  assert.deepEqual(reboundPosition(rebound, 20 + REBOUND_DURATION_MS), target)
  assert.deepEqual(reboundPosition(rebound, 1020), target)
})

test('overshoot is capped in screen pixels at both zoom extremes', () => {
  const target = { x: 60.125, y: -15.5 }
  for (const zoom of [0.35, 2.4]) {
    const rebound = createRebound(target, { x: 800, y: -650 }, 1000, zoom, 0)!
    let peak = 0
    for (let t = 0; t <= REBOUND_DURATION_MS; t += 1) {
      const point = reboundPosition(rebound, t)
      peak = Math.max(peak, Math.hypot(point.x - target.x, point.y - target.y) * zoom)
    }
    assert.ok(peak > 8 && peak <= 13)
  }
  assert.equal(createRebound(target, { x: 0, y: 0 }, 0, 1, 0), null)
})
