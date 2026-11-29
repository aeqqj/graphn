import { useMemo, useState } from 'react'
import type { GraphModel } from '../../graph/model/graph'
import type { AlgorithmHighlights } from '../../graph/rendering/algorithm-highlights'
import { buildMstTimeline, type MstAlgorithm } from './mst'
import { buildMstPlayback } from './mst-playback'
import { usePlayback } from '../use-playback'

export function useMstSession(graph: GraphModel, playbackSpeed: number, algorithm: MstAlgorithm | null, startNodeId: string | null) {
  const [previewRun, setPreviewRun] = useState(0)
  const frames = useMemo(() => algorithm && graph.nodes.length ? buildMstTimeline(graph, algorithm, startNodeId ?? undefined) : [],
    [graph, algorithm, startNodeId])
  const steps = useMemo(() => buildMstPlayback(frames), [frames])
  const playback = usePlayback(steps.length - 1, playbackSpeed, (index) => {
    const step = steps[index]
    const frame = step && frames[step.frameIndex]
    if (step?.primComparison) return 120
    if (frame?.phase === 'consider') return frame.primComparisons?.length ? 250 : 650
    return frame?.phase === 'reject' ? 350 : 500
  })
  const restart = () => { playback.restart(); setPreviewRun((run) => run + 1) }
  const { frameIndex, primComparison } = steps[playback.index] ?? { frameIndex: 0 }
  const frame = frames[frameIndex]
  const nextStep = steps[playback.index + 1]
  const nextPhase = nextStep && frames[nextStep.frameIndex]?.phase
  let forwardLabel = algorithm === 'prim' ? 'Next' : 'Step'
  if (algorithm === 'prim') {
    if (nextPhase === 'start-component') forwardLabel = 'Next component'
    else if (nextPhase === 'done') forwardLabel = 'Finish'
  }
  const candidateId = frame?.phase === 'consider' ? primComparison?.edgeId ?? frame.edgeId : null
  const algorithmHighlights = useMemo<AlgorithmHighlights | undefined>(() => frame && ({
    acceptedEdgeIds: new Set(frame.acceptedEdgeIds),
    candidateEdgeId: candidateId,
    rejectedEdgeId: frame.phase === 'reject' ? frame.edgeId : null,
    startNodeId,
  }), [frame, candidateId, startNodeId])

  return {
    frames, frameIndex, previewRun, primComparison, algorithmHighlights, forwardLabel,
    playback: { ...playback, restart },
  }
}
