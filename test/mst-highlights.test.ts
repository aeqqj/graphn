import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isMstEdgeLabeled, mstEdgeColor, type MstHighlights } from '../src/graph/rendering/mst-highlights.ts'

test('the canvases share MST edge colors and show candidate and rejection weights with weights off', () => {
  const highlights: MstHighlights = {
    acceptedEdgeIds: new Set(['ef', 'cd']),
    candidateEdgeId: 'bc',
    rejectedEdgeId: 'ab',
    startNodeId: null,
    pathEdgeIds: new Set(['cd']),
  }

  const presentation = (id: string) => [mstEdgeColor(highlights, id), isMstEdgeLabeled(highlights, id)]
  assert.deepEqual(presentation('bc'), ['#f3be7c', true])
  assert.deepEqual(presentation('cd'), ['#7e98e8', true])
  assert.deepEqual(presentation('ef'), ['#b4d4cf', false])
  assert.deepEqual(presentation('ab'), ['#d8647e', true])
  assert.deepEqual(presentation('ac'), [undefined, false])
  assert.equal(mstEdgeColor(undefined, 'bc'), undefined)
  assert.equal(isMstEdgeLabeled(undefined, 'bc'), false)
  assert.equal(isMstEdgeLabeled({ ...highlights, showEdgeWeights: true }, 'ac'), true)
})
