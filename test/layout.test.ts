import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoGraph } from '../src/graph.ts'
import { createLayout, LAYOUT_STEP, tickLayout } from '../src/layout.ts'

test('opening and reset produce the same legible, stationary layout', () => {
  const layout = createLayout(demoGraph)
  assert.deepEqual(layout, createLayout(demoGraph))
  const nodes = [...layout.values()]
  for (const [i, a] of nodes.entries()) {
    for (const b of nodes.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 50)
  }
  assert.ok(nodes.every((node) => !node.manuallyPlaced && !node.held))
  assert.equal(tickLayout(layout, demoGraph.edges), false)
  assert.deepEqual(layout, createLayout(demoGraph))
})

test('manually placed nodes stay where dropped while neighbors react', () => {
  const layout = createLayout(demoGraph)
  const nodes = [...layout.values()]
  const grabbed = nodes[0]
  grabbed.held = true
  grabbed.x += 160
  grabbed.y += 90
  const { x, y } = grabbed
  const neighbor = nodes[1]
  const neighborStart = { x: neighbor.x, y: neighbor.y }
  for (let step = 0; step < 20; step += 1) tickLayout(layout, demoGraph.edges)
  assert.deepEqual([grabbed.x, grabbed.y], [x, y])
  assert.equal(grabbed.manuallyPlaced, false)

  grabbed.held = false
  grabbed.manuallyPlaced = true
  for (let step = 0; step < 240; step += 1) {
    tickLayout(layout, demoGraph.edges)
    assert.deepEqual([grabbed.x, grabbed.y], [x, y])
  }
  assert.notDeepEqual({ x: neighbor.x, y: neighbor.y }, neighborStart)

  grabbed.x -= 275
  grabbed.y += 117
  for (let step = 0; step < 240; step += 1) tickLayout(layout, demoGraph.edges)
  assert.deepEqual([grabbed.x, grabbed.y], [x - 275, y + 117])
})

test('coincident nodes separate deterministically and extreme drags stay bounded', () => {
  const overlap = () => {
    const layout = createLayout(demoGraph)
    const a = layout.get('a')!
    const b = layout.get('b')!
    a.x = b.x
    a.y = b.y
    b.manuallyPlaced = true
    assert.equal(tickLayout(layout, []), true)
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0)
    return layout
  }
  assert.deepEqual(overlap(), overlap())

  const layout = createLayout(demoGraph)
  const grabbed = layout.get('a')!
  grabbed.x += 10_000
  grabbed.y -= 10_000
  const { x, y } = grabbed
  assert.equal(tickLayout(layout, demoGraph.edges), true)
  const distance = Math.hypot(grabbed.x - x, grabbed.y - y)
  assert.ok(distance > 0 && distance <= 1000.001 * LAYOUT_STEP)
})
