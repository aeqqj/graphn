import assert from 'node:assert/strict'
import { test } from 'node:test'
import { edgeWeightFont, nodeLabelFont, type CanvasFonts } from '../src/graph/rendering/canvas-fonts.ts'

const fonts: CanvasFonts = { text: 'sans-serif', numbers: 'monospace', nodeLabelScale: 1, edgeWeightScale: 1 }

test('canvas fonts retain the default size and scale node labels and edge weights independently', () => {
  assert.equal(nodeLabelFont(fonts), '500 11px sans-serif')
  assert.equal(edgeWeightFont(fonts), '400 11px monospace')

  const largeNodes = { ...fonts, nodeLabelScale: 1.75 }
  assert.equal(nodeLabelFont(largeNodes, 2, true), '700 9.625px sans-serif')
  assert.equal(edgeWeightFont(largeNodes, 2), '400 5.5px monospace')

  const smallWeights = { ...fonts, edgeWeightScale: 0.75 }
  assert.equal(nodeLabelFont(smallWeights, 2), '500 5.5px sans-serif')
  assert.equal(edgeWeightFont(smallWeights, 2), '400 4.125px monospace')
})
