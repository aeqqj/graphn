import { useMemo, useRef, useState } from 'react'
import type { CanvasFonts } from '../graph/rendering/canvas-fonts'
import { formatDistance, type DijkstraFrame } from './dijkstra'
import type { GraphModel } from '../graph/model/graph'
import { AdjacencyMatrix } from '../mst/MstInspector'
import { MstTreePreview } from '../mst/MstTreePreview'
import type { PanelSize } from '../mst/panel-size'
import { usePanelResize } from '../mst/use-panel-resize'

type InspectorProps = {
  graph: GraphModel
  startNodeId: string | null
  goalNodeId: string | null
  frames: readonly DijkstraFrame[]
  index: number
  playing: boolean
  previewRun: number
  labelFonts: CanvasFonts
  negativeWeights: boolean
}

type DetailsProps = {
  graph: GraphModel
  goalNodeId: string | null
  frames: readonly DijkstraFrame[]
  index: number
  previewRun: number
  onResize?: (size: PanelSize | null) => void
}

const detailViews = ['Distances', 'State', 'Matrix'] as const

export function DijkstraInspector({
  graph,
  startNodeId,
  goalNodeId,
  frames,
  index,
  playing,
  previewRun,
  labelFonts,
  negativeWeights,
}: InspectorProps) {
  const { panelRef, sizeStyle, handleProps } = usePanelResize(undefined, 'tree')
  const frame = frames[index]
  const phase = frame?.phase
  const labels = useMemo(() => new Map(graph.nodes.map(({ id, label }) => [id, label])), [graph.nodes])
  const edges = useMemo(() => new Map(graph.edges.map((edge) => [edge.id, edge])), [graph.edges])
  const nodeLabel = (id: string) => labels.get(id) ?? id

  let headline = 'Ready'
  let dataPhase: 'ready' | 'consider' | 'accept' | 'reject' | 'done' | undefined = phase === 'ready' || phase === 'done' ? phase : undefined

  if (negativeWeights) {
    headline = 'Negative weights unsupported'
    dataPhase = 'reject'
  } else if (!graph.nodes.length) {
    headline = 'Add a node to begin'
  } else if (startNodeId === null) {
    headline = 'Choose a start node'
  } else if (frame && frame.phase === 'ready') {
    headline = `Ready · Start at ${nodeLabel(startNodeId)}`
  } else if (frame && frame.phase === 'select' && frame.currentNodeId !== null) {
    const dist = formatDistance(frame.distances[frame.currentNodeId])
    headline = `Settle ${nodeLabel(frame.currentNodeId)} · dist ${dist}`
    dataPhase = 'accept'
  } else if (frame && frame.phase === 'relax' && frame.currentNodeId !== null && frame.targetNodeId !== null) {
    const edge = frame.edgeId ? edges.get(frame.edgeId) : undefined
    const distU = formatDistance(frame.distances[frame.currentNodeId])
    const cand = frame.candidateDistance !== null ? formatDistance(frame.candidateDistance) : '?'
    const prev = frame.previousDistance !== null ? formatDistance(frame.previousDistance) : '?'
    const pair = `${nodeLabel(frame.currentNodeId)}–${nodeLabel(frame.targetNodeId)}`
    const sum = edge ? `${distU} + ${edge.weight} = ${cand}` : cand
    if (frame.improved) {
      headline = `Relax ${pair} · ${sum} < ${prev}`
      dataPhase = 'consider'
    } else {
      headline = `Skip ${pair} · ${sum} ≥ ${prev}`
      dataPhase = 'reject'
    }
  } else if (frame && frame.phase === 'done') {
    if (goalNodeId !== null) {
      if (frame.shortestPathNodeIds.length > 0) {
        headline = `Path ${nodeLabel(startNodeId)} → ${nodeLabel(goalNodeId)} · dist ${formatDistance(frame.distances[goalNodeId])}`
        dataPhase = 'accept'
      } else {
        headline = `${nodeLabel(goalNodeId)} is unreachable`
        dataPhase = 'reject'
      }
    } else if (frame.settledNodeIds.length < graph.nodes.length) {
      headline = 'Start component complete'
    } else {
      headline = 'Shortest paths complete'
    }
  }

  const settled = frame?.settledNodeIds.length ?? 0
  const frontier = frame?.frontierNodeIds.length ?? 0
  const unreached = Math.max(0, graph.nodes.length - settled - frontier)
  const progress = negativeWeights
    ? 'Dijkstra requires non-negative edge weights.'
    : `${settled} settled · ${frontier} in queue · ${unreached} unreached`

  return (
    <div ref={panelRef} className="mst-preview-panel" style={sizeStyle}>
      <div className="mst-tree-frame">
        {frame ? (
          <MstTreePreview
            key={previewRun}
            graph={graph}
            acceptedIds={frame.settledEdgeIds}
            startNodeId={startNodeId}
            labelFonts={labelFonts}
          />
        ) : (
          <div className="mst-tree" aria-hidden="true" />
        )}
        <button type="button" className="mst-tree-resize" aria-label="Resize tree preview"
          title="Drag to resize · Arrow keys to resize · Home to reset" {...handleProps('corner')}>
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m5 12 7-7M9 12l3-3" /></svg>
        </button>
      </div>
      <div className="mst-caption" role="status" aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
        <p className="mst-decision" data-phase={dataPhase}>{headline}</p>
        <p className="mst-progress">{progress}</p>
        {frame && (
          <p className="mst-weight">
            {goalNodeId !== null && frame.shortestPathNodeIds.length > 0 ? (
              <>Path <strong>{formatDistance(frame.distances[goalNodeId])}</strong></>
            ) : (
              <>Tree <strong>{frame.treeWeight}</strong></>
            )}
          </p>
        )}
      </div>
    </div>
  )
}

