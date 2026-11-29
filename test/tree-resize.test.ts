import assert from 'node:assert/strict'
import test from 'node:test'
import { resizePanel } from '../src/algorithms/mst/panel-size.ts'

test('the tree grows left and down from its fixed top-right corner', () => {
  const start = { width: 180, height: 200 }
  const bounds = { width: 560, height: 400 }
  assert.deepEqual(resizePanel(start, { width: -45, height: 25 }, bounds, 'corner', 'tree'), { width: 225, height: 225 })
  assert.deepEqual(resizePanel(start, { width: -45, height: 25 }, bounds, 'left', 'tree'), { width: 225, height: 200 })
  assert.deepEqual(resizePanel(start, { width: -45, height: 25 }, bounds, 'bottom', 'tree'), { width: 180, height: 225 })
})

test('the tree fits the available space on small screens', () => {
  assert.deepEqual(resizePanel({ width: 180, height: 180 }, { width: -500, height: 500 }, { width: 300, height: 125 }, 'corner', 'tree'), { width: 300, height: 125 })
  assert.deepEqual(resizePanel({ width: 180, height: 180 }, { width: 500, height: -500 }, { width: 300, height: 200 }, 'corner', 'tree'), { width: 132, height: 150 })
})
