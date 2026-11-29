import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isAlgorithmEdgeLabeled, algorithmEdgeColor, type AlgorithmHighlights } from '../src/graph/rendering/algorithm-highlights.ts'

test('the canvases share MST edge colors and show candidate and rejection weights with weights off', () => {
  const highlights: AlgorithmHighlights = {
    acceptedEdgeIds: new Set(['ef']),
    candidateEdgeId: 'bc',
    rejectedEdgeId: 'ab',
    startNodeId: null,
  }

  const presentation = (id: string) => [algorithmEdgeColor(highlights, id), isAlgorithmEdgeLabeled(highlights, id)]
  assert.deepEqual(presentation('bc'), ['#f3be7c', true])
  assert.deepEqual(presentation('ef'), ['#34d399', false])
  assert.deepEqual(presentation('ab'), ['#fb2c36', true])
  assert.deepEqual(presentation('ac'), [undefined, false])
  assert.equal(algorithmEdgeColor(undefined, 'bc'), undefined)
  assert.equal(isAlgorithmEdgeLabeled(undefined, 'bc'), false)
})