export function DijkstraDetails({ graph, goalNodeId, frames, index, previewRun, onResize }: DetailsProps) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<(typeof detailViews)[number]>('Distances')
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
        <button
          ref={toggleRef}
          type="button"
          className="tool-button label-button mst-details-toggle"
          aria-expanded={open}
          aria-controls="mst-details-content"
          onClick={() => setOpen(!open)}
        >
          Simulation details
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="m4 10 4-4 4 4" />
          </svg>
        </button>
        {open && (
          <select
            className="preset-select mst-details-view"
            aria-label="Simulation detail view"
            value={view}
            onChange={(event) => setView(event.target.value as typeof view)}
          >
            {detailViews.map((option) => <option key={option}>{option}</option>)}
          </select>
        )}
      </div>
      <div className="mst-details-body" inert={!open} aria-hidden={!open}>
        <div
          key={`${view}:${previewRun}`}
          id="mst-details-content"
          className="mst-details-scroll"
          role="region"
          aria-label={view}
          tabIndex={open ? 0 : -1}
        >
          {view === 'Distances' && <DistanceTable graph={graph} frame={frame} />}
          {view === 'State' && <DijkstraState graph={graph} goalNodeId={goalNodeId} frame={frame} />}
          {view === 'Matrix' && <AdjacencyMatrix graph={graph} currentEdgeId={frame?.edgeId} />}
        </div>
      </div>
    </div>
  )
}

