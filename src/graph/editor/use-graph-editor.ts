import { useCallback, useMemo, useState } from 'react'
import type { GraphModel } from '../model/graph'
import { addEdge, addNode, deleteEdge, deleteNode, setEdgeWeight } from '../model/graph-editing'
import type { GraphPoint, GraphSelection } from '../rendering/GraphCanvas'
import type { NodePlacement } from '../rendering/force-data'

export type EditTool = 'add' | 'connect' | null

type Options = {
  graph: GraphModel
  setGraph: (graph: GraphModel) => void
  showEdgeWeights: () => void
  onChooseStart?: (id: string) => void
}

export function useGraphEditor({ graph, setGraph, showEdgeWeights, onChooseStart }: Options) {
  const [placement, setPlacement] = useState<NodePlacement | null>(null)
  const [tool, setTool] = useState<EditTool>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [source, setSource] = useState<string | null>(null)
  const [target, setTarget] = useState('')
  const [nodeName, setNodeName] = useState('')
  const nextNode = useMemo(() => {
    const nodes = addNode(graph).nodes
    return nodes[nodes.length - 1]
  }, [graph])
  const [weight, setWeight] = useState('1')
  const [error, setError] = useState('')
  const [selection, setSelection] = useState<GraphSelection>(null)
  const nodeLabel = (id: string) => graph.nodes.find((node) => node.id === id)?.label ?? id
  const selectedEdge = selection?.kind === 'edge' ? graph.edges.find(({ id }) => id === selection.id) : undefined
  const selectedNode = selection?.kind === 'node' ? selection.id : null
  const choosingStart = onChooseStart !== undefined && !tool && graph.nodes.length > 0

  const chooseTool = (next: EditTool) => {
    setTool(next)
    setEditorOpen(next !== null)
    setSource(next === 'connect' ? selectedNode : null)
    setTarget('')
    setNodeName('')
    setSelection(null)
    setError('')
    if (next === 'connect') {
      setWeight('1')
      showEdgeWeights()
    }
  }
  const connectNodes = (from: string, to: string) => {
    if (!from || !to) return setError('Choose both endpoints.')
    if (from === to) return setError('Choose two different nodes.')
    if (!weight.trim() || !Number.isFinite(Number(weight))) return setError('Enter a valid weight.')
    const next = addEdge(graph, from, to, Number(weight))
    if (!next) return setError('These nodes are already connected. Choose a different pair.')
    setGraph(next)
    setSelection({ kind: 'edge', id: next.edges[next.edges.length - 1].id })
    setSource(null)
    setTarget('')
    setTool(null)
    setError('')
    setEditorOpen(false)
  }
  const pick = (hit: GraphSelection, point: GraphPoint) => {
    setError('')
    if (tool === 'add') {
      if (hit) return
      const added = addNode(graph)
      const id = nextNode.id
      const next = { ...added, nodes: added.nodes.map((node) => node.id === id ? { ...node, label: nodeName.trim() || nextNode.label } : node) }
      setPlacement({ id, ...point })
      setGraph(next)
      setSelection({ kind: 'node', id })
      setTool(null)
      return
    }
    if (tool === 'connect') {
      if (hit?.kind !== 'node') return
      if (!source) {
        setSource(hit.id)
        return
      }
      setTarget(hit.id)
      connectNodes(source, hit.id)
      return
    }
    if (choosingStart && hit?.kind === 'node') {
      onChooseStart(hit.id)
      setSelection(null)
      return
    }
    setSelection(hit)
    setEditorOpen(hit !== null)
    if (hit?.kind === 'edge') setWeight(String(graph.edges.find(({ id }) => id === hit.id)?.weight ?? 1))
  }
  const saveWeight = () => {
    if (!selectedEdge) return
    const next = weight.trim() && setEdgeWeight(graph, selectedEdge.id, Number(weight))
    if (!next) return setError('Enter a valid weight.')
    setGraph(next)
    setError('')
    setEditorOpen(false)
  }
  const removeSelection = () => {
    if (!selection) return
    const next = selection.kind === 'node' ? deleteNode(graph, selection.id) : deleteEdge(graph, selection.id)
    if (!next) return
    setGraph(next)
    setSelection(null)
    setError('')
    setEditorOpen(false)
  }

  const onDragNode = (id: string) => {
    if (!tool) {
      setSelection((current) => current?.kind === 'node' && current.id === id ? current : { kind: 'node', id })
      setError('')
    }
  }
  const clearEditor = useCallback(() => {
    setTool(null)
    setSource(null)
    setSelection(null)
    setError('')
  }, [])
  const resetEditor = () => {
    setPlacement(null)
    chooseTool(null)
  }

  return {
    tool, choosingStart, chooseTool, clearEditor, resetEditor,
    canvas: {
      placement,
      selection: source ? { kind: 'node' as const, id: source } : selection,
      editing: tool !== null || choosingStart,
      onPick: pick,
      onDragNode,
    },
    dialog: {
      nodes: graph.nodes, tool, editorOpen, selectedEdge, selectedNode, selection, nodeLabel,
      nodeName, nextNode, source, target, weight, error, chooseTool, connectNodes, saveWeight,
      removeSelection, setEditorOpen, setNodeName, setSource, setTarget, setWeight, setError,
    },
  }
}
