import { useMemo, useRef, useState } from 'react'
import { formatDistance } from '../dijkstra/dijkstra'
import { buildEdgeLookup, reconstructFloydPath, type FloydWarshallFrame } from './floyd-warshall'
import type { GraphModel } from '../graph/model/graph'
import type { PanelSize } from '../mst/panel-size'
import { usePanelResize } from '../mst/use-panel-resize'

type InspectorProps = {
  graph: GraphModel
  frames: readonly FloydWarshallFrame[]
  index: number
  playing: boolean
  fromNodeId: string | null
  toNodeId: string | null
  onSelectPair: (fromId: string, toId: string) => void
}

type DetailsProps = {
  graph: GraphModel
  frames: readonly FloydWarshallFrame[]
  index: number
  previewRun: number
  fromNodeId: string | null
  toNodeId: string | null
  onSelectPair: (fromId: string, toId: string) => void
  onResize?: (size: PanelSize | null) => void
}

const detailViews = ['Distance matrix', 'Next-hop', 'State'] as const

export function FloydWarshallInspector({
  graph,
  frames,
  index,
  playing,
  fromNodeId,
  toNodeId,
  onSelectPair,
}: InspectorProps) {
  const { panelRef, sizeStyle, handleProps } = usePanelResize(undefined, 'tree')
  const frame = frames[index]
  const labels = useMemo(() => new Map(graph.nodes.map(({ id, label }) => [id, label])), [graph.nodes])
  const nodeLabel = (id: string) => labels.get(id) ?? id

  const pairDistance = useMemo(() => {
    if (!frame || fromNodeId === null || toNodeId === null) return null
    const fromIdx = frame.nodeIds.indexOf(fromNodeId)
    const toIdx = frame.nodeIds.indexOf(toNodeId)
    if (fromIdx === -1 || toIdx === -1) return null
    return frame.distances[fromIdx][toIdx]
  }, [frame, fromNodeId, toNodeId])

  let headline = 'Ready'
  let dataPhase: 'ready' | 'consider' | 'accept' | 'reject' | 'done' | undefined = frame?.phase === 'ready' || frame?.phase === 'done' ? frame.phase : undefined

  if (!graph.nodes.length) {
    headline = 'Add a node to begin'
  } else if (frame && frame.phase === 'ready') {
    headline = 'Ready · All-pairs matrix'
  } else if (frame && frame.phase === 'pivot' && frame.pivotNodeId !== null && frame.pivotIndex !== null) {
    headline = `Pivot k = ${nodeLabel(frame.pivotNodeId)} (${frame.pivotIndex + 1}/${frame.nodeIds.length})`
    dataPhase = 'consider'
  } else if (frame && frame.phase === 'relax' && frame.pivotNodeId !== null && frame.sourceNodeId !== null && frame.targetNodeId !== null) {
    const prev = frame.previousDistance !== null ? formatDistance(frame.previousDistance) : '?'
    const cand = frame.candidateDistance !== null ? formatDistance(frame.candidateDistance) : '?'
    headline = `${nodeLabel(frame.sourceNodeId)}–${nodeLabel(frame.targetNodeId)} via ${nodeLabel(frame.pivotNodeId)} · ${prev} → ${cand}`
    dataPhase = 'accept'
  } else if (frame && frame.phase === 'done') {
    if (frame.hasNegativeCycle) {
      headline = 'Negative cycle detected'
      dataPhase = 'reject'
    } else if (fromNodeId !== null && toNodeId !== null && pairDistance !== null) {
      if (Number.isFinite(pairDistance)) {
        headline = `Path ${nodeLabel(fromNodeId)} → ${nodeLabel(toNodeId)} · dist ${formatDistance(pairDistance)}`
        dataPhase = 'accept'
      } else {
        headline = `${nodeLabel(toNodeId)} is unreachable from ${nodeLabel(fromNodeId)}`
        dataPhase = 'reject'
      }
    } else {
      headline = 'All-pairs shortest paths complete'
    }
  }

  const totalPivots = frame?.nodeIds.length ?? graph.nodes.length
  const completedPivots = frame
    ? frame.phase === 'done' && !frame.hasNegativeCycle ? totalPivots : (frame.pivotIndex ?? -1) + 1
    : 0

  const progress = frame?.hasNegativeCycle
    ? `Negative cycle at ${frame.negativeCycleNodeIds.map(nodeLabel).join(', ')}`
    : `Pivot ${completedPivots}/${totalPivots} · ${frame?.updatedCount ?? 0} ${frame?.updatedCount === 1 ? 'update' : 'updates'}`

  return (
    <div ref={panelRef} className="mst-preview-panel" style={sizeStyle}>
      <div className="mst-tree-frame">
        <div className="mst-tree fw-matrix-preview" role="region" aria-label="Live distance matrix" tabIndex={0}>
          {frame ? (
            <DistanceMatrixTable
              frame={frame}
              nodeLabel={nodeLabel}
              fromNodeId={fromNodeId}
              toNodeId={toNodeId}
              onSelectPair={onSelectPair}
              compact
            />
          ) : (
            <p className="mst-tree-empty">Add a node to begin</p>
          )}
        </div>
        <button type="button" className="mst-tree-resize" aria-label="Resize matrix preview"
          title="Drag to resize · Arrow keys to resize · Home to reset" {...handleProps('corner')}>
          <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m5 12 7-7M9 12l3-3" /></svg>
        </button>
      </div>
      <div className="mst-caption" role="status" aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
        <p className="mst-decision" data-phase={dataPhase}>{headline}</p>
        <p className="mst-progress">{progress}</p>
        {frame && (
          <p className="mst-weight">
            {!frame.hasNegativeCycle && fromNodeId !== null && toNodeId !== null && pairDistance !== null ? (
              <>Path <strong>{formatDistance(pairDistance)}</strong></>
            ) : (
              <>Updates <strong>{frame.updatedCount}</strong></>
            )}
          </p>
        )}
      </div>
    </div>
  )
}