function DistanceTable({ graph, frame }: { graph: GraphModel; frame?: DijkstraFrame }) {
  const labels = useMemo(() => new Map(graph.nodes.map(({ id, label }) => [id, label])), [graph.nodes])
  const nodeLabel = (id: string) => labels.get(id) ?? id

  const rows = useMemo(() => {
    if (!frame) {
      return graph.nodes.map(({ id, label }) => ({
        id,
        label,
        distance: Infinity,
        via: null as string | null,
        status: 'unreached' as 'current' | 'frontier' | 'settled' | 'unreached',
      }))
    }
    const settled = new Set(frame.settledNodeIds)
    const frontier = new Set(frame.frontierNodeIds)
    const focusId = frame.phase === 'relax' ? frame.targetNodeId : frame.currentNodeId

    const statusOf = (id: string) => {
      if (id === focusId) return 'current' as const
      if (frontier.has(id)) return 'frontier' as const
      if (settled.has(id)) return 'settled' as const
      return 'unreached' as const
    }

    const order: Record<'current' | 'frontier' | 'settled' | 'unreached', number> = {
      current: 0,
      frontier: 1,
      settled: 2,
      unreached: 3,
    }

    return graph.nodes
      .map(({ id, label }) => ({
        id,
        label,
        distance: frame.distances[id] ?? Infinity,
        via: frame.predecessors[id] ?? null,
        status: statusOf(id),
      }))
      .sort((a, b) =>
        order[a.status] - order[b.status]
        || a.distance - b.distance
        || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  }, [graph.nodes, frame])

  const statusLabels = {
    current: frame?.phase === 'relax' ? (frame.improved ? 'Updated' : 'Checked') : 'Current',
    frontier: 'In queue',
    settled: 'Settled',
    unreached: 'Unreached',
  }

  return (
    <>
      <p className="mst-details-note">
        {graph.nodes.length} {graph.nodes.length === 1 ? 'node' : 'nodes'}
        {frame && ` · ${frame.settledNodeIds.length} settled · ${frame.frontierNodeIds.length} in queue`}
      </p>
      {rows.length > 0 && (
        <table className="mst-comparison dijkstra-table">
          <thead>
            <tr>
              <th scope="col">Node</th>
              <th scope="col">Dist</th>
              <th scope="col">Via</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} data-status={row.status}>
                <th scope="row">{row.label}</th>
                <td className="mst-edge-weight">{formatDistance(row.distance)}</td>
                <td>{row.via ? nodeLabel(row.via) : '—'}</td>
                <td><strong>{statusLabels[row.status]}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}

function DijkstraState({ graph, goalNodeId, frame }: { graph: GraphModel; goalNodeId: string | null; frame?: DijkstraFrame }) {
  const labels = new Map(graph.nodes.map(({ id, label }) => [id, label]))
  const edges = new Map(graph.edges.map((edge) => [edge.id, edge]))
  const settledSet = new Set(frame?.settledNodeIds)
  const frontierSet = new Set(frame?.frontierNodeIds)
  const nodeLabel = (id: string) => labels.get(id) ?? id
  const withDist = (ids: readonly string[] = []) =>
    ids.map((id) => `${nodeLabel(id)} (${formatDistance(frame?.distances[id] ?? Infinity)})`).join(', ') || '—'
  const unreached = graph.nodes.filter(({ id }) => !settledSet.has(id) && !frontierSet.has(id)).map(({ id }) => nodeLabel(id))
  const settledEdges = frame?.settledEdgeIds ?? []

  return (
    <dl className="mst-state">
      <dt>Priority queue ({frame?.frontierNodeIds.length ?? 0})</dt>
      <dd>{withDist(frame?.frontierNodeIds)}</dd>
      <dt>Settled ({frame?.settledNodeIds.length ?? 0})</dt>
      <dd>{withDist(frame?.settledNodeIds)}</dd>
      <dt>Unreached ({unreached.length})</dt>
      <dd>{unreached.join(', ') || '—'}</dd>
      {goalNodeId !== null && (
        <>
          <dt>Shortest path</dt>
          <dd>
            {frame?.shortestPathNodeIds.length
              ? `${frame.shortestPathNodeIds.map(nodeLabel).join(' → ')} (${formatDistance(frame.distances[goalNodeId])})`
              : frame?.phase === 'done' ? 'Unreachable' : 'Not yet reached'}
          </dd>
        </>
      )}
      <dt>Tree edges ({settledEdges.length})</dt>
      <dd>
        {settledEdges.length ? (
          <ul>
            {settledEdges.map((id) => {
              const edge = edges.get(id)
              return edge && (
                <li key={id}>
                  {nodeLabel(edge.source)} – {nodeLabel(edge.target)}: <span className="mst-edge-weight">{edge.weight}</span>
                </li>
              )
            })}
          </ul>
        ) : '—'}
      </dd>
      <dt>Tree total</dt>
      <dd className="mst-weight"><strong>{frame?.treeWeight ?? 0}</strong></dd>
    </dl>
  )
}
