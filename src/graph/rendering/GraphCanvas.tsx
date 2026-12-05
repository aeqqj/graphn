import { useEffect, useRef, useState } from 'react'
import ForceGraph from 'force-graph'
import { edgeWeightFont, loadCanvasFonts, nodeLabelFont, type CanvasFonts } from './canvas-fonts'
import { configure2DPhysics } from './force-2d'
import { createForceData, sameTopology, type ForceLink, type ForceNode, type NodePlacement } from './force-data'
import type { GraphModel } from '../model/graph'
import { attachConnectionGesture } from '../editor/connection-gesture'
import { animateIncidentHighlight, createHoverTransition } from './graph-animation'
import { BACKGROUND, HOVER_COLOR, INCIDENT_EDGE_COLOR, LABEL_COLOR, SELECTED_EDGE_COLOR, mixHexColors } from '../graph-colors'
import { algorithmEdgeColor, algorithmNodeColor, baseEdgeColor, isAlgorithmEdgeLabeled, type AlgorithmHighlights } from './algorithm-highlights'

export type GraphPoint = { x: number; y: number; z?: number }
export type GraphSelection = { kind: 'node' | 'edge'; id: string } | null

export type GraphCanvasProps = {
  graph: GraphModel
  placement: NodePlacement | null
  selection: GraphSelection
  editing: boolean
  canConnect: boolean
  algorithmHighlights?: AlgorithmHighlights
  paused: boolean
  showWeights: boolean
  labelFonts: CanvasFonts
  resetSignal: number
  fitSignal: number
  zoomStep: number
  onPick: (selection: GraphSelection, point: GraphPoint) => void
  onDragNode: (id: string) => void
  onConnect: (source: string, target: string) => string | undefined
}

export const NODE_RADIUS = 8
export const ZOOM_STEP = 1.25
const MIN_ZOOM = 0.2
const MAX_ZOOM = 2.4
type GraphView = ForceGraph<ForceNode, ForceLink>
type Camera = GraphPoint & { zoom: number }

function fitView(view: GraphView) {
  if (!view.width() || !view.height()) return
  view.zoomToFit(0, Math.min(65, view.width() / 6, view.height() / 6))
  if (view.zoom() > 1.35) view.zoom(1.35)
}