export function FloydWarshallDetails({
  graph,
  frames,
  index,
  previewRun,
  fromNodeId,
  toNodeId,
  onSelectPair,
  onResize,
}: DetailsProps) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<(typeof detailViews)[number]>('Distance matrix')
  const toggleRef = useRef<HTMLButtonElement>(null)
  const { panelRef, sizeStyle, resized, resizing, handleProps } = usePanelResize(onResize)
  const labels = useMemo(() => new Map(graph.nodes.map(({ id, label }) => [id, label])), [graph.nodes])
  const nodeLabel = (id: string) => labels.get(id) ?? id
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
          {view === 'Distance matrix' && (
            frame ? (
              <DistanceMatrixTable
                frame={frame}
                nodeLabel={nodeLabel}
                fromNodeId={fromNodeId}
                toNodeId={toNodeId}
                onSelectPair={onSelectPair}
              />
            ) : <p className="mst-details-note">No nodes</p>
          )}
          {view === 'Next-hop' && (
            frame ? <NextHopMatrixTable frame={frame} nodeLabel={nodeLabel} /> : <p className="mst-details-note">No nodes</p>
          )}
          {view === 'State' && (
            <FloydWarshallState
              graph={graph}
              frame={frame}
              nodeLabel={nodeLabel}
              fromNodeId={fromNodeId}
              toNodeId={toNodeId}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function DistanceMatrixTable({
  frame,
  nodeLabel,
  fromNodeId,
  toNodeId,
  onSelectPair,
  compact = false,
}: {
  frame: FloydWarshallFrame
  nodeLabel: (id: string) => string
  fromNodeId: string | null
  toNodeId: string | null
  onSelectPair: (fromId: string, toId: string) => void
  compact?: boolean
}) {
  const { nodeIds, distances, pivotNodeId, sourceNodeId, targetNodeId } = frame

  return (
    <table className={`mst-matrix${compact ? ' fw-matrix-compact' : ''}`}>
      {!compact && <caption className="mst-details-note">All-pairs shortest distances · click a cell to inspect path</caption>}
      <thead>
        <tr>
          <td />
          {nodeIds.map((id) => (
            <th key={id} scope="col" data-pivot={id === pivotNodeId ? 'true' : undefined}>{nodeLabel(id)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {nodeIds.map((rowId, i) => (
          <tr key={rowId}>
            <th scope="row" data-pivot={rowId === pivotNodeId ? 'true' : undefined}>{nodeLabel(rowId)}</th>
            {nodeIds.map((colId, j) => {
              const dist = distances[i][j]
              const isRelaxed = (rowId === sourceNodeId && colId === targetNodeId)
                || (rowId === targetNodeId && colId === sourceNodeId)
              const isSelected = (rowId === fromNodeId && colId === toNodeId)
                || (rowId === toNodeId && colId === fromNodeId)
              const isPivotCell = rowId === pivotNodeId || colId === pivotNodeId
              const isNegative = i === j && dist < 0
              return (
                <td
                  key={colId}
                  data-current={isRelaxed ? 'true' : undefined}
                  data-selected={isSelected && !isRelaxed ? 'true' : undefined}
                  data-pivot={isPivotCell && !isRelaxed && !isSelected ? 'true' : undefined}
                  data-negative={isNegative ? 'true' : undefined}
                  className="fw-matrix-cell"
                  onClick={() => onSelectPair(rowId, colId)}
                  title={`${nodeLabel(rowId)} → ${nodeLabel(colId)}: ${formatDistance(dist)}`}
                >
                  {formatDistance(dist)}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function NextHopMatrixTable({
  frame,
  nodeLabel,
}: {
  frame: FloydWarshallFrame
  nodeLabel: (id: string) => string
}) {
  const { nodeIds, next, pivotNodeId, sourceNodeId, targetNodeId } = frame

  return (
    <table className="mst-matrix">
      <caption className="mst-details-note">Next-hop matrix · first step from row node toward column node</caption>
      <thead>
        <tr>
          <td />
          {nodeIds.map((id) => (
            <th key={id} scope="col" data-pivot={id === pivotNodeId ? 'true' : undefined}>{nodeLabel(id)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {nodeIds.map((rowId, i) => (
          <tr key={rowId}>
            <th scope="row" data-pivot={rowId === pivotNodeId ? 'true' : undefined}>{nodeLabel(rowId)}</th>
            {nodeIds.map((colId, j) => {
              const hop = next[i][j]
              const isRelaxed = (rowId === sourceNodeId && colId === targetNodeId)
                || (rowId === targetNodeId && colId === sourceNodeId)
              const isPivotCell = rowId === pivotNodeId || colId === pivotNodeId
              return (
                <td
                  key={colId}
                  data-current={isRelaxed ? 'true' : undefined}
                  data-pivot={isPivotCell && !isRelaxed ? 'true' : undefined}
                >
                  {hop ? nodeLabel(hop) : '—'}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function FloydWarshallState({
  graph,
  frame,
  nodeLabel,
  fromNodeId,
  toNodeId,
}: {
  graph: GraphModel
  frame?: FloydWarshallFrame
  nodeLabel: (id: string) => string
  fromNodeId: string | null
  toNodeId: string | null
}) {
  const edgeLookup = useMemo(() => buildEdgeLookup(graph), [graph])
  const selectedPath = useMemo(() => {
    if (!frame || fromNodeId === null || toNodeId === null) return null
    return reconstructFloydPath(frame, edgeLookup, fromNodeId, toNodeId)
  }, [frame, edgeLookup, fromNodeId, toNodeId])

  const selectedDist = useMemo(() => {
    if (!frame || fromNodeId === null || toNodeId === null) return null
    const i = frame.nodeIds.indexOf(fromNodeId)
    const j = frame.nodeIds.indexOf(toNodeId)
    if (i === -1 || j === -1) return null
    return frame.distances[i][j]
  }, [frame, fromNodeId, toNodeId])

  return (
    <dl className="mst-state">
      <dt>Current pivot</dt>
      <dd>
        {frame && frame.pivotNodeId !== null && frame.pivotIndex !== null
          ? `${nodeLabel(frame.pivotNodeId)} (${frame.pivotIndex + 1} of ${frame.nodeIds.length})`
          : '—'}
      </dd>
      <dt>Latest update</dt>
      <dd>
        {frame?.phase === 'relax' && frame.sourceNodeId && frame.targetNodeId && frame.pivotNodeId
          ? `${nodeLabel(frame.sourceNodeId)} – ${nodeLabel(frame.targetNodeId)} via ${nodeLabel(frame.pivotNodeId)}: ${formatDistance(frame.previousDistance ?? Infinity)} → ${formatDistance(frame.candidateDistance ?? Infinity)}`
          : '—'}
      </dd>
      {frame?.viaPathNodeIds.length ? (
        <>
          <dt>Updated path</dt>
          <dd>{frame.viaPathNodeIds.map(nodeLabel).join(' → ')}</dd>
        </>
      ) : null}
      {fromNodeId !== null && toNodeId !== null && (
        <>
          <dt>Inspected pair</dt>
          <dd>
            {frame?.hasNegativeCycle
              ? 'Undefined (negative cycle)'
              : selectedPath?.nodeIds.length
                ? `${selectedPath.nodeIds.map(nodeLabel).join(' → ')} (${formatDistance(selectedDist ?? Infinity)})`
                : 'Unreachable'}
          </dd>
        </>
      )}
      <dt>Negative cycles</dt>
      <dd>
        {frame?.hasNegativeCycle
          ? frame.negativeCycleNodeIds.map(nodeLabel).join(', ')
          : 'None'}
      </dd>
      <dt>Total updates</dt>
      <dd className="mst-weight"><strong>{frame?.updatedCount ?? 0}</strong></dd>
    </dl>
  )
}
