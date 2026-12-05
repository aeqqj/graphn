import { useMemo } from 'react'
import type { GraphModel, GraphNode } from '../graph/model/graph'
import { algorithmLabels } from './algorithm-modes'
import { isDijkstraPaperFrame } from './dijkstra-paper/dijkstra-paper'
import { describeDijkstraPaperStep, DijkstraPaperDetails } from './dijkstra-paper/DijkstraPaperDetails'
import { DijkstraDetails } from './dijkstra/DijkstraDetails'
import type { FloydWarshallFrame } from './floyd-warshall/floyd-warshall'
import { FloydWarshallExplanation, FloydWarshallMatrix } from './floyd-warshall/FloydWarshallDetails'
import type { GraphAlgorithm, SearchFrame } from './graph-algorithms'
import type { Playback } from './use-playback'
import { SimulationPanel } from './SimulationPanel'

type Props = {
  algorithm: GraphAlgorithm
  graph: GraphModel
  playback: Playback
  error?: string
  searchFrame?: SearchFrame
  matrixFrame?: FloydWarshallFrame
  onRenameNode: (id: string, label: string) => boolean
}

const descriptions: Record<GraphAlgorithm, string> = {
  bfs: 'Visit neighbors level by level. Edge weights are ignored.',
  dfs: 'Follow each branch before backtracking. Edge weights are ignored.',
  dijkstra: 'Find the lowest total weight from the start node to every reachable node.',
  'dijkstra-paper': 'Draw the distance estimates from the source, then branch each time you find a shorter route.',
  'floyd-warshall': 'Find the lowest total weight between every pair of nodes.',
}

function NodeList({ label, ids, name }: { label: string; ids: readonly string[]; name: (id: string) => string }) {
  return (
    <div className="px-[14px] pt-[6px] pb-[12px] text-(length:--ui-text) text-(color:--text)">
      <h3 className="mb-[6px] font-medium">{label}</h3>
      {ids.length ? <ol className="flex flex-wrap gap-x-[8px] gap-y-[5px]">{ids.map((id) => (
        <li key={id} className="inline-flex items-center gap-[8px] wrap-anywhere not-last:after:size-[4px] not-last:after:rotate-45 not-last:after:border-t not-last:after:border-e not-last:after:border-(--subtle)">{name(id)}</li>
      ))}</ol> : <p className="mt-[3px] text-(length:--ui-caption) text-(color:--subtle)">Empty</p>}
    </div>
  )
}

export function AlgorithmInspector({ algorithm, graph, playback, error, searchFrame, matrixFrame, onRenameNode }: Props) {
  const names = useMemo(() => new Map(graph.nodes.map(({ id, label }) => [id, label])), [graph.nodes])
  const name = (id: string) => names.get(id) ?? id
  const { index, lastIndex, playing } = playback
  const isDijkstra = algorithm === 'dijkstra'
  const paperFrame = isDijkstraPaperFrame(searchFrame) ? searchFrame : undefined
  const paperStep = paperFrame && describeDijkstraPaperStep(paperFrame, name)
  const isFloydWarshall = algorithm === 'floyd-warshall'
  const activeNodeId = searchFrame?.activeNodeId
  const complete = searchFrame?.complete || matrixFrame?.complete

  let step = 'Ready to step'
  if (error) step = 'Negative edge weight'
  else if (!graph.nodes.length) step = 'Add a node to begin'
  else if (!searchFrame && !isFloydWarshall) step = 'Pick a start node'
  else if (paperStep) step = paperStep.title
  else if (matrixFrame?.negativeCycle) step = 'Negative cycle detected'
  else if (complete) step = isFloydWarshall || isDijkstra ? 'Distances complete' : 'Traversal complete'
  else if (matrixFrame?.comparison) {
    const { from, to } = matrixFrame.comparison
    step = `Check ${graph.nodes[from].label} → ${graph.nodes[to].label} via ${graph.nodes[matrixFrame.through].label}`
  }
  else if (matrixFrame) step = 'Initial distances'
  else if (activeNodeId) step = `${isDijkstra ? 'Settled' : 'Visited'} ${name(activeNodeId)}`

  return (
    <SimulationPanel label={`${algorithmLabels[algorithm]} results`} contentKey={algorithm}>
      <div className="flex flex-wrap items-center justify-between gap-x-[8px] gap-y-[4px] border-b border-(--divider) bg-(--surface) px-[14px] py-[11px]">
        <h2 className="text-[calc(16px*var(--ui-scale,1))] font-medium text-(color:--text)">{algorithmLabels[algorithm]}</h2>
        {lastIndex >= 0 && <span className="font-[family-name:var(--ui-numbers,monospace)] text-(length:--ui-caption) text-(color:--subtle)">{index} / {lastIndex} steps</span>}
      </div>
      <div className="px-[14px] py-[12px] [&_p]:mt-[3px] [&_p]:text-(length:--ui-caption) [&_p]:text-(color:--subtle)" aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
        <h3 className="wrap-anywhere text-(length:--ui-text) font-medium text-(color:--text) data-[warning=true]:text-(color:--gold)" data-warning={!!error || matrixFrame?.negativeCycle}>{step}</h3>
        {error ? <p>{error}</p> : <>
          {index === 0 && <p>{descriptions[algorithm]}</p>}
          {paperStep ? <p>{paperStep.detail}</p> : searchFrame && <p>{searchFrame.visited.length} of {graph.nodes.length} {isDijkstra ? 'settled' : 'visited'}</p>}
          {matrixFrame && <FloydWarshallExplanation frame={matrixFrame} nodes={graph.nodes} />}
        </>}
      </div>
      {searchFrame && !isDijkstra && !paperFrame && <div>
        <NodeList label="Visit order" ids={searchFrame.visited} name={name} />
        <NodeList label={algorithm === 'dfs' ? 'Stack' : 'Queue'} ids={searchFrame.frontier} name={name} />
      </div>}
      {matrixFrame && <FloydWarshallMatrix nodes={graph.nodes} frame={matrixFrame} />}
      {isDijkstra && searchFrame && <DijkstraDetails nodes={graph.nodes} frame={searchFrame} name={name} onRenameNode={onRenameNode} />}
      {paperFrame && <DijkstraPaperDetails nodes={graph.nodes} frame={paperFrame} name={name} onRenameNode={onRenameNode} />}
    </SimulationPanel>
  )
}
