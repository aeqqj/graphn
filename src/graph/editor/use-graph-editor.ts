import { useCallback, useMemo, useState } from 'react'
import type { GraphModel } from '../model/graph'
import { addEdge, addNode, deleteEdge, deleteNode, setEdgeWeight } from '../model/graph-editing'
import type { GraphPoint, GraphSelection } from '../rendering/GraphCanvas'
import type { NodePlacement } from '../rendering/force-data'

export type EditTool = 'add' | null

type Options = {
  graph: GraphModel
  setGraph: (graph: GraphModel) => void
  onRenameNode: (id: string, label: string) => boolean
  showEdgeWeights: () => void
  onChooseStart?: (id: string) => void
}

export function useGraphEditor({ graph, setGraph, onRenameNode, showEdgeWeights, onChooseStart }: Options) {
  const [placement, setPlacement] = useState<NodePlacement | null>(null)
  const [tool, setTool] = useState<EditTool>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [connection, setConnection] = useState<{ source: string; target: string } | null>(null)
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
    setConnection(null)
    setNodeName('')
    setSelection(null)
    setError('')
  }
  const openConnection = (source: string, target: string) => {
    if (source === target) return 'Choose a different node. Esc to cancel.'
    if (graph.edges.some((edge) => (edge.source === source && edge.target === target) || (edge.source === target && edge.target === source))) {
      return 'These nodes are already connected. Choose another node.'
    }
    setConnection({ source, target })
    setSelection(null)
    setWeight('1')
    setError('')
    setEditorOpen(true)
  }
  const connectNodes = () => {
    if (!connection) return
    if (!weight.trim() || !Number.isFinite(Number(weight))) return setError('Enter a valid weight.')
    const next = addEdge(graph, connection.source, connection.target, Number(weight))
    if (!next) return setError('These nodes cannot be connected.')
    setGraph(next)
    showEdgeWeights()
    setSelection({ kind: 'edge', id: next.edges[next.edges.length - 1].id })
    setConnection(null)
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
    if (choosingStart && hit?.kind === 'node') {
      onChooseStart(hit.id)
      setSelection(null)
      return
    }
    setSelection(hit)
    setEditorOpen(hit !== null)
    if (hit?.kind === 'node') setNodeName(nodeLabel(hit.id))
    if (hit?.kind === 'edge') setWeight(String(graph.edges.find(({ id }) => id === hit.id)?.weight ?? 1))
  }
  const saveNodeName = () => {
    if (!selectedNode) return
    if (!onRenameNode(selectedNode, nodeName)) return setError('Enter a node label.')
    setError('')
    setEditorOpen(false)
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
    setConnection(null)
    setEditorOpen(false)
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
      selection,
      editing: tool !== null || choosingStart,
      canConnect: !tool && !editorOpen && graph.nodes.length > 1,
      onConnect: openConnection,
      onPick: pick,
      onDragNode,
    },
    dialog: {
      tool, editorOpen, selectedEdge, selectedNode, selection, nodeLabel,
      nodeName, nextNode, connection, weight, error, chooseTool, connectNodes, saveNodeName, saveWeight,
      removeSelection, setEditorOpen, setNodeName, setWeight, setError,
    },
  }
}
