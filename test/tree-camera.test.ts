import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fitTreeCamera } from '../src/algorithms/mst/tree-camera.ts'

const bounds = { x: [-90, 90] as [number, number], y: [-60, 60] as [number, number] }

test('a tree grows to use the larger preview after a mobile-to-desktop resize', () => {
  const phone = fitTreeCamera(bounds, 170, 170)!
  const desktop = fitTreeCamera(bounds, 374, 374)!
  assert.ok(desktop.zoom > phone.zoom * 2)
  assert.ok(180 * desktop.zoom >= 374 * 0.8)
  assert.equal(desktop.x, 0)
  assert.equal(desktop.y, 0)
})

test('a smaller preview fits the tree with space for nodes and labels', () => {
  const camera = fitTreeCamera(bounds, 126, 126)!
  assert.ok(180 * camera.zoom < 126)
  assert.ok(120 * camera.zoom < 126)
})

test('the camera centers on the actual tree instead of the world origin', () => {
  const camera = fitTreeCamera({ x: [100, 300], y: [-200, -100] }, 280, 280)!
  assert.equal(camera.x, 200)
  assert.equal(camera.y, -150)
})

test('a root or horizontal edge never produces infinite camera values', () => {
  for (const graph of [{ x: [0, 0], y: [0, 0] }, { x: [-50, 50], y: [0, 0] }]) {
    const camera = fitTreeCamera(graph as typeof bounds, 280, 280)!
    assert.ok(Object.values(camera).every(Number.isFinite))
    assert.ok(camera.zoom <= 2.4)
  }
})

test('rectangular previews constrain zoom by the limiting dimension', () => {
  const camera = fitTreeCamera(bounds, 300, 100)!
  assert.ok(180 * camera.zoom <= 260)
  assert.ok(120 * camera.zoom <= 60)
})

test('empty, hidden and invalid previews do not change the camera', () => {
  assert.equal(fitTreeCamera(null, 280, 280), null)
  assert.equal(fitTreeCamera(bounds, 0, 280), null)
  assert.equal(fitTreeCamera(bounds, 280, 0), null)
  assert.equal(fitTreeCamera({ x: [NaN, 1], y: [0, 1] }, 280, 280), null)
})
