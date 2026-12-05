import { useEffect, useId, useRef, useState } from 'react'
import type { GraphNode } from '../../graph/model/graph'
import { formatDistance } from '../format-distance'
import { InlineNodeRenameInput } from '../InlineNodeRenameInput'
import type { DijkstraPaperFrame, PaperNode } from './dijkstra-paper'

type Props = {
  nodes: GraphNode[]
  frame: DijkstraPaperFrame
  name: (id: string) => string
  onRenameNode: (id: string, label: string) => boolean
}

type PaperEdit =
  | { source: 'checklist'; nodeId: string }
  | { source: 'diagram'; nodeId: string; paperIndex: number }

export function describeDijkstraPaperStep(frame: DijkstraPaperFrame, name: Props['name']) {
  const { step, activeNodeId } = frame
  const active = activeNodeId === null ? '' : name(activeNodeId)
  switch (step.kind) {
    case 'source':
      return { title: `Start at ${active}`, detail: `Write 0 for ${active} and mark it settled. Its shortest distance is already known.` }
    case 'initialize':
      return { title: 'Write the initial distances', detail: `Use the direct edge weights from ${active}. Write ∞ wherever there is no direct edge.` }
    case 'settle': {
      const distance = frame.distances.get(activeNodeId!)!
      const tied = frame.frontier.filter((id) => frame.distances.get(id) === distance)
      return { title: `Settle ${active} at ${formatDistance(distance)}`, detail: tied.length
        ? `${active} ties for the smallest tentative distance with ${tied.map(name).join(', ')}. Any tied node can go first.`
        : `${active} has the smallest tentative distance among unvisited nodes. Mark it settled, then check its unvisited neighbors.` }
    }
    case 'compare': {
      const target = name(step.target)
      const candidate = formatDistance(step.candidate)
      const previous = formatDistance(step.previous)
      const decision = step.candidate < step.previous ? `Replace ${previous} with ${candidate}, via ${active}.`
        : step.candidate === step.previous ? `The distances tie. Keep ${previous} and its predecessor.`
        : `${candidate} is larger than ${previous}. Keep ${previous}.`
      return { title: `Check ${active} → ${target}`, detail: `${formatDistance(step.base)} + ${formatDistance(step.weight)} = ${candidate}. ${decision}` }
    }
    case 'complete':
      return { title: 'Distances complete', detail: 'No unvisited node has a finite estimate. Any remaining ∞ values are unreachable from the source.' }
  }
}

const RADIUS = 18
const PADDING = 32
const COLUMN = 136
const ROW = 52

function layoutPaper(nodes: readonly PaperNode[]) {
  const positions: { x: number; y: number; depth: number; row: number }[] = []
  const usedRows = new Map<number, Set<number>>()
  const firstColumnCount = nodes.filter(({ parent }) => parent === 0).length
  let width = PADDING * 2
  let height = PADDING * 2
  for (const { parent } of nodes) {
    const origin = parent === null ? null : positions[parent]
    const depth = origin ? origin.depth + 1 : 0
    const occupied = usedRows.get(depth) ?? new Set<number>()
    let row = parent === null ? Math.max(0, (firstColumnCount - 1) / 2) : parent === 0 ? 0 : origin!.row
    while (occupied.has(row)) row++
    occupied.add(row)
    usedRows.set(depth, occupied)
    const x = PADDING + depth * COLUMN
    const y = PADDING + row * ROW
    positions.push({ x, y, depth, row })
    width = Math.max(width, x + PADDING)
    height = Math.max(height, y + PADDING)
  }
  return { positions, width, height }
}

