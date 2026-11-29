import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConnectionHold } from '../src/graph/editor/connection-hold.ts'

test('a stationary press must last two seconds before it arms', () => {
  const hold = createConnectionHold(100, 20, 30)
  assert.equal(hold.progress(2099) < 1, true)
  assert.equal(hold.progress(2100), 1)
})

test('moving and returning to the start does not restart a canceled hold', () => {
  const hold = createConnectionHold(0, 20, 30)
  hold.move(25, 30)
  hold.move(20, 30)
  assert.equal(hold.progress(5000), null)
})

test('releasing early or beginning a native drag cancels the hold', () => {
  const hold = createConnectionHold(0, 20, 30)
  hold.cancel()
  assert.equal(hold.progress(5000), null)
})
