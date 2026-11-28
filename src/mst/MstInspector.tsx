import { useMemo, useRef, useState } from 'react'
import type { CanvasFonts } from '../graph/rendering/canvas-fonts'
import type { GraphEdge, GraphModel } from '../graph/model/graph'
import type { MstAlgorithm, MstFrame } from './mst'
import { getMstComparison, type MstComparisonRow } from './mst-comparison'
import { MstTreePreview } from './MstTreePreview'
import { usePanelResize } from './use-panel-resize'
import type { PanelSize } from './panel-size'

type ComparisonProps = {
  graph: GraphModel
  algorithm: MstAlgorithm
  frames: readonly MstFrame[]
  index: number
  previewRun: number
}

type Props = ComparisonProps & {
  startNodeId: string | null
  labelFonts: CanvasFonts
  playing: boolean
  primComparison?: NonNullable<MstFrame['primComparisons']>[number]
}

const statusLabels: Record<MstComparisonRow['status'], string> = {
  current: 'Current',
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

export function MstInspector({ graph, algorithm, startNodeId, frames, index, playing, previewRun, primComparison, labelFonts }: Props) {
  const { panelRef, sizeStyle, handleProps } = usePanelResize(undefined, 'tree')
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
  const progress = algorithm === 'prim' ? `${visited} visited · ${graph.nodes.length - visited} unvisited`
    : `${components} ${components === 1 ? 'component' : 'components'} · ${merges} ${merges === 1 ? 'merge' : 'merges'}`

  return (
    <div ref={panelRef} className="mst-preview-panel" style={sizeStyle}>
      <div className="mst-tree-frame">
      {frame ? <MstTreePreview key={previewRun} graph={graph} acceptedIds={frame.acceptedEdgeIds} startNodeId={startNodeId} componentRootIds={frame.componentRootIds} labelFonts={labelFonts} />
        : <div className="mst-tree" aria-hidden="true" />}
        <button type="button" className="mst-tree-resize" aria-label="Resize tree preview"
          title="Drag to resize · Arrow keys to resize · Home to reset" {...handleProps('corner')}>
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m5 12 7-7M9 12l3-3" /></svg>
        </button>
      </div>
      <div className="mst-caption" role="status" aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
        <p className="mst-decision" data-phase={phase}>{headline}</p>
        <p className="mst-progress">{progress}</p>
        {frame && <p className="mst-weight">Weight <strong>{frame.totalWeight}</strong></p>}
      </div>
    </div>
  )
}

type DetailsProps = ComparisonProps & { currentEdgeId?: string | null; onResize?: (size: PanelSize | null) => void }

const detailViews = ['State', 'Edge comparison', 'Matrix'] as const

export function MstDetails({ graph, algorithm, frames, index, previewRun, currentEdgeId, onResize }: DetailsProps) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<(typeof detailViews)[number]>('State')
  const toggleRef = useRef<HTMLButtonElement>(null)
  const { panelRef, sizeStyle, resized, resizing, handleProps } = usePanelResize(onResize)
  const frame = frames[index]

  return (
    <div ref={panelRef} className="mst-details" style={sizeStyle}
      data-open={open} data-resized={resized} data-resizing={resizing} onKeyDown={(event) => {
      if (event.key !== 'Escape' || !open) return
      event.stopPropagation()
      setOpen(false)
      toggleRef.current?.focus()
    }}>
      <div className="mst-details-controls">
        {open && <button type="button" className="mst-resize-grip" aria-label="Resize simulation details"
          title="Drag to resize · Arrow keys to resize · Home to reset" {...handleProps('corner')}>
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M3 11V3h8M6 9V6h3" />
          </svg>
        </button>}
        <button ref={toggleRef} type="button" className="tool-button label-button mst-details-toggle"
          aria-expanded={open} aria-controls="mst-details-content" onClick={() => setOpen(!open)}>
          Simulation details
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="m4 10 4-4 4 4" />
          </svg>
        </button>
        {open && <select className="preset-select mst-details-view" aria-label="Simulation detail view" value={view}
          onChange={(event) => setView(event.target.value as typeof view)}>
          {detailViews.map((option) => <option key={option}>{option}</option>)}
        </select>}
      </div>
      <div className="mst-details-body" inert={!open} aria-hidden={!open}>
        <div key={`${view}:${previewRun}`} id="mst-details-content" className="mst-details-scroll"
          role="region" aria-label={view} tabIndex={open ? 0 : -1}>
          {view === 'State' && <MstState graph={graph} algorithm={algorithm} frame={frame} />}
          {view === 'Edge comparison' && <EdgeComparison graph={graph} algorithm={algorithm} frames={frames} index={index} />}
          {view === 'Matrix' && <AdjacencyMatrix graph={graph} currentEdgeId={currentEdgeId ?? frame?.edgeId} />}
        </div>
      </div>
      {open && <>
        <button type="button" className="mst-resize-handle mst-resize-top" aria-label="Resize details height"
          title="Drag to resize height · Arrow keys to resize · Home to reset" {...handleProps('top')} />
        <button type="button" className="mst-resize-handle mst-resize-left" aria-label="Resize details width"
          title="Drag to resize width · Arrow keys to resize · Home to reset" {...handleProps('left')} />
      </>}
    </div>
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

export function AdjacencyMatrix({ graph, currentEdgeId }: { graph: GraphModel; currentEdgeId?: string | null }) {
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
    <table className="mst-matrix">
      <caption className="mst-details-note">Weighted adjacency matrix · — means no edge</caption>
      <thead><tr><td />{graph.nodes.map(({ id, label }) => <th key={id} scope="col">{label}</th>)}</tr></thead>
      <tbody>
        {graph.nodes.map(({ id, label }) => (
          <tr key={id}>
            <th scope="row">{label}</th>
            {graph.nodes.map(({ id: target }) => {
              const edge = adjacency.get(id)?.get(target)
              return <td key={target} data-current={edge && edge.id === currentEdgeId ? 'true' : undefined}>
                {edge ? edge.weight : <span className="mst-matrix-empty">—</span>}
              </td>
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function EdgeComparison({ graph, algorithm, frames, index }: Omit<ComparisonProps, 'previewRun'>) {
  const frame = frames[index]
  const phase = frame?.phase
  const decision = decisionLabel(algorithm, phase)
  const labels = useMemo(() => new Map(graph.nodes.map(({ id, label }) => [id, label])), [graph.nodes])
  const rows = useMemo(() => {
    const comparison = getMstComparison(graph, algorithm, frames, index)
    return [
      ...comparison.filter(({ status }) => status === 'current'),
      ...comparison.filter(({ status }) => status === 'eligible'),
      ...comparison.filter(({ status }) => status !== 'current' && status !== 'eligible'),
    ]
  }, [graph, algorithm, frames, index])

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
                <td><strong>{row.status === 'current' && phase !== 'consider' ? decision : statusLabels[row.status]}:</strong> {row.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
