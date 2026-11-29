import { useEffect, useMemo, useRef } from 'react'
import ForceGraph from 'force-graph'
import { loadCanvasFonts, nodeLabelFont, type CanvasFonts } from '../../graph/rendering/canvas-fonts'
import { configure2DPhysics } from '../../graph/rendering/force-2d'
import type { ForceLink, ForceNode } from '../../graph/rendering/force-data'
import type { GraphModel } from '../../graph/model/graph'
import { BACKGROUND, LABEL_COLOR, MST_ACCEPTED_COLOR, MST_START_COLOR } from '../../graph/graph-colors'
import { updateTreeData } from './mst-tree-data'
import { fitTreeCamera } from './tree-camera'

const acceptedChannels = [1, 3, 5].map((offset) => parseInt(MST_ACCEPTED_COLOR.slice(offset, offset + 2), 16)).join(', ')
const APPEAR_MS = 180
type TreeView = ForceGraph<ForceNode, ForceLink>

export function MstTreePreview({ graph, acceptedIds, startNodeId, componentRootIds, includeAllNodes, labelFonts }: {
  graph: GraphModel
  acceptedIds: readonly string[]
  startNodeId: string | null
  componentRootIds?: readonly string[]
  includeAllNodes: boolean
  labelFonts: CanvasFonts
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const updateRef = useRef<(edges: GraphModel['edges'], includeAllNodes: boolean) => void>(null)
  const rootsRef = useRef<readonly string[]>([])
  rootsRef.current = componentRootIds ?? (startNodeId === null ? [] : [startNodeId])
  const fontsRef = useRef(labelFonts)
  const redrawRef = useRef<(() => void) | null>(null)
  fontsRef.current = labelFonts
  const nodes = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node])), [graph.nodes])
  const edgeIndex = useMemo(() => new Map(graph.edges.map((edge) => [edge.id, edge])), [graph.edges])
  const edges = useMemo(() => acceptedIds.map((id) => edgeIndex.get(id)!), [acceptedIds, edgeIndex])
  const start = startNodeId === null ? undefined : nodes.get(startNodeId)?.label
  const connected = new Set(edges.flatMap(({ source, target }) => [source, target]))
  const isolated = includeAllNodes ? graph.nodes.filter(({ id }) => !connected.has(id)) : []
  const description = [
    start === undefined ? null : `Start node: ${start}.`,
    componentRootIds && componentRootIds.length > 1 ? `Component roots: ${componentRootIds.map((id) => nodes.get(id)?.label).join(', ')}.` : null,
    edges.length ? 'Accepted edges: ' + edges.map(({ source, target }) =>
      `${nodes.get(source)?.label}–${nodes.get(target)?.label}`).join(', ') : 'No accepted edges yet.',
    isolated.length ? `Isolated nodes: ${isolated.map(({ label }) => label).join(', ')}.` : null,
  ].filter(Boolean).join(' ')

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const view: TreeView = new ForceGraph<ForceNode, ForceLink>(host)
    const canvas = host.querySelector('canvas')!
    const reveals = new Map<ForceNode | string, number>()
    const count = nodes.size
    let frameTime = 0
    let revealUntil = 0
    let initialized = false
    let resetCamera = true
    let fitFrame = 0
    let fitWhenSettled = false

    const fitIfClipped = () => {
      const width = view.width(), height = view.height()
      if (!width || !height) return
      const pad = Math.min(20, width / 4, height / 4)
      if (view.graphData().nodes.some(({ x, y }) => {
        const point = view.graph2ScreenCoords(x, y)
        return point.x < pad || point.x > width - pad || point.y < pad || point.y > height - pad
      })) {
        const bounds = view.getGraphBbox()
        if (!bounds) return
        const { x, y } = bounds
        const center = view.centerAt()
        const currentZoom = view.zoom()
        const zoom = Math.min(currentZoom, (width - 2 * pad) / (x[1] - x[0]), (height - 2 * pad) / (y[1] - y[0]))
        const keepInView = (pos: number, [min, max]: [number, number], span: number) => {
          const half = (span / 2 - pad) / zoom
          return Math.max(max - half, Math.min(pos, min + half))
        }
        if (zoom < currentZoom) view.zoom(zoom)
        view.centerAt(keepInView(center.x, x, width), keepInView(center.y, y, height))
      }
    }
    const scheduleFit = () => {
      cancelAnimationFrame(fitFrame)
      fitFrame = requestAnimationFrame(() => {
        if (!host.clientWidth || !host.clientHeight) return
        // Wait for force-graph to apply the requested size before setting its camera.
        if (canvas.clientWidth !== host.clientWidth || canvas.clientHeight !== host.clientHeight) {
          scheduleFit()
          return
        }
        if (resetCamera) {
          const camera = fitTreeCamera(view.getGraphBbox() ?? null, view.width(), view.height())
          if (camera) {
            resetCamera = false
            view.zoom(camera.zoom).centerAt(camera.x, camera.y)
          }
        } else fitIfClipped()
      })
    }
    const opacity = (item: ForceNode | string) => {
      const start = reveals.get(item)
      if (start === undefined) return 1
      const remaining = Math.max(0, 1 - (frameTime - start) / APPEAR_MS)
      return 1 - remaining ** 2
    }
    const drawNode = (node: ForceNode, ctx: CanvasRenderingContext2D, scale: number) => {
      const root = rootsRef.current.includes(node.id)
      const radius = (root ? 5 : count > 45 ? 2.5 : 3.75) / scale
      ctx.save()
      ctx.globalAlpha = opacity(node)
      ctx.fillStyle = node.accent
      ctx.beginPath()
      ctx.arc(node.x, node.y, radius, 0, Math.PI * 2)
      ctx.fill()
      if (root) {
        ctx.strokeStyle = MST_START_COLOR
        ctx.lineWidth = 1 / scale
        ctx.beginPath()
        ctx.arc(node.x, node.y, radius + 1.5 / scale, 0, Math.PI * 2)
        ctx.stroke()
      }
      if (root || count <= 12) {
        ctx.font = nodeLabelFont(fontsRef.current, scale, root)
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.strokeStyle = BACKGROUND
        ctx.lineWidth = 2.5 / scale
        ctx.fillStyle = LABEL_COLOR
        const y = node.y + radius + 7 * fontsRef.current.nodeLabelScale / scale
        ctx.strokeText(node.label, node.x, y, 82 / scale)
        ctx.fillText(node.label, node.x, y, 82 / scale)
      }
      ctx.restore()
    }
    const paintPointer = (node: ForceNode, color: string, ctx: CanvasRenderingContext2D, scale: number) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(node.x, node.y, 7 / scale, 0, Math.PI * 2)
      ctx.fill()
    }
    view.backgroundColor(BACKGROUND)
      .minZoom(0.06)
      .maxZoom(3)
      .nodeRelSize(4)
      .nodeCanvasObject(drawNode)
      .nodePointerAreaPaint(paintPointer)
      .nodeLabel(({ label }) => {
        const text = document.createElement('span')
        text.textContent = label
        return text
      })
      .linkColor(({ id }) => {
        const alpha = opacity(id)
        return alpha === 1 ? MST_ACCEPTED_COLOR : `rgba(${acceptedChannels}, ${alpha})`
      })
      .linkWidth(1.3)
      .onRenderFramePre(() => {
        frameTime = performance.now()
        if (reveals.size && (motion.matches || frameTime >= revealUntil)) {
          reveals.clear()
          view.autoPauseRedraw(true)
        }
      })
      .onNodeDrag(() => { fitWhenSettled = false })
      .onEngineStop(() => {
        if (fitWhenSettled) scheduleFit()
        fitWhenSettled = false
      })
    configure2DPhysics(view)

    const syncMotion = () => { view.cooldownTicks(motion.matches ? 0 : Infinity) }
    motion.addEventListener('change', syncMotion)
    syncMotion()
    const resize = () => {
      view.width(host.clientWidth).height(host.clientHeight)
      resetCamera = true
      scheduleFit()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()

    const refreshPointerArea = () => { view.nodePointerAreaPaint(paintPointer) }
    host.addEventListener('pointerdown', refreshPointerArea, true)
    redrawRef.current = () => { view.nodeCanvasObject(drawNode) }

    updateRef.current = (acceptedEdges, includeAll) => {
      const previous = view.graphData()
      const next = updateTreeData(nodes, acceptedEdges, startNodeId, previous, rootsRef.current, includeAll)
      const animateNew = initialized && !motion.matches
      initialized = true
      if (next === previous) return
      const existing = new Set(previous.nodes)
      const existingLinks = new Set(previous.links.map(({ id }) => id))
      const addedNodes = next.nodes.filter((node) => !existing.has(node))
      const addedLinks = next.links.filter(({ id }) => !existingLinks.has(id))
      const retained = new Set<ForceNode | string>([...next.nodes, ...next.links.map(({ id }) => id)])
      for (const item of reveals.keys()) if (!retained.has(item)) reveals.delete(item)
      if (animateNew && (addedLinks.length || addedNodes.length)) {
        const start = performance.now()
        for (const node of addedNodes) reveals.set(node, start)
        for (const { id } of addedLinks) reveals.set(id, start)
        revealUntil = start + APPEAR_MS
      }
      view.autoPauseRedraw(!reveals.size)
      fitWhenSettled = !!(addedLinks.length || addedNodes.length)
      if (!next.nodes.length) resetCamera = true
      view.graphData(next)
      if (addedNodes.length) scheduleFit()
    }
    return () => {
      redrawRef.current = null
      cancelAnimationFrame(fitFrame)
      updateRef.current = null
      observer.disconnect()
      motion.removeEventListener('change', syncMotion)
      host.removeEventListener('pointerdown', refreshPointerArea, true)
      view._destructor()
      host.replaceChildren()
    }
  }, [nodes, startNodeId])

  useEffect(() => {
    const redraw = redrawRef.current
    redraw?.()
    void loadCanvasFonts(labelFonts).then(() => {
      if (redrawRef.current === redraw && fontsRef.current === labelFonts) redraw?.()
    })
  }, [labelFonts, nodes, startNodeId])

  useEffect(() => { updateRef.current?.(edges, includeAllNodes) }, [edges, nodes, startNodeId, componentRootIds, includeAllNodes])

  return (
    <div className="mst-tree" role="img" aria-label={description}>
      <div className="mst-tree-host" ref={hostRef} aria-hidden="true" />
    </div>
  )
}
