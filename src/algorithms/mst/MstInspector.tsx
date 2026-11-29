import { useMemo, useState } from 'react'
import { SimulationPanel } from '../SimulationPanel'
import { Dropdown } from '../../shared/ui/Dropdown'
import type { CanvasFonts } from '../../graph/rendering/canvas-fonts'
import type { GraphEdge, GraphModel } from '../../graph/model/graph'
import type { MstAlgorithm, MstFrame } from './mst'
import { getMstComparison, type MstComparisonRow } from './mst-comparison'
import { MstTreePreview } from './MstTreePreview'
import type { PanelResizePriority } from './use-panel-resize'

type ComparisonProps = {
  graph: GraphModel
  algorithm: MstAlgorithm
  frames: readonly MstFrame[]
  index: number
  previewRun: number
}

type Props = ComparisonProps & {
  resizePriority: PanelResizePriority
  startNodeId: string | null
  labelFonts: CanvasFonts
  playing: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  primComparison?: NonNullable<MstFrame['primComparisons']>[number]
}

const statusLabels: Record<MstComparisonRow['status'], string> = {
  current: 'Current',
  best: 'Best so far',
  eligible: 'Eligible',
  accepted: 'Accepted',
  rejected: 'Rejected',
  'same-component': 'Cycle',
  'in-tree': 'Inside tree',
  unreached: 'Outside tree',
}

function decisionLabel(algorithm: MstAlgorithm, phase: MstFrame['phase'] | undefined) {
  return phase === 'accept' ? 'Accepted' : phase === 'reject' ? 'Skipped'
    : algorithm === 'prim' ? 'Winner' : 'Considering'
}

export function MstInspector({ graph, algorithm, startNodeId, frames, index, playing, previewRun, primComparison, labelFonts, open, onOpenChange, resizePriority }: Props) {
  const frame = frames[index]
  const phase = frame?.phase
  const labels = useMemo(() => new Map(graph.nodes.map(({ id, label }) => [id, label])), [graph.nodes])
  const current = frame?.edgeId == null ? undefined : graph.edges.find(({ id }) => id === frame.edgeId)
  const checking = primComparison && graph.edges.find(({ id }) => id === primComparison.edgeId)
  const best = primComparison && graph.edges.find(({ id }) => id === primComparison.bestEdgeId)
  const comparisons = frame?.primComparisons
  const nodeLabel = (id: string) => labels.get(id) ?? id
  const edgeLabel = (source: string, target: string) => `${nodeLabel(source)} – ${nodeLabel(target)}`
  const weightedEdgeLabel = ({ source, target, weight }: GraphEdge) => `${nodeLabel(source)}–${nodeLabel(target)}: ${weight}`
  const decision = decisionLabel(algorithm, phase)

  let headline = 'Ready'
  if (!graph.nodes.length) {
    headline = 'Add a node to begin'
  } else if (algorithm === 'prim' && startNodeId === null) {
    headline = 'Choose a start node'
  } else if (primComparison && checking && best && comparisons) {
    headline = `Check ${comparisons.indexOf(primComparison) + 1} of ${comparisons.length} · ${weightedEdgeLabel(checking)} · Best: ${weightedEdgeLabel(best)}`
  } else if (current) {
    headline = algorithm === 'prim' ? `${decision} · ${weightedEdgeLabel(current)}`
      : `${decision} ${edgeLabel(current.source, current.target)} · ${current.weight}${phase === 'reject' ? ' (cycle)' : ''}`
  } else if (phase === 'start-component') {
    const rootId = frame.componentRootIds?.at(-1)
    headline = `New component · start at ${rootId === undefined ? '—' : nodeLabel(rootId)}`
  } else if (phase === 'done') {
    headline = frame.components.length > 1 ? 'Forest complete' : 'Tree complete'
  }

  const visited = frame?.visitedNodeIds.length ?? 0
  const components = frame?.components.length ?? 0
  const merges = frame?.acceptedEdgeIds.length ?? 0
  const showPreview = frame && (merges > 0 || startNodeId !== null || phase === 'done')
  const progress = algorithm === 'prim' ? `${visited} visited · ${graph.nodes.length - visited} unvisited`
    : `${components} ${components === 1 ? 'component' : 'components'} · ${merges} ${merges === 1 ? 'merge' : 'merges'}`

  return (
    <SimulationPanel label="Minimum spanning tree" tree={{ open, onOpenChange }} resizePriority={resizePriority}>
      {showPreview && (
        <div className="mst-tree-frame">
          <MstTreePreview key={previewRun} graph={graph} acceptedIds={frame.acceptedEdgeIds} startNodeId={startNodeId}
            componentRootIds={frame.componentRootIds} includeAllNodes={phase === 'done'} labelFonts={labelFonts} />
        </div>
      )}
      <div className="mst-caption" role="status" aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
        <p className="mst-decision" data-phase={phase}>{headline}</p>
        {frame && <>
          <p className="mst-progress">{progress}</p>
          <p className="mst-weight">Weight <strong>{frame.totalWeight}</strong></p>
        </>}
      </div>
    </SimulationPanel>
  )
}

type DetailsProps = ComparisonProps & {
  primComparison?: Props['primComparison']
  resizePriority: PanelResizePriority
}

const detailViews = ['State', 'Edge comparison', 'Matrix'] as const