export function GraphCanvas({ graph, placement, selection, editing, canConnect, algorithmHighlights, paused, showWeights, labelFonts,
  resetSignal, fitSignal, zoomStep, onPick, onDragNode, onConnect }: GraphCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<GraphView | null>(null)
  const pendingView = useRef<'fit' | Camera | null>(null)
  const appliedZoomStep = useRef(zoomStep)
  const loaded = useRef<{ graph: GraphModel; resetSignal: number } | null>(null)
  const selected = useRef(selection)
  const highlights = useRef(algorithmHighlights)
  const callbacks = useRef({ onPick, onDragNode, onConnect, canConnect })
  const pausedRef = useRef(paused)
  const weightsRef = useRef(showWeights)
  const fontsRef = useRef(labelFonts)
  const syncPauseRef = useRef<(() => void) | null>(null)
  const redrawRef = useRef<(() => void) | null>(null)
  const highlightProgress = useRef(1)
  const [hovered, setHovered] = useState<string | null>(null)

  selected.current = selection
  highlights.current = algorithmHighlights
  callbacks.current = { onPick, onDragNode, onConnect, canConnect }
  pausedRef.current = paused
  weightsRef.current = showWeights
  fontsRef.current = labelFonts

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const touchInput = window.matchMedia('(pointer: coarse)')
    const compactView = window.matchMedia('(max-width: 760px)')
    const view = new ForceGraph<ForceNode, ForceLink>(host)
    viewRef.current = view
    const nodeHover = createHoverTransition<ForceNode>(() => redraw())
    const edgeHover = createHoverTransition<ForceLink>(() => redraw())
    let fitFrame = 0

    const isSelected = (kind: 'node' | 'edge', id: string) => selected.current?.kind === kind && selected.current.id === id
    const project = (node: ForceNode) => {
      const scale = view.zoom()
      const radius = Math.max(NODE_RADIUS * scale, compactView.matches ? 6 : 0) + (isSelected('node', node.id) ? 1.5 * scale : 0)
      return { ...view.graph2ScreenCoords(node.x, node.y), radius, id: node.id }
    }
    const connection = attachConnectionGesture(host, {
      enabled: () => callbacks.current.canConnect,
      locate: (id) => {
        const node = view.graphData().nodes.find((node) => node.id === id)
        return node && project(node)
      },
      nodeAt: (point, pointerType) => view.graphData().nodes.map(project).reverse().find((node) =>
        Math.hypot(node.x - point.x, node.y - point.y) <= Math.max(node.radius + 1, pointerType === 'touch' || compactView.matches ? 22 : 0)),
      onConnect: (from, to) => callbacks.current.onConnect(from, to),
    })
    const pick = (hit: GraphSelection, event: MouseEvent) => {
      if (connection.handlePick(hit)) return
      const bounds = host.getBoundingClientRect()
      callbacks.current.onPick(hit, view.screen2GraphCoords(event.clientX - bounds.left, event.clientY - bounds.top))
    }
    const drawNode = (node: ForceNode, ctx: CanvasRenderingContext2D, scale: number) => {
      const active = isSelected('node', node.id)
      const radius = Math.max(NODE_RADIUS, compactView.matches ? 6 / scale : 0) + (active ? 1.5 : 0)
      ctx.fillStyle = node.accent
      ctx.beginPath()
      ctx.arc(node.x, node.y, radius, 0, Math.PI * 2)
      ctx.fill()
      const nodeColor = algorithmNodeColor(highlights.current, node.id)
      const hover = nodeHover.get(node)
      if (nodeColor || active || hover > 0) {
        ctx.strokeStyle = nodeColor ?? (active ? SELECTED_EDGE_COLOR : HOVER_COLOR)
        ctx.lineWidth = (nodeColor ? 2 : 1) / scale
        ctx.beginPath()
        ctx.arc(node.x, node.y, radius + 4 / scale, 0, Math.PI * 2)
        const alpha = ctx.globalAlpha
        if (!nodeColor && !active) ctx.globalAlpha = alpha * hover
        ctx.stroke()
        ctx.globalAlpha = alpha
      }
      ctx.font = nodeLabelFont(fontsRef.current, scale, active || !!nodeColor)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 3 / scale
      ctx.strokeStyle = BACKGROUND
      ctx.fillStyle = nodeColor ?? (active ? SELECTED_EDGE_COLOR : LABEL_COLOR)
      const y = node.y + radius + 14 / scale
      ctx.strokeText(node.label, node.x, y)
      ctx.fillText(node.label, node.x, y)
    }
    const drawLink = (link: ForceLink, ctx: CanvasRenderingContext2D, scale: number) => {
      const { source, target } = link
      if (typeof source !== 'object' || typeof target !== 'object') return
      const fromSource = isSelected('node', source.id)
      const incident = fromSource || isSelected('node', target.id)
      const active = incident || isSelected('edge', link.id)
      const edgeColor = algorithmEdgeColor(highlights.current, link.id)
      const baseColor = baseEdgeColor(highlights.current)
      const weight = weightsRef.current || isAlgorithmEdgeLabeled(highlights.current, link.id) ? String(link.weight) : null
      const dx = target.x - source.x
      const dy = target.y - source.y
      const x = source.x + dx / 2
      const y = source.y + dy / 2
      let gap = 0
      if (weight !== null) {
        ctx.font = edgeWeightFont(fontsRef.current, scale)
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        const metrics = ctx.measureText(weight)
        const padding = 5 / scale
        const halfWidth = metrics.width / 2 + padding
        const halfHeight = Math.max(metrics.actualBoundingBoxAscent, metrics.actualBoundingBoxDescent) + padding
        // Find where the edge exits the padded label bounds, as a fraction of its length.
        gap = Math.min(halfWidth / Math.abs(dx), halfHeight / Math.abs(dy))
      }

      // If the label covers the entire edge, don't draw reversed segments.
      if (gap < 0.5) {
        ctx.lineWidth = (edgeColor ? 2.6 : active ? 2 : 1) / scale
        const stroke = (start: number, end: number, color: string) => {
          if (start >= end) return
          const segment = (a: number, b: number) => {
            if (a >= b) return
            ctx.moveTo(source.x + a * dx, source.y + a * dy)
            ctx.lineTo(source.x + b * dx, source.y + b * dy)
          }
          ctx.beginPath()
          if (gap > 0) {
            segment(start, Math.min(end, 0.5 - gap))
            segment(Math.max(start, 0.5 + gap), end)
          } else {
            segment(start, end)
          }
          ctx.strokeStyle = color
          ctx.stroke()
        }
        if (edgeColor) {
          stroke(0, 1, edgeColor)
        } else if (incident) {
          const progress = highlightProgress.current
          if (fromSource) {
            stroke(progress, 1, baseColor)
            stroke(0, progress, INCIDENT_EDGE_COLOR)
          } else {
            stroke(0, 1 - progress, baseColor)
            stroke(1 - progress, 1, INCIDENT_EDGE_COLOR)
          }
        } else {
          stroke(0, 1, active ? SELECTED_EDGE_COLOR : mixHexColors(baseColor, HOVER_COLOR, edgeHover.get(link)))
        }
      }
      if (weight === null) return

      ctx.lineWidth = 3 / scale
      ctx.strokeStyle = BACKGROUND
      ctx.fillStyle = edgeColor ?? (active ? SELECTED_EDGE_COLOR : LABEL_COLOR)
      ctx.strokeText(weight, x, y)
      ctx.fillText(weight, x, y)
    }
    const paintPointer = (node: ForceNode, color: string, ctx: CanvasRenderingContext2D, scale: number) => {
      ctx.fillStyle = color
      ctx.beginPath()
      const radius = NODE_RADIUS + (isSelected('node', node.id) ? 1.5 : 0) + 1 / scale
      ctx.arc(node.x, node.y, Math.max(radius, touchInput.matches || compactView.matches ? 22 / scale : 0), 0, Math.PI * 2)
      ctx.fill()
    }
    const paintLinkPointer = (link: ForceLink, color: string, ctx: CanvasRenderingContext2D, scale: number) => {
      const { source, target } = link
      if (typeof source !== 'object' || typeof target !== 'object') return
      ctx.strokeStyle = color
      ctx.lineWidth = 8 / scale
      ctx.beginPath()
      ctx.moveTo(source.x, source.y)
      ctx.lineTo(target.x, target.y)
      ctx.stroke()
      if (weightsRef.current) {
        const x = (source.x + target.x) / 2
        const y = (source.y + target.y) / 2
        ctx.font = edgeWeightFont(fontsRef.current, scale)
        const width = ctx.measureText(String(link.weight)).width + 4 / scale
        const height = 14 * fontsRef.current.edgeWeightScale / scale
        ctx.fillStyle = color
        ctx.fillRect(x - width / 2, y - height / 2, width, height)
      }
    }
    const redraw = () => { view.nodeCanvasObject(drawNode) }
    const syncPause = () => {
      const frozen = pausedRef.current || reducedMotion.matches
      const wasFrozen = view.cooldownTicks() === 0
      // Stop engine ticks, not the canvas loop: native dragging and zoom still work.
      view.cooldownTicks(frozen ? 0 : Infinity)
      if (!frozen && wasFrozen) view.d3ReheatSimulation()
    }

    view
      .minZoom(MIN_ZOOM)
      .maxZoom(MAX_ZOOM)
      .nodeRelSize(NODE_RADIUS)
      .nodeLabel(() => '')
      .linkLabel(() => '')
      .nodeCanvasObject(drawNode)
      .linkCanvasObject(drawLink)
      .nodePointerAreaPaint(paintPointer)
      .linkPointerAreaPaint(paintLinkPointer)
      .showPointerCursor(false)
      .onNodeClick((node, event) => pick({ kind: 'node', id: node.id }, event))
      .onLinkClick((link, event) => pick({ kind: 'edge', id: link.id }, event))
      .onBackgroundClick((event) => pick(null, event))
      .onNodeDrag((node) => { connection.onDrag(); callbacks.current.onDragNode(node.id) })
      .onLinkHover((link) => edgeHover.set(link))
      .onNodeHover((node) => {
        nodeHover.set(node)
        setHovered(node?.id ?? null)
      })
      .onRenderFramePost(() => {
        const update = pendingView.current
        if (!update) return
        const data = view.graphData()
        if (!data.nodes.every((node, index) => node.index === index) ||
          !data.links.every((link) => typeof link.source === 'object' && typeof link.target === 'object')) return
        pendingView.current = null
        if (update === 'fit') {
          // Let the renderer finish its initial canvas resize before centering within the workspace.
          cancelAnimationFrame(fitFrame)
          fitFrame = requestAnimationFrame(() => fitView(view))
        } else if (view.zoom() !== update.zoom) view.zoom(update.zoom).centerAt(update.x, update.y)
      })
    configure2DPhysics(view)

    const canvas = host.querySelector('canvas')!
    canvas.classList.add('graph-canvas')
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', 'Interactive weighted graph canvas')
    canvas.setAttribute('aria-describedby', 'canvas-help')

    const refreshPointerArea = () => { view.nodePointerAreaPaint(paintPointer) }
    // Flush the library's throttled picking canvas before a quick re-grab.
    host.addEventListener('pointerdown', refreshPointerArea, true)
    reducedMotion.addEventListener('change', syncPause)
    const resize = () => {
      view.width(host.clientWidth).height(host.clientHeight)
      cancelAnimationFrame(fitFrame)
      fitFrame = requestAnimationFrame(() => fitView(view))
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()
    syncPause()
    syncPauseRef.current = syncPause
    redrawRef.current = redraw

    return () => {
      connection.dispose()
      nodeHover.dispose()
      edgeHover.dispose()
      cancelAnimationFrame(fitFrame)
      observer.disconnect()
      reducedMotion.removeEventListener('change', syncPause)
      host.removeEventListener('pointerdown', refreshPointerArea, true)
      view._destructor()
      host.replaceChildren()
      viewRef.current = null
      loaded.current = null
      syncPauseRef.current = null
      redrawRef.current = null
    }
  }, [])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const previous = loaded.current
    loaded.current = { graph, resetSignal }
    if (!previous || previous.resetSignal !== resetSignal) {
      pendingView.current = 'fit'
      view.warmupTicks(120).graphData(createForceData(graph))
    } else if (!sameTopology(previous.graph, graph)) {
      pendingView.current ??= { ...view.centerAt(), zoom: view.zoom() }
      view.warmupTicks(0).graphData(createForceData(graph, view.graphData(), placement))
    } else {
      // Labels and weights are display/model metadata, not force parameters.
      const labels = new Map(graph.nodes.map(({ id, label }) => [id, label]))
      for (const node of view.graphData().nodes) node.label = labels.get(node.id)!
      const weights = new Map(graph.edges.map(({ id, weight }) => [id, weight]))
      for (const link of view.graphData().links) link.weight = weights.get(link.id)!
      redrawRef.current?.()
    }
  }, [graph, placement, resetSignal])

  useEffect(() => {
    if (!viewRef.current) return
    if (pendingView.current) pendingView.current = 'fit'
    else fitView(viewRef.current)
  }, [fitSignal])

  useEffect(() => {
    const view = viewRef.current
    const steps = zoomStep - appliedZoomStep.current
    appliedZoomStep.current = zoomStep
    if (view && steps) view.zoom(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, view.zoom() * ZOOM_STEP ** steps)))
  }, [zoomStep])

  useEffect(() => { syncPauseRef.current?.() }, [paused])
  useEffect(() => { redrawRef.current?.() }, [showWeights, selection, algorithmHighlights])

  useEffect(() => {
    const redraw = redrawRef.current
    redraw?.()
    // Re-measure weight gaps when the actual fonts are available, even at rest.
    void loadCanvasFonts(labelFonts).then(() => {
      if (redrawRef.current === redraw && fontsRef.current === labelFonts) redraw?.()
    })
  }, [labelFonts])

  const selectedNodeId = selection?.kind === 'node' ? selection.id : undefined
  useEffect(() => {
    highlightProgress.current = 1
    if (selectedNodeId === undefined || !loaded.current?.graph.edges.some(({ source, target }) =>
      source === selectedNodeId || target === selectedNodeId)) return
    return animateIncidentHighlight((progress) => {
      highlightProgress.current = progress
      redrawRef.current?.()
    })
  }, [selectedNodeId])

  return (
    <>
      <div ref={hostRef} className={`graph-stage graph-stage-2d${editing ? ' is-editing' : ''}`} />
      <span className="sr-only">{hovered ? `Focused node ${hovered}.` : 'Hover a node to focus it.'} Press Escape to clear selection.</span>
    </>
  )
}
