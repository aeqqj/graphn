import assert from 'node:assert/strict'
import test from 'node:test'
import { resizeTree } from '../src/algorithms/mst/panel-size.ts'

test('tree resize stays square and follows the bottom-right handle', () => {
  assert.deepEqual(resizeTree({ width: 180, height: 180 }, { width: 40, height: 10 }, { width: 400, height: 300 }), { width: 220, height: 220 })
  assert.deepEqual(resizeTree({ width: 180, height: 180 }, { width: 0, height: -20 }, { width: 400, height: 300 }), { width: 160, height: 160 })
})

test('tree resize stays within the dock and mobile height limits', () => {
  assert.deepEqual(resizeTree({ width: 180, height: 180 }, { width: 500, height: 500 }, { width: 300, height: 125 }), { width: 125, height: 125 })
  assert.deepEqual(resizeTree({ width: 180, height: 180 }, { width: -500, height: -500 }, { width: 300, height: 200 }), { width: 96, height: 96 })
})
