import assert from 'node:assert/strict'
import test from 'node:test'
import { resizePanel, resizeSplit } from '../src/algorithms/mst/panel-size.ts'

test('top-left resize grows towards the pointer and preserves the anchored corner', () => {
  assert.deepEqual(resizePanel({ width: 400, height: 220 }, { width: -80, height: -40 }, { width: 1000, height: 600 }, 'corner'), { width: 480, height: 260 })
})

test('resize clamps to minimums and available workspace, even on tiny screens', () => {
  assert.deepEqual(resizePanel({ width: 400, height: 220 }, { width: 1000, height: 1000 }, { width: 1000, height: 600 }, 'corner'), { width: 280, height: 150 })
  assert.deepEqual(resizePanel({ width: 400, height: 220 }, { width: -1000, height: -1000 }, { width: 240, height: 100 }, 'corner'), { width: 240, height: 100 })
})

test('edge resize changes only its dimension', () => {
  const start = { width: 400, height: 220 }
  const bounds = { width: 1000, height: 600 }
  assert.deepEqual(resizePanel(start, { width: -50, height: -50 }, bounds, 'top'), { width: 400, height: 270 })
  assert.deepEqual(resizePanel(start, { width: -50, height: -50 }, bounds, 'left'), { width: 450, height: 220 })
})

test('the shared boundary changes the split while reserving space for both panels', () => {
  assert.equal(resizeSplit(300, 60, 600, 150), 0.6)
  assert.equal(resizeSplit(300, -300, 600, 150), 0.25)
  assert.equal(resizeSplit(300, 300, 600, 150), 0.75)
  assert.equal(resizeSplit(120, 60, 240, 150), 0.5)
})
