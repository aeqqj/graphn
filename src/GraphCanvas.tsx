import { useEffect, useRef, useState } from 'react'
import type { GraphModel } from './graph'
import { createLayout, LAYOUT_STEP, tickLayout, type LayoutNode, type LayoutState } from './layout'
import { createRebound, reboundPosition, REBOUND_DURATION_MS, type Rebound } from './rebound'

type Point = { x: number; y: number }
type View = { x: number; y: number; zoom: number }
type NodeDrag = {
  mode: 'drag'
  id: string
  start: Point
  point: Point
  origin: Point
  offset: Point
  moved: boolean
  motion?: { direction: Point; time: number }
}
type Pointer = { pointerId: number } & (NodeDrag | { mode: 'pan'; point: Point })

type GraphCanvasProps = {
  graph: GraphModel
  paused: boolean
  showWeights: boolean
  resetSignal: number
  fitSignal: number
  onSelectionChange: (nodeId: string | null) => void
}

const NODE_RADIUS = 8
const DRAG_THRESHOLD = 4 // CSS pixels, regardless of zoom.
const RECENT_MOTION_MS = 90
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const MIN_ZOOM = 0.35
const MAX_ZOOM = 2.4
const BACKGROUND = '#101010'
const MAX_LAYOUT_STEPS_PER_FRAME = 6
const LABEL_COLOR = '#ffffff'
const EDGE_COLOR = 'rgba(255, 255, 255, 0.62)'
const SELECTED_EDGE_COLOR = '#f6fa70'

