import { useEffect, useMemo, useState } from 'react'
import type { GraphModel } from '../../graph/model/graph'
import type { MstHighlights } from '../../graph/rendering/mst-highlights'
import { buildMstTimeline, type MstAlgorithm } from './mst'
import { buildMstPlayback } from './mst-playback'

export type AlgorithmChoice = MstAlgorithm | 'explore'

export function useMstSession(graph: GraphModel, playbackSpeed: number) {
  const [algorithm, setAlgorithm] = useState<AlgorithmChoice>('explore')
  const [startNodeId, setStartNodeId] = useState<string | null>(null)
  const [mstIndex, setMstIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [previewRun, setPreviewRun] = useState(0)
  const moveMst = (index: number) => { setPlaying(false); setMstIndex(index) }
  const restartMst = () => { moveMst(0); setPreviewRun((run) => run + 1) }
  const changeStart = (id: string | null) => { restartMst(); setStartNodeId(id) }
  const changeAlgorithm = (next: AlgorithmChoice) => {
    changeStart(null)
    setAlgorithm(next)
  }
  const togglePlaying = () => setPlaying((value) => !value)
  const frames = useMemo(() => algorithm !== 'explore' && graph.nodes.length ? buildMstTimeline(graph, algorithm, startNodeId ?? undefined) : [],
    [graph, algorithm, startNodeId])
  const playback = useMemo(() => buildMstPlayback(frames), [frames])
  const lastIndex = playback.length - 1
  const { frameIndex, primComparison } = playback[mstIndex] ?? { frameIndex: 0 }
  const frame = frames[frameIndex]
  const nextStep = playback[mstIndex + 1]
  const nextPhase = nextStep && frames[nextStep.frameIndex]?.phase
  let forwardLabel = 'Step'
  if (algorithm === 'prim') {
    if (nextStep?.primComparison) forwardLabel = 'Next'
    else if (nextPhase === 'consider') forwardLabel = 'Next'
    else if (nextPhase === 'start-component') forwardLabel = 'Next component'
    else if (nextPhase === 'accept') forwardLabel = 'Add edge'
    else if (nextPhase === 'done') forwardLabel = 'Finish'
  }
  const candidateId = frame?.phase === 'consider' ? primComparison?.edgeId ?? frame.edgeId : null
  const mstHighlights = useMemo<MstHighlights | undefined>(() => frame && ({
    acceptedEdgeIds: new Set(frame.acceptedEdgeIds),
    candidateEdgeId: candidateId,
    rejectedEdgeId: frame.phase === 'reject' ? frame.edgeId : null,
    startNodeId,
  }), [frame, candidateId, startNodeId])

  useEffect(() => {
    if (!playing || mstIndex >= lastIndex) return
    const delay = primComparison ? 120
      : frame?.phase === 'consider' ? (frame.primComparisons?.length ? 250 : 650)
      : frame?.phase === 'reject' ? 350 : 500
    const timer = window.setTimeout(() => {
      setMstIndex(mstIndex + 1)
      if (mstIndex + 1 === lastIndex) setPlaying(false)
    }, delay / playbackSpeed)
    return () => window.clearTimeout(timer)
  }, [playing, mstIndex, lastIndex, frame, primComparison, playbackSpeed])

  return {
    algorithm, startNodeId, frames, frameIndex, playing, previewRun, primComparison, mstHighlights,
    mstIndex, lastIndex, forwardLabel, moveMst, togglePlaying, restartMst, changeStart, changeAlgorithm,
  }
}
