import type { GraphModel } from '../../graph/model/graph.ts'
import { buildAdjacency } from '../adjacency.ts'
import type { SearchFrame, SearchParent } from '../graph-algorithms.ts'

export type PaperNode = { nodeId: string; parent: number | null; distance: number }

type DijkstraStep =
  | { kind: 'source' | 'initialize' | 'settle' | 'complete' }
  | { kind: 'compare'; target: string; edgeId: string; weight: number; base: number; previous: number; candidate: number }

export type DijkstraPaperFrame = SearchFrame & {
  distances: ReadonlyMap<string, number>
  paperNodes: readonly PaperNode[]
  step: DijkstraStep
}

export function isDijkstraPaperFrame(frame: SearchFrame | undefined): frame is DijkstraPaperFrame {
  return frame !== undefined && 'paperNodes' in frame
}

export function buildDijkstraPaperTimeline(graph: GraphModel, start: string | null) {
  const frames: DijkstraPaperFrame[] = []
  if (graph.edges.some(({ weight }) => weight < 0)) {
    return { frames, error: 'Dijkstra requires nonnegative edge weights. Edit the weights or switch algorithms.' }
  }
  if (start === null || !graph.nodes.some(({ id }) => id === start)) return { frames }

  const adjacency = buildAdjacency(graph)
  const parents = new Map<string, SearchParent>()
  const visited = new Set([start])
  const distances = new Map([[start, 0]])
  const frontier: string[] = []
  let paperNodes: readonly PaperNode[] = [{ nodeId: start, parent: null, distance: 0 }]
  const latest = new Map([[start, 0]])
  const cost = (id: string) => distances.get(id)!

  function snapshot(activeNodeId: string | null, step: DijkstraStep) {
    frames.push({ activeNodeId, visited: [...visited], frontier: [...frontier].sort((a, b) => cost(a) - cost(b)),
      parents: new Map(parents), distances: new Map(distances), paperNodes, step, complete: step.kind === 'complete' })
  }

  snapshot(start, { kind: 'source' })
  for (const { nodeId, edgeId, weight } of adjacency.get(start)!) {
    if (visited.has(nodeId) || weight >= (distances.get(nodeId) ?? Infinity)) continue
    if (!distances.has(nodeId)) frontier.push(nodeId)
    distances.set(nodeId, weight)
    parents.set(nodeId, { nodeId: start, edgeId })
  }
  paperNodes = [...paperNodes, ...graph.nodes.filter(({ id }) => id !== start).map(({ id }) => (
    { nodeId: id, parent: 0, distance: distances.get(id) ?? Infinity }
  ))]
  paperNodes.forEach(({ nodeId }, index) => latest.set(nodeId, index))
  snapshot(start, { kind: 'initialize' })

  while (frontier.length) {
    frontier.sort((a, b) => cost(a) - cost(b))
    const id = frontier.shift()!
    visited.add(id)
    snapshot(id, { kind: 'settle' })
    for (const { nodeId, edgeId, weight } of adjacency.get(id)!) {
      if (visited.has(nodeId)) continue
      const previous = distances.get(nodeId) ?? Infinity
      const base = cost(id)
      const candidate = base + weight
      if (candidate < previous) {
        if (previous === Infinity) frontier.push(nodeId)
        distances.set(nodeId, candidate)
        parents.set(nodeId, { nodeId: id, edgeId })
        // Link to the exact estimate that settled this node, not its earlier copies.
        latest.set(nodeId, paperNodes.length)
        paperNodes = [...paperNodes, { nodeId, parent: latest.get(id)!, distance: candidate }]
      }
      snapshot(id, { kind: 'compare', target: nodeId, edgeId, weight, base, previous, candidate })
    }
  }
  snapshot(null, { kind: 'complete' })
  return { frames }
}