export function MstDetails({ graph, algorithm, frames, index, previewRun, primComparison, resizePriority }: DetailsProps) {
  const [view, setView] = useState<(typeof detailViews)[number]>('State')
  const frame = frames[index]

  return (
    <SimulationPanel label={view} contentKey={`${view}:${previewRun}`} resizePriority={resizePriority} controls={
      <Dropdown className="mst-details-view" label="Simulation detail view" value={view} onChange={setView}
        options={detailViews.map((option) => [option, option] as const)} />
    }>
      {view === 'State' && <MstState graph={graph} algorithm={algorithm} frame={frame} />}
      {view === 'Edge comparison' && <EdgeComparison graph={graph} algorithm={algorithm} frames={frames} index={index} primComparison={primComparison} />}
      {view === 'Matrix' && <AdjacencyMatrix graph={graph} currentEdgeId={primComparison?.edgeId ?? frame?.edgeId} />}
    </SimulationPanel>
  )
}

function MstState({ graph, algorithm, frame }: Pick<ComparisonProps, 'graph' | 'algorithm'> & { frame?: MstFrame }) {
  const labels = new Map(graph.nodes.map(({ id, label }) => [id, label]))
  const edges = new Map(graph.edges.map((edge) => [edge.id, edge]))
  const visited = new Set(frame?.visitedNodeIds)
  const nodeLabel = (id: string) => labels.get(id) ?? id
  const nodeList = (ids: readonly string[] = []) => ids.map(nodeLabel).join(', ') || '—'
  const accepted = frame?.acceptedEdgeIds ?? []
  const components = frame?.components ?? []

  return (
    <dl className="mst-state">
      {algorithm === 'prim' ? <>
        <dt>Visited</dt><dd>{nodeList(frame?.visitedNodeIds)}</dd>
        <dt>Frontier</dt><dd>{nodeList(frame?.frontierNodeIds)}</dd>
        <dt>Unvisited</dt><dd>{nodeList(graph.nodes.filter(({ id }) => !visited.has(id)).map(({ id }) => id))}</dd>
      </> : <>
        <dt>Components ({components.length})</dt>
        <dd>{components.length ? <ol>{components.map((component) => (
          <li key={component[0]}>{nodeList(component)}</li>
        ))}</ol> : '—'}</dd>
      </>}
      <dt>Accepted edges ({accepted.length})</dt>
      <dd>{accepted.length ? <ul>{accepted.map((id) => {
        const edge = edges.get(id)
        return edge && <li key={id}>{nodeLabel(edge.source)} – {nodeLabel(edge.target)}: <span className="mst-edge-weight">{edge.weight}</span></li>
      })}</ul> : '—'}</dd>
      <dt>Running total</dt><dd className="mst-weight"><strong>{frame?.totalWeight ?? 0}</strong></dd>
    </dl>
  )
}

function AdjacencyMatrix({ graph, currentEdgeId }: { graph: GraphModel; currentEdgeId?: string | null }) {
  const adjacency = useMemo(() => {
    const byNode = new Map(graph.nodes.map(({ id }) => [id, new Map<string, GraphEdge>()]))
    for (const edge of graph.edges) {
      byNode.get(edge.source)?.set(edge.target, edge)
      byNode.get(edge.target)?.set(edge.source, edge)
    }
    return byNode
  }, [graph])

  if (!graph.nodes.length) return <p className="mst-details-note">No nodes</p>

  return (
    <table className="graph-matrix">
      <caption className="mst-details-note">Weighted adjacency matrix · — means no edge</caption>
      <thead><tr><td />{graph.nodes.map(({ id, label }) => <th key={id} scope="col">{label}</th>)}</tr></thead>
      <tbody>
        {graph.nodes.map(({ id, label }) => (
          <tr key={id}>
            <th scope="row">{label}</th>
            {graph.nodes.map(({ id: target }) => {
              const edge = adjacency.get(id)?.get(target)
              return <td key={target} data-current={edge && edge.id === currentEdgeId ? 'true' : undefined}>
                {edge ? edge.weight : <span className="graph-matrix-empty">—</span>}
              </td>
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function EdgeComparison({ graph, algorithm, frames, index, primComparison }: Omit<DetailsProps, 'previewRun' | 'resizePriority'>) {
  const frame = frames[index]
  const phase = frame?.phase
  const decision = decisionLabel(algorithm, phase)
  const currentLabel = primComparison ? 'Checking' : phase === 'consider' ? 'Current' : decision
  const labels = useMemo(() => new Map(graph.nodes.map(({ id, label }) => [id, label])), [graph.nodes])
  const rows = useMemo(() => {
    const comparison = getMstComparison(graph, algorithm, frames, index, primComparison)
    return [
      ...comparison.filter(({ status }) => status === 'current'),
      ...comparison.filter(({ status }) => status === 'best'),
      ...comparison.filter(({ status }) => status === 'eligible'),
      ...comparison.filter(({ status }) => status !== 'current' && status !== 'best' && status !== 'eligible'),
    ]
  }, [graph, algorithm, frames, index, primComparison])

  return (
    <>
      <p className="mst-details-note">
        {rows.length} {rows.length === 1 ? 'edge' : 'edges'}
        {frame && ` · ${frame.components.length} ${frame.components.length === 1 ? 'component' : 'components'}`}
      </p>
      {rows.length > 0 && (
        <table className="mst-comparison">
          <thead><tr><th scope="col">Edge</th><th scope="col">Weight</th><th scope="col">Why</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.edgeId} data-status={row.status}>
                <th scope="row">{labels.get(row.sourceId) ?? row.sourceId} – {labels.get(row.targetId) ?? row.targetId}</th>
                <td className="mst-edge-weight">{row.weight}</td>
                <td><strong>{row.status === 'current' ? currentLabel : statusLabels[row.status]}:</strong> {row.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
