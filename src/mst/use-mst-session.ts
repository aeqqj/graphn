import { useEffect, useMemo, useState } from 'react'
import { buildDijkstraTimeline, hasNegativeWeights } from '../dijkstra/dijkstra'
import { buildEdgeLookup, buildFloydWarshallTimeline, reconstructFloydPath } from '../floyd-warshall/floyd-warshall'
import type { GraphModel } from '../graph/model/graph'
import type { MstHighlights } from '../graph/rendering/mst-highlights'
import { buildMstTimeline, type MstAlgorithm } from './mst'
import { buildMstPlayback } from './mst-playback'

export type AlgorithmChoice = MstAlgorithm | 'dijkstra' | 'floyd-warshall' | 'explore'

export function useMstSession(graph: GraphModel, playbackSpeed: number) {
  const [algorithm, setAlgorithm] = useState<AlgorithmChoice>('explore')
  const [startNodeId, setStartNodeId] = useState<string | null>(null)
  const [goalNodeId, setGoalNodeId] = useState<string | null>(null)
  const [mstIndex, setMstIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [previewRun, setPreviewRun] = useState(0)
  const moveMst = (index: number) => { setPlaying(false); setMstIndex(index) }
  const restartMst = () => { moveMst(0); setPreviewRun((run) => run + 1) }
  const changeStart = (id: string | null) => { restartMst(); setStartNodeId(id) }
  const changeGoal = (id: string | null) => { restartMst(); setGoalNodeId(id) }
  const changeAlgorithm = (next: AlgorithmChoice) => {
    changeStart(null)
    setGoalNodeId(null)
    setAlgorithm(next)
  }
  const togglePlaying = () => setPlaying((value) => !value)

  const isDijkstra = algorithm === 'dijkstra'
  const isFloyd = algorithm === 'floyd-warshall'
  const negativeWeights = useMemo(() => isDijkstra && hasNegativeWeights(graph), [isDijkstra, graph])
  const frames = useMemo(() => (algorithm === 'kruskal' || algorithm === 'prim') && graph.nodes.length
    ? buildMstTimeline(graph, algorithm, startNodeId ?? undefined) : [],
    [graph, algorithm, startNodeId])
  const dijkstraFrames = useMemo(() => isDijkstra && graph.nodes.length
    ? buildDijkstraTimeline(graph, startNodeId ?? undefined, goalNodeId ?? undefined) : [],
    [graph, isDijkstra, startNodeId, goalNodeId])
  const floydFrames = useMemo(() => isFloyd && graph.nodes.length
    ? buildFloydWarshallTimeline(graph) : [],
    [graph, isFloyd])
  const floydEdgeLookup = useMemo(() => isFloyd ? buildEdgeLookup(graph) : null, [graph, isFloyd])
  const playback = useMemo(() => buildMstPlayback(frames), [frames])
  const lastIndex = isFloyd ? floydFrames.length - 1 : isDijkstra ? dijkstraFrames.length - 1 : playback.length - 1
  const { frameIndex, primComparison } = playback[mstIndex] ?? { frameIndex: 0 }
  const frame = frames[frameIndex]
  const dijkstraFrame = dijkstraFrames[mstIndex]
  const floydFrame = floydFrames[mstIndex]
  const nextStep = playback[mstIndex + 1]
  const nextPhase = nextStep && frames[nextStep.frameIndex]?.phase
  const nextDijkstraPhase = dijkstraFrames[mstIndex + 1]?.phase
  const nextFloydPhase = floydFrames[mstIndex + 1]?.phase
  let forwardLabel = 'Step'
  if (algorithm === 'prim') {
    if (nextStep?.primComparison) forwardLabel = 'Next'
    else if (nextPhase === 'consider') forwardLabel = 'Next'
    else if (nextPhase === 'start-component') forwardLabel = 'Next component'
    else if (nextPhase === 'accept') forwardLabel = 'Add edge'
    else if (nextPhase === 'done') forwardLabel = 'Finish'
  } else if (isDijkstra) {
    if (nextDijkstraPhase === 'select') forwardLabel = 'Settle node'
    else if (nextDijkstraPhase === 'relax') forwardLabel = 'Relax edge'
    else if (nextDijkstraPhase === 'done') forwardLabel = 'Finish'
  } else if (isFloyd) {
    if (nextFloydPhase === 'pivot') forwardLabel = 'Next pivot'
    else if (nextFloydPhase === 'relax') forwardLabel = 'Update pair'
    else if (nextFloydPhase === 'done') forwardLabel = 'Finish'
  }
  const candidateId = frame?.phase === 'consider' ? primComparison?.edgeId ?? frame.edgeId : null
  const mstHighlights = useMemo<MstHighlights | undefined>(() => {
    if (isFloyd) {
      if (!floydFrame) return undefined
      if (floydFrame.phase === 'relax') {
        return {
          acceptedEdgeIds: new Set<string>(),
          candidateEdgeId: null,
          rejectedEdgeId: null,
          startNodeId: floydFrame.sourceNodeId,
          goalNodeId: floydFrame.targetNodeId,
          currentNodeId: floydFrame.pivotNodeId,
          pathEdgeIds: floydFrame.viaPathEdgeIds.length ? new Set(floydFrame.viaPathEdgeIds) : undefined,
        }
      }
      const inspected = startNodeId !== null && goalNodeId !== null && floydEdgeLookup
        ? reconstructFloydPath(floydFrame, floydEdgeLookup, startNodeId, goalNodeId)
        : null
      return {
        acceptedEdgeIds: new Set<string>(),
        candidateEdgeId: null,
        rejectedEdgeId: null,
        startNodeId,
        goalNodeId,
        currentNodeId: floydFrame.pivotNodeId,
        pathEdgeIds: inspected?.edgeIds.length ? new Set(inspected.edgeIds) : undefined,
      }
    }
    if (isDijkstra) {
      if (!dijkstraFrame) return undefined
      return {
        acceptedEdgeIds: new Set(dijkstraFrame.settledEdgeIds),
        candidateEdgeId: dijkstraFrame.phase === 'relax' && dijkstraFrame.improved ? dijkstraFrame.edgeId : null,
        rejectedEdgeId: dijkstraFrame.phase === 'relax' && !dijkstraFrame.improved ? dijkstraFrame.edgeId : null,
        startNodeId,
        goalNodeId,
        currentNodeId: dijkstraFrame.currentNodeId,
        pathEdgeIds: dijkstraFrame.shortestPathEdgeIds.length ? new Set(dijkstraFrame.shortestPathEdgeIds) : undefined,
        settledNodeIds: new Set(dijkstraFrame.settledNodeIds),
        nodeDistances: dijkstraFrame.distances,
      }
    }
    return frame && {
      acceptedEdgeIds: new Set(frame.acceptedEdgeIds),
      candidateEdgeId: candidateId,
      rejectedEdgeId: frame.phase === 'reject' ? frame.edgeId : null,
      startNodeId,
    }
  }, [isFloyd, floydFrame, floydEdgeLookup, isDijkstra, dijkstraFrame, frame, candidateId, startNodeId, goalNodeId])

  useEffect(() => {
    if (!playing || mstIndex >= lastIndex) return
    const delay = isFloyd
      ? (floydFrame?.phase === 'relax' ? 420 : floydFrame?.phase === 'pivot' ? 520 : 450)
      : isDijkstra
      ? (dijkstraFrame?.phase === 'relax' ? (dijkstraFrame.improved ? 500 : 320) : dijkstraFrame?.phase === 'select' ? 600 : 450)
      : primComparison ? 120
      : frame?.phase === 'consider' ? (frame.primComparisons?.length ? 250 : 650)
      : frame?.phase === 'reject' ? 350 : 500
    const timer = window.setTimeout(() => {
      setMstIndex(mstIndex + 1)
      if (mstIndex + 1 === lastIndex) setPlaying(false)
    }, delay / playbackSpeed)
    return () => window.clearTimeout(timer)
  }, [playing, mstIndex, lastIndex, isFloyd, floydFrame, isDijkstra, dijkstraFrame, frame, primComparison, playbackSpeed])

  return {
    algorithm, startNodeId, goalNodeId, frames, dijkstraFrames, floydFrames, negativeWeights,
    frameIndex, playing, previewRun, primComparison, mstHighlights,
    mstIndex, lastIndex, forwardLabel, moveMst, togglePlaying, restartMst,
    changeStart, changeGoal, setStartNodeId, setGoalNodeId, changeAlgorithm,
  }
}
