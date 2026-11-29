import { useMemo } from 'react'
import type { GraphModel, GraphNode } from '../graph/model/graph'
import { algorithmLabels } from './algorithm-modes'
import type { FloydWarshallFrame, GraphAlgorithm, SearchFrame } from './graph-algorithms'
import type { Playback } from './use-playback'
import { SimulationPanel } from './SimulationPanel'
import './algorithm-inspector.css'

type Props = {
  algorithm: GraphAlgorithm
  graph: GraphModel
  playback: Playback
  error?: string
  searchFrame?: SearchFrame
  matrixFrame?: FloydWarshallFrame
  previousMatrix?: FloydWarshallFrame['distances']
}

const descriptions: Record<GraphAlgorithm, string> = {
  bfs: 'Visit neighbors level by level. Edge weights are ignored.',
  dfs: 'Follow each branch before backtracking. Edge weights are ignored.',
  dijkstra: 'Find the lowest total weight from the start node to every reachable node.',
  'floyd-warshall': 'Find the lowest total weight between every pair of nodes.',
}

function formatDistance(distance: number) {
  if (distance === Infinity) return '∞'
  if (distance === -Infinity) return '−∞'
  return String(distance)
}

function NodeList({ label, ids, name }: { label: string; ids: readonly string[]; name: (id: string) => string }) {
  return (
    <div className="algorithm-node-list">
      <h3>{label}</h3>
      {ids.length ? <ol>{ids.map((id) => <li key={id}>{name(id)}</li>)}</ol> : <p>Empty</p>}
    </div>
  )
}

function DistanceTable({ nodes, frame, name }: { nodes: GraphNode[]; frame: SearchFrame; name: (id: string) => string }) {
  const settled = new Set(frame.visited)
  return (
    <table className="graph-matrix algorithm-distance-table">
      <caption className="sr-only">Distances from the start node</caption>
      <thead><tr><th scope="col">Node</th><th scope="col">Distance</th><th scope="col">Via</th><th scope="col">Status</th></tr></thead>
      <tbody>{nodes.map(({ id, label }) => {
        const distance = frame.distances?.get(id)
        const parent = frame.parents.get(id)
        const status = settled.has(id) ? 'Settled' : distance !== undefined ? 'Tentative' : frame.complete ? 'Unreachable' : 'Unreached'
        return <tr key={id} data-active={frame.activeNodeId === id}>
          <th scope="row">{label}</th>
          <td>{formatDistance(distance ?? Infinity)}</td>
          <td>{parent ? name(parent.nodeId) : '—'}</td>
          <td>{status}</td>
        </tr>
      })}</tbody>
    </table>
  )
}

function DistanceMatrix({ nodes, frame, previous }: { nodes: GraphNode[]; frame: FloydWarshallFrame; previous?: FloydWarshallFrame['distances'] }) {
  return (
    <table className="graph-matrix algorithm-distance-table">
      <caption className="sr-only">All-pairs distances. Rows are origins and columns are destinations.</caption>
      <thead><tr><td>From / To</td>{nodes.map(({ id, label }, i) => <th scope="col" data-current={i === frame.through} key={id}>{label}</th>)}</tr></thead>
      <tbody>{frame.distances.map((row, from) => (
        <tr key={nodes[from].id}>
          <th scope="row" data-current={from === frame.through}>{nodes[from].label}</th>
          {row.map((distance, to) => <td key={nodes[to].id} data-current={previous && distance !== previous[from][to]}>
            {formatDistance(distance)}
          </td>)}
        </tr>
      ))}</tbody>
    </table>
  )
}

export function AlgorithmInspector({ algorithm, graph, playback, error, searchFrame, matrixFrame, previousMatrix }: Props) {
  const names = useMemo(() => new Map(graph.nodes.map(({ id, label }) => [id, label])), [graph.nodes])
  const name = (id: string) => names.get(id) ?? id
  const { index, lastIndex, playing } = playback
  const isDijkstra = algorithm === 'dijkstra'
  const isFloydWarshall = algorithm === 'floyd-warshall'
  const through = matrixFrame?.through
  const activeNodeId = searchFrame?.activeNodeId
  const complete = searchFrame?.complete || matrixFrame?.complete

  let step = 'Ready to step'
  if (error) step = 'Negative edge weight'
  else if (!graph.nodes.length) step = 'Add a node to begin'
  else if (!searchFrame && !isFloydWarshall) step = 'Pick a start node'
  else if (matrixFrame?.negativeCycle) step = 'Negative cycle detected'
  else if (complete) step = isFloydWarshall || isDijkstra ? 'Distances complete' : 'Traversal complete'
  else if (through != null) step = `Via ${graph.nodes[through].label}`
  else if (matrixFrame) step = 'Initial distances'
  else if (activeNodeId) step = `${isDijkstra ? 'Settled' : 'Visited'} ${name(activeNodeId)}`

  return (
    <SimulationPanel label={`${algorithmLabels[algorithm]} results`} contentKey={algorithm}>
      <div className="algorithm-inspector-heading">
        <h2>{algorithmLabels[algorithm]}</h2>
        {lastIndex >= 0 && <span className="algorithm-step-count">{index} / {lastIndex} steps</span>}
      </div>
      <div className="algorithm-summary" aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
        <h3 data-warning={!!error || matrixFrame?.negativeCycle}>{step}</h3>
        {error ? <p>{error}</p> : <>
          {index === 0 && <p>{descriptions[algorithm]}</p>}
          {searchFrame && <p>{searchFrame.visited.length} of {graph.nodes.length} {isDijkstra ? 'settled' : 'visited'}</p>}
          {through != null && matrixFrame && <p>{matrixFrame.updates} {matrixFrame.updates === 1 ? 'distance' : 'distances'} improved</p>}
          {matrixFrame?.negativeCycle && <p>Pairs that can pass through a negative cycle are marked −∞.</p>}
        </>}
      </div>
      {searchFrame && !isDijkstra && <div className="algorithm-traversal-results">
        <NodeList label="Visit order" ids={searchFrame.visited} name={name} />
        <NodeList label={algorithm === 'dfs' ? 'Stack' : 'Queue'} ids={searchFrame.frontier} name={name} />
      </div>}
      {matrixFrame && <DistanceMatrix nodes={graph.nodes} frame={matrixFrame} previous={previousMatrix} />}
      {isDijkstra && searchFrame && <DistanceTable nodes={graph.nodes} frame={searchFrame} name={name} />}
    </SimulationPanel>
  )
}