export function GraphCanvas({
  graph,
  paused,
  showWeights,
  resetSignal,
  fitSignal,
  onSelectionChange,
}: GraphCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const requestDrawRef = useRef<(() => void) | null>(null)
  const layoutRef = useRef<LayoutState>(new Map())
  const reboundsRef = useRef(new Map<string, Rebound>())
  const layoutAwakeRef = useRef(false)
  const viewRef = useRef<View>({ x: 0, y: 0, zoom: 1 })
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 })
  const pausedRef = useRef(paused)
  const showWeightsRef = useRef(showWeights)
  const selectedRef = useRef<string | null>(null)
  const hoveredRef = useRef<string | null>(null)
  const pointerRef = useRef<Pointer | null>(null)
  const [hoveredNode, setHoveredNode] = useState<string | null>(null)

  pausedRef.current = paused
  showWeightsRef.current = showWeights

  const screenToWorld = (point: Point): Point => {
    const { width, height } = sizeRef.current
    const view = viewRef.current
    return {
      x: view.x + (point.x - width / 2) / view.zoom,
      y: view.y + (point.y - height / 2) / view.zoom,
    }
  }

  const worldToScreen = (point: Point): Point => {
    const { width, height } = sizeRef.current
    const view = viewRef.current
    return {
      x: width / 2 + (point.x - view.x) * view.zoom,
      y: height / 2 + (point.y - view.y) * view.zoom,
    }
  }

  const fitView = () => {
    const { width, height } = sizeRef.current
    const nodes = [...layoutRef.current.values()]
    if (!width || !height || !nodes.length) return
    const minX = Math.min(...nodes.map((node) => node.x))
    const maxX = Math.max(...nodes.map((node) => node.x))
    const minY = Math.min(...nodes.map((node) => node.y))
    const maxY = Math.max(...nodes.map((node) => node.y))
    const graphWidth = Math.max(maxX - minX + 140, 280)
    const graphHeight = Math.max(maxY - minY + 140, 220)
    viewRef.current = {
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2,
      zoom: Math.min(1.35, Math.max(MIN_ZOOM, Math.min(width / graphWidth, height / graphHeight))),
    }
  }

  const hitTest = (point: Point): LayoutNode | null => {
    const world = screenToWorld(point)
    const threshold = Math.max(NODE_RADIUS + 8, 18 / viewRef.current.zoom)
    let closest: LayoutNode | null = null
    let closestDistance = threshold
    for (const node of layoutRef.current.values()) {
      const distance = Math.hypot(node.x - world.x, node.y - world.y)
      if (distance < closestDistance) {
        closest = node
        closestDistance = distance
      }
    }
    return closest
  }

  useEffect(() => {
    const clearSelection = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || selectedRef.current === null) return
      selectedRef.current = null
      onSelectionChange(null)
      requestDrawRef.current?.()
    }
    window.addEventListener('keydown', clearSelection)
    return () => window.removeEventListener('keydown', clearSelection)
  }, [onSelectionChange])

  useEffect(() => {
    const pointer = pointerRef.current
    pointerRef.current = null
    const canvas = canvasRef.current
    if (pointer && canvas?.hasPointerCapture(pointer.pointerId)) canvas.releasePointerCapture(pointer.pointerId)
    reboundsRef.current.clear()
    layoutRef.current = createLayout(graph)
    layoutAwakeRef.current = false
    selectedRef.current = null
    onSelectionChange(null)
    hoveredRef.current = null
    setHoveredNode(null)
    fitView()
    requestDrawRef.current?.()
  }, [graph, resetSignal, onSelectionChange])

  useEffect(() => {
    fitView()
    requestDrawRef.current?.()
  }, [fitSignal])

  useEffect(() => {
    requestDrawRef.current?.()
  }, [paused, showWeights])

  useEffect(() => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    const context = canvas.getContext('2d')
    if (!context) return

    const draw = () => {
      const { width, height, dpr } = sizeRef.current
      if (!width || !height) return
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      context.clearRect(0, 0, width, height)
      context.fillStyle = BACKGROUND
      context.fillRect(0, 0, width, height)

      const getNode = (id: string) => layoutRef.current.get(id)
      for (const edge of graph.edges) {
        const source = getNode(edge.source)
        const target = getNode(edge.target)
        if (!source || !target) continue
        const start = worldToScreen(source)
        const end = worldToScreen(target)
        const active = Boolean(selectedRef.current && (selectedRef.current === edge.source || selectedRef.current === edge.target))

        context.beginPath()
        context.moveTo(start.x, start.y)
        context.lineTo(end.x, end.y)
        context.lineWidth = active ? 2 : 1
        context.strokeStyle = active ? SELECTED_EDGE_COLOR : EDGE_COLOR
        context.stroke()

        if (showWeightsRef.current) {
          const dx = end.x - start.x
          const dy = end.y - start.y
          const length = Math.hypot(dx, dy) || 1
          const midpoint = {
            x: (start.x + end.x) / 2 - (dy / length) * 9,
            y: (start.y + end.y) / 2 + (dx / length) * 9,
          }
          context.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace'
          context.textAlign = 'center'
          context.textBaseline = 'middle'
          context.lineWidth = 3
          context.strokeStyle = BACKGROUND
          context.strokeText(String(edge.weight), midpoint.x, midpoint.y)
          context.fillStyle = active ? SELECTED_EDGE_COLOR : LABEL_COLOR
          context.fillText(String(edge.weight), midpoint.x, midpoint.y)
        }
      }

      for (const graphNode of graph.nodes) {
        const node = layoutRef.current.get(graphNode.id)
        if (!node) continue
        const point = worldToScreen(node)
        const selected = selectedRef.current === node.id
        const hovered = hoveredRef.current === node.id
        const radius = (selected ? NODE_RADIUS + 1.5 : NODE_RADIUS) * viewRef.current.zoom

        context.fillStyle = graphNode.accent
        context.beginPath()
        context.arc(point.x, point.y, radius, 0, Math.PI * 2)
        context.fill()

        if (selected || hovered) {
          context.strokeStyle = LABEL_COLOR
          context.lineWidth = 1
          context.beginPath()
          context.arc(point.x, point.y, radius + 4, 0, Math.PI * 2)
          context.stroke()
        }

        const labelY = point.y + radius + 14
        context.font = `${selected ? 700 : 500} 11px ui-sans-serif, system-ui, sans-serif`
        context.textAlign = 'center'
        context.textBaseline = 'middle'
        context.lineWidth = 3
        context.strokeStyle = BACKGROUND
        context.strokeText(graphNode.label, point.x, labelY)
        context.fillStyle = selected ? SELECTED_EDGE_COLOR : LABEL_COLOR
        context.fillText(graphNode.label, point.x, labelY)
      }
    }

    const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY)
    let frame: number | null = null
    let lastTime: number | null = null
    let accumulator = 0

    const requestDraw = () => {
      if (frame === null) frame = requestAnimationFrame(animate)
    }
    const animate = (time: number) => {
      frame = null
      const canAnimate = !pausedRef.current && !reducedMotion.matches
      for (const [id, rebound] of reboundsRef.current) {
        const done = !canAnimate || time >= rebound.startedAt + REBOUND_DURATION_MS
        const node = layoutRef.current.get(id)!
        const point = done ? rebound.target : reboundPosition(rebound, time)
        node.x = point.x
        node.y = point.y
        if (done) reboundsRef.current.delete(id)
        layoutAwakeRef.current = true
      }
      if (layoutAwakeRef.current && canAnimate) {
        const delta = lastTime === null ? LAYOUT_STEP : (time - lastTime) / 1000
        lastTime = time
        accumulator = Math.min(accumulator + delta, MAX_LAYOUT_STEPS_PER_FRAME * LAYOUT_STEP)
        while (accumulator >= LAYOUT_STEP && layoutAwakeRef.current) {
          layoutAwakeRef.current = tickLayout(layoutRef.current, graph.edges)
          accumulator -= LAYOUT_STEP
        }
        if (layoutAwakeRef.current || reboundsRef.current.size) requestDraw()
      }
      if (frame === null) {
        lastTime = null
        accumulator = 0
      }
      draw()
    }
    requestDrawRef.current = requestDraw
    reducedMotion.addEventListener('change', requestDraw)

    const resizeObserver = new ResizeObserver(([entry]) => {
      const rect = entry.contentRect
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const hadSize = sizeRef.current.width > 0
      sizeRef.current = { width: rect.width, height: rect.height, dpr }
      canvas.width = Math.floor(rect.width * dpr)
      canvas.height = Math.floor(rect.height * dpr)
      if (!hadSize) fitView()
      draw()
    })
    resizeObserver.observe(stage)
    requestDraw()

    return () => {
      resizeObserver.disconnect()
      reducedMotion.removeEventListener('change', requestDraw)
      if (frame !== null) cancelAnimationFrame(frame)
      requestDrawRef.current = null
    }
  }, [graph])

  const updateHover = (point: Point) => {
    const node = hitTest(point)
    const nextId = node?.id ?? null
    if (nextId !== hoveredRef.current) {
      hoveredRef.current = nextId
      setHoveredNode(nextId)
    }
  }

  const getCanvasPoint = (event: { currentTarget: HTMLCanvasElement; clientX: number; clientY: number }): Point => {
    const bounds = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointerRef.current || event.button !== 0) return
    const { pointerId } = event
    const point = getCanvasPoint(event)
    const node = hitTest(point)
    event.currentTarget.setPointerCapture(pointerId)
    if (node) {
      selectedRef.current = node.id
      onSelectionChange(node.id)
      node.held = true
      const center = worldToScreen(node)
      const offset = { x: center.x - point.x, y: center.y - point.y }
      const origin = reboundsRef.current.get(node.id)?.target ?? { x: node.x, y: node.y }
      reboundsRef.current.delete(node.id)
      pointerRef.current = { mode: 'drag', pointerId, id: node.id, start: point, point, offset, origin, moved: false }
    } else {
      selectedRef.current = null
      onSelectionChange(null)
      pointerRef.current = { mode: 'pan', pointerId, point }
    }
    requestDrawRef.current?.()
  }

  const placeDraggedNode = (drag: NodeDrag, node: LayoutNode, point: Point) => {
    if (!drag.moved && Math.hypot(point.x - drag.start.x, point.y - drag.start.y) < DRAG_THRESHOLD) return
    drag.moved = true
    const world = screenToWorld({ x: point.x + drag.offset.x, y: point.y + drag.offset.y })
    node.x = world.x
    node.y = world.y
    layoutAwakeRef.current = true
  }

  const trackDragMotion = (drag: NodeDrag, point: Point, time: number) => {
    const direction = { x: point.x - drag.point.x, y: point.y - drag.point.y }
    if (direction.x || direction.y) drag.motion = { direction, time }
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const point = getCanvasPoint(event)
    const pointer = pointerRef.current
    if (pointer && pointer.pointerId !== event.pointerId) return
    if (pointer?.mode === 'drag') {
      trackDragMotion(pointer, point, event.timeStamp)
      const node = layoutRef.current.get(pointer.id)
      if (node) placeDraggedNode(pointer, node, point)
    } else if (pointer?.mode === 'pan') {
      const view = viewRef.current
      view.x -= (point.x - pointer.point.x) / view.zoom
      view.y -= (point.y - pointer.point.y) / view.zoom
    }
    if (pointer) pointer.point = point
    updateHover(point)
    requestDrawRef.current?.()
  }

  const finishPointer = (event: React.PointerEvent<HTMLCanvasElement>, drop: boolean) => {
    const pointer = pointerRef.current
    if (!pointer || pointer.pointerId !== event.pointerId) return
    pointerRef.current = null
    if (pointer.mode === 'drag') {
      const node = layoutRef.current.get(pointer.id)
      if (node) {
        const point = drop ? getCanvasPoint(event) : pointer.point
        if (drop) placeDraggedNode(pointer, node, point)
        if (drop && pointer.moved) {
          node.manuallyPlaced = true
          if (!pausedRef.current && !window.matchMedia(REDUCED_MOTION_QUERY).matches) {
            trackDragMotion(pointer, point, event.timeStamp)
            const travel = { x: point.x - pointer.start.x, y: point.y - pointer.start.y }
            const distance = Math.hypot(travel.x, travel.y)
            const motion = pointer.motion
            const direction = motion && (!distance || event.timeStamp - motion.time <= RECENT_MOTION_MS) ? motion.direction : travel
            const rebound = createRebound({ x: node.x, y: node.y }, direction, distance, viewRef.current.zoom, performance.now())
            if (rebound) reboundsRef.current.set(node.id, rebound)
          }
        } else {
          node.x = pointer.origin.x
          node.y = pointer.origin.y
        }
        node.held = false
      }
      layoutAwakeRef.current = true
      requestDrawRef.current?.()
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  const handleWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
    const point = getCanvasPoint(event)
    const before = screenToWorld(point)
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, viewRef.current.zoom * Math.exp(-event.deltaY * 0.001)))
    viewRef.current.zoom = nextZoom
    const { width, height } = sizeRef.current
    viewRef.current.x = before.x - (point.x - width / 2) / nextZoom
    viewRef.current.y = before.y - (point.y - height / 2) / nextZoom
    const pointer = pointerRef.current
    if (pointer?.mode === 'drag' && pointer.moved) {
      const node = layoutRef.current.get(pointer.id)
      if (node) placeDraggedNode(pointer, node, pointer.point)
    }
    requestDrawRef.current?.()
  }

  return (
    <div ref={stageRef} className="graph-stage">
      <canvas
        ref={canvasRef}
        className="graph-canvas"
        role="img"
        tabIndex={0}
        aria-label="Interactive weighted graph canvas. Drag nodes to place them."
        aria-describedby="canvas-help"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => finishPointer(event, true)}
        onPointerCancel={(event) => finishPointer(event, false)}
        onLostPointerCapture={(event) => finishPointer(event, false)}
        onPointerLeave={() => {
          hoveredRef.current = null
          setHoveredNode(null)
          requestDrawRef.current?.()
        }}
        onWheel={handleWheel}
      />
      <span className="sr-only">{hoveredNode ? `Focused node ${hoveredNode}.` : 'Hover a node to focus it.'} Press Escape to clear selection.</span>
    </div>
  )
}