export function DijkstraPaperDetails({ nodes, frame, name, onRenameNode }: Props) {
  const svgId = useId()
  const scrollRef = useRef<HTMLDivElement>(null)
  const checklistRefs = useRef(new Map<string, HTMLButtonElement>())
  const diagramRefs = useRef(new Map<number, SVGGElement>())
  const [editing, setEditing] = useState<PaperEdit | null>(null)
  const settled = new Set(frame.visited)
  const comparison = frame.step.kind === 'compare' ? frame.step : undefined
  const latest = new Map(frame.paperNodes.map(({ nodeId }, i) => [nodeId, i]))
  const { positions, width, height } = layoutPaper(frame.paperNodes)
  const focusId = comparison?.target ?? frame.activeNodeId
  const focusIndex = focusId === null ? undefined : latest.get(focusId)
  const focusX = focusIndex === undefined ? undefined : positions[focusIndex].x
  const activeEdit = editing && nodes.some(({ id }) => id === editing.nodeId) ? editing : null
  const diagramEditPos = activeEdit?.source === 'diagram'
    ? (frame.paperNodes[activeEdit.paperIndex]?.nodeId === activeEdit.nodeId
        ? positions[activeEdit.paperIndex]
        : latest.has(activeEdit.nodeId) ? positions[latest.get(activeEdit.nodeId)!] : undefined)
    : undefined

  useEffect(() => {
    const scroll = scrollRef.current
    if (!scroll || focusX === undefined) return
    if (focusX + PADDING > scroll.scrollLeft + scroll.clientWidth) scroll.scrollLeft = focusX + PADDING - scroll.clientWidth
    else if (focusX - PADDING < scroll.scrollLeft) scroll.scrollLeft = focusX - PADDING
  }, [focusX])

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-y border-(--divider) px-[14px] py-2 text-(length:--ui-caption)">
        <span className="text-(color:--subtle)">Settled:</span>
        <ol className="flex flex-wrap items-center gap-1.5" aria-label="Settled checklist">
          {nodes.map(({ id, label }) => {
            const isSettled = settled.has(id)
            const isEditing = activeEdit?.source === 'checklist' && activeEdit.nodeId === id
            return <li key={id} className={isSettled ? 'font-medium text-(color:--success)' : undefined}>
              {isEditing ? (
                <InlineNodeRenameInput
                  initialValue={label}
                  ariaLabel={`Rename node ${label}`}
                  onCommit={(value) => { onRenameNode(id, value); setEditing(null) }}
                  onCancel={() => {
                    setEditing(null)
                    requestAnimationFrame(() => checklistRefs.current.get(id)?.focus())
                  }}
                />
              ) : (
                <button
                  ref={(el) => { if (el) checklistRefs.current.set(id, el); else checklistRefs.current.delete(id) }}
                  type="button"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-[3px] px-1 py-0.5 text-inherit transition-colors hover:bg-(--control-hover) hover:text-(color:--text) focus-visible:outline-1 focus-visible:outline-(--iris)"
                  aria-label={`Rename node ${label}${isSettled ? ', settled' : ''}`}
                  title="Click to rename node"
                  onClick={() => setEditing({ source: 'checklist', nodeId: id })}
                >
                  <span>{label}</span>
                  {isSettled && <span aria-hidden="true">✓</span>}
                </button>
              )}
            </li>
          })}
        </ol>
      </div>
      <div ref={scrollRef} className="overflow-x-auto" tabIndex={0} role="region" aria-label="Paper diagram">
        <div className="relative w-max min-w-full">
          <svg role="group" aria-labelledby={`${svgId}-title ${svgId}-description`} viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
            <title id={`${svgId}-title`}>Dijkstra Paper branches</title>
            <desc id={`${svgId}-description`}>Current distances from the source: {nodes.filter(({ id }) => latest.has(id)).map(({ id, label }) => `${label}: ${formatDistance(frame.paperNodes[latest.get(id)!].distance)}`).join(', ')}.</desc>
            <defs>
              <marker id={`${svgId}-arrow`} viewBox="0 0 8 8" refX={7} refY={4} markerWidth={7} markerHeight={7} orient="auto">
                <path d="M1 1 7 4 1 7" stroke="context-stroke" strokeWidth={1.4} fill="none" />
              </marker>
            </defs>
            {frame.paperNodes.map(({ parent, nodeId, distance }, i) => {
              if (parent === null) return null
              const from = positions[parent]
              const to = positions[i]
              const length = Math.hypot(to.x - from.x, to.y - from.y)
              const dx = (to.x - from.x) / length
              const dy = (to.y - from.y) / length
              const superseded = latest.get(nodeId) !== i
              const ink = superseded ? 'var(--subtle)' : comparison && focusIndex === i ? 'var(--gold)' : 'var(--iris)'
              return <g key={i} opacity={superseded ? 0.55 : 1}>
                <line x1={from.x + dx * RADIUS} y1={from.y + dy * RADIUS} x2={to.x - dx * (RADIUS + 2)} y2={to.y - dy * (RADIUS + 2)}
                  stroke={ink} strokeDasharray={distance === Infinity ? '4 4' : undefined} markerEnd={`url(#${svgId}-arrow)`} />
                <text x={(from.x + to.x) / 2} y={(from.y + to.y) / 2 - 5} textAnchor="middle" fill={ink}
                  stroke="var(--surface)" strokeWidth={4} paintOrder="stroke" fontSize={12}>{formatDistance(distance)}</text>
              </g>
            })}
            {frame.paperNodes.map(({ nodeId, distance }, i) => {
              const { x, y } = positions[i]
              const current = latest.get(nodeId) === i
              const active = current && frame.activeNodeId === nodeId
              const color = active ? 'var(--gold)' : current && settled.has(nodeId) ? 'var(--success)' : current ? 'var(--iris)' : 'var(--subtle)'
              const label = name(nodeId)
              return <g key={i}
                ref={(el) => { if (el) diagramRefs.current.set(i, el); else diagramRefs.current.delete(i) }}
                data-paper-node={nodeId}
                data-superseded={!current}
                transform={`translate(${x} ${y})`}
                opacity={current ? 1 : 0.55}
                role="button"
                tabIndex={0}
                aria-label={`Rename node ${label}`}
                className="cursor-pointer outline-none hover:[&_circle]:stroke-(--iris) hover:[&_circle]:stroke-[2] focus-visible:[&_circle]:stroke-(--iris) focus-visible:[&_circle]:stroke-[2.5]"
                onClick={() => setEditing({ source: 'diagram', nodeId, paperIndex: i })}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return
                  event.preventDefault()
                  event.stopPropagation()
                  setEditing({ source: 'diagram', nodeId, paperIndex: i })
                }}
              >
                <title>{label}: {formatDistance(distance)}{current ? '' : ' (superseded)'} — Click to rename</title>
                <circle r={RADIUS} fill={active ? 'var(--selection)' : 'var(--surface)'} stroke={color} strokeWidth={active ? 2 : 1} />
                <text y={1} dominantBaseline="middle" textAnchor="middle" fill="var(--text)" fontSize={13}>{label.length > 4 ? `${label.slice(0, 3)}…` : label}</text>
              </g>
            })}
          </svg>
          {activeEdit?.source === 'diagram' && diagramEditPos && (
            <div className="absolute z-10"
              style={{
                left: Math.max(8, Math.min(diagramEditPos.x - 44, Math.max(8, width - 96))),
                top: Math.max(4, Math.min(diagramEditPos.y - 14, Math.max(4, height - 32))),
              }}>
              <InlineNodeRenameInput
                initialValue={name(activeEdit.nodeId)}
                ariaLabel={`Rename node ${name(activeEdit.nodeId)}`}
                className="shadow-[0_4px_14px_rgb(0_0_0/50%)]"
                onCommit={(value) => { onRenameNode(activeEdit.nodeId, value); setEditing(null) }}
                onCancel={() => {
                  const returnIndex = activeEdit.paperIndex
                  setEditing(null)
                  requestAnimationFrame(() => diagramRefs.current.get(returnIndex)?.focus())
                }}
              />
            </div>
          )}
        </div>
      </div>
      <p className="border-t border-(--divider) px-[14px] py-2 text-(length:--ui-caption) text-(color:--subtle)">
        Arrow labels show total distance from the source. Faded branches are earlier estimates. Click any node to rename it.
      </p>
    </>
  )
}
