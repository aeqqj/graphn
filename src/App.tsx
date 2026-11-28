import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { GraphCanvas, type GraphCanvasProps, type GraphPoint, type GraphSelection } from './GraphCanvas'
import { GraphCanvas3D } from './GraphCanvas3D'
import type { NodePlacement } from './force-data'
import { addEdge, addNode, deleteEdge, deleteNode, setEdgeWeight } from './graph-editing'
import { demoGraph, type GraphModel } from './graph'
import { karateClubGraph } from './karate-club'
import { lesMiserablesGraph } from './les-miserables'
import { MstDetails, MstInspector } from './MstInspector'
import { buildMstTimeline, type MstAlgorithm } from './mst'
import type { MstHighlights } from './mst-highlights'
import { buildMstPlayback } from './mst-playback'
import SettingsPanel from './SettingsPanel'
import { FONT_FAMILIES, loadSettings, saveSettings, type GraphnSettings } from './settings'

function PauseIcon({ paused }: { paused: boolean }) {
  return paused ? (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5.8v12.4a1 1 0 0 0 1.5.86l9.3-6.2a1 1 0 0 0 0-1.72l-9.3-6.2A1 1 0 0 0 8 5.8Z" />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      <path d="M7 5.5A1.5 1.5 0 0 1 8.5 4h1A1.5 1.5 0 0 1 11 5.5v13A1.5 1.5 0 0 1 9.5 20h-1A1.5 1.5 0 0 1 7 18.5v-13Zm6 0A1.5 1.5 0 0 1 14.5 4h1A1.5 1.5 0 0 1 17 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-1a1.5 1.5 0 0 1-1.5-1.5v-13Z" />
    </svg>
  )
}

function ResetIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path strokeLinecap="round" d="M4 12a8 8 0 1 0 2.34-5.66L4 8.68" /><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v4.68h4.68" /></svg>
}

function FitIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path strokeLinecap="round" d="M8 4H5a1 1 0 0 0-1 1v3M16 4h3a1 1 0 0 1 1 1v3M8 20H5a1 1 0 0 1-1-1v-3M16 20h3a1 1 0 0 1 1-1v-3" /><circle cx="12" cy="12" r="3.5" /></svg>
}

type EditTool = 'add' | 'connect' | null

const presets = {
  sample: { label: 'Small sample', graph: demoGraph },
  karate: { label: 'Zachary’s Karate Club', graph: karateClubGraph },
  lesMis: { label: 'Les Misérables', graph: lesMiserablesGraph },
}
type Preset = keyof typeof presets

function App() {
  const [settings, setSettings] = useState(loadSettings)
  const changeSettings = (next: GraphnSettings) => {
    setSettings(next)
    saveSettings(next)
  }
  const interfaceFonts = FONT_FAMILIES[settings.interfaceFont]
  const labelFonts = useMemo(() => ({
    ...FONT_FAMILIES[settings.labelFont],
    textScale: settings.graphTextSize / 100,
  }), [settings.labelFont, settings.graphTextSize])
  const uiStyle = {
    '--ui-font': interfaceFonts.text,
    '--ui-numbers': interfaceFonts.numbers,
    '--ui-scale': settings.uiScale,
  } as CSSProperties
  const [preset, setPreset] = useState<Preset>('sample')
  const [edits, setEdits] = useState<Partial<Record<Preset, GraphModel>>>({})
  const graph = edits[preset] ?? presets[preset].graph
  const [algorithm, setAlgorithm] = useState<MstAlgorithm | 'explore'>('explore')
  const [startNodeId, setStartNodeId] = useState<string | null>(null)
  const [mstIndex, setMstIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [treeOpen, setTreeOpen] = useState(true)
  const [previewRun, setPreviewRun] = useState(0)
  const moveMst = (index: number) => { setPlaying(false); setMstIndex(index) }
  const restartMst = () => { moveMst(0); setPreviewRun((run) => run + 1) }
  const changeStart = (id: string | null) => { restartMst(); setStartNodeId(id) }
  const setGraph = (next: GraphModel) => {
    changeStart(null)
    setEdits((current) => ({ ...current, [preset]: next }))
  }
  const frames = useMemo(() => algorithm !== 'explore' && graph.nodes.length ? buildMstTimeline(graph, algorithm, startNodeId ?? undefined) : [],
    [graph, algorithm, startNodeId])
  const playback = useMemo(() => buildMstPlayback(frames), [frames])
  const lastIndex = playback.length - 1
  const { frameIndex, primComparison } = playback[mstIndex] ?? { frameIndex: 0 }
  const frame = frames[frameIndex]
  const nextStep = playback[mstIndex + 1]
  const nextPhase = nextStep && frames[nextStep.frameIndex]?.phase
  let forwardLabel = 'Step'
  if (algorithm === 'prim') {
    if (nextStep?.primComparison) forwardLabel = 'Check next edge'
    else if (nextPhase === 'consider') forwardLabel = 'Show winner'
    else if (nextPhase === 'accept') forwardLabel = 'Add edge'
    else if (nextPhase === 'done') forwardLabel = 'Finish'
  }
  const candidateId = frame?.phase === 'consider' ? primComparison?.edgeId ?? frame.edgeId : null
  const mstHighlights = useMemo<MstHighlights | undefined>(() => frame && ({
    acceptedEdgeIds: new Set(frame.acceptedEdgeIds),
    candidateEdgeId: candidateId,
    rejectedEdgeId: frame.phase === 'reject' ? frame.edgeId : null,
    startNodeId,
  }), [frame, candidateId, startNodeId])

  useEffect(() => {
    if (!playing || mstIndex >= lastIndex) return
    const delay = primComparison ? 120
      : frame?.phase === 'consider' ? (frame.primComparisons?.length ? 250 : 650)
      : frame?.phase === 'reject' ? 350 : 500
    const timer = window.setTimeout(() => {
      setMstIndex(mstIndex + 1)
      if (mstIndex + 1 === lastIndex) setPlaying(false)
    }, delay / settings.playbackSpeed)
    return () => window.clearTimeout(timer)
  }, [playing, mstIndex, lastIndex, frame, primComparison, settings.playbackSpeed])

  const [is3D, setIs3D] = useState(false)
  const [viewMessage, setViewMessage] = useState('')
  const [placement, setPlacement] = useState<NodePlacement | null>(null)
  const [tool, setTool] = useState<EditTool>(null)
  const [source, setSource] = useState<string | null>(null)
  const [weight, setWeight] = useState('1')
  const [error, setError] = useState('')
  const [paused, setPaused] = useState(false)
  const [showWeights, setShowWeights] = useState(false)
  const [resetSignal, setResetSignal] = useState(0)
  const [fitSignal, setFitSignal] = useState(0)
  const [selection, setSelection] = useState<GraphSelection>(null)
  const nodeLabel = (id: string) => graph.nodes.find((node) => node.id === id)?.label ?? id
  const selectedEdge = selection?.kind === 'edge' ? graph.edges.find(({ id }) => id === selection.id) : undefined
  const selectedNode = selection?.kind === 'node' ? selection.id : null
  const choosingStart = algorithm === 'prim' && startNodeId === null && !tool && graph.nodes.length > 0

  const chooseTool = (next: EditTool) => {
    setTool(next)
    setSource(null)
    setSelection(null)
    setError('')
    if (next === 'connect') setWeight('1')
  }
  const pick = (hit: GraphSelection, point: GraphPoint) => {
    setError('')
    if (tool === 'add') {
      if (hit) return
      const next = addNode(graph)
      const id = next.nodes[next.nodes.length - 1].id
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
      if (hit.id === source) return setError('Choose a different node.')
      if (!weight.trim() || !Number.isFinite(Number(weight))) return setError('Enter a valid weight.')
      const next = addEdge(graph, source, hit.id, Number(weight))
      if (!next) return setError('These nodes are already connected.')
      setGraph(next)
      setSelection({ kind: 'edge', id: next.edges[next.edges.length - 1].id })
      setSource(null)
      setTool(null)
      return
    }
    if (choosingStart && hit?.kind === 'node') {
      changeStart(hit.id)
      setSelection(null)
      return
    }
    setSelection(hit)
    if (hit?.kind === 'edge') setWeight(String(graph.edges.find(({ id }) => id === hit.id)?.weight ?? 1))
  }
  const saveWeight = () => {
    if (!selectedEdge) return
    const next = weight.trim() && setEdgeWeight(graph, selectedEdge.id, Number(weight))
    if (!next) return setError('Enter a valid weight.')
    setGraph(next)
    setError('')
  }
  const removeSelection = () => {
    if (!selection) return
    const next = selection.kind === 'node' ? deleteNode(graph, selection.id) : deleteEdge(graph, selection.id)
    if (!next) return
    setGraph(next)
    setSelection(null)
    setError('')
  }

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTool(null)
        setSource(null)
        setSelection(null)
        setError('')
        return
      }
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement ||
          event.target instanceof HTMLSelectElement) return
      if (event.key === ' ' && !(event.target instanceof HTMLElement && event.target.closest('button, .mst-details-scroll'))) {
        event.preventDefault()
        setPaused((value) => !value)
      }
      if (event.key.toLowerCase() === 'r') setResetSignal((value) => value + 1)
      if (event.key.toLowerCase() === 'f') setFitSignal((value) => value + 1)
      if (event.key.toLowerCase() === 'w') setShowWeights((value) => !value)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  const canvasProps: GraphCanvasProps = {
    graph,
    placement,
    selection: source ? { kind: 'node', id: source } : selection,
    editing: tool !== null || choosingStart,
    mstHighlights,
    paused,
    showWeights,
    labelFonts,
    resetSignal,
    fitSignal,
    onPick: pick,
    onDragNode: (id) => {
      if (!tool) {
        setSelection((current) => current?.kind === 'node' && current.id === id ? current : { kind: 'node', id })
        setError('')
      }
    },
  }

  return (
    <main className={`app-shell${algorithm !== 'explore' ? ' has-mst-panels' : ''}`} style={uiStyle}>
      <div className={`graph-workspace${algorithm !== 'explore' && treeOpen ? ' has-mst-tree' : ''}`}>
      {is3D ? (
        <GraphCanvas3D key={preset} {...canvasProps} onUnavailable={() => {
          setIs3D(false)
          setViewMessage('3D is unavailable. Switched back to 2D.')
        }} />
      ) : <GraphCanvas key={preset} {...canvasProps} />}

      <div className="canvas-controls">
      <div className="toolbar">
        <div className="graph-view" role="group" aria-label="Graph view">
          <span className="wordmark">graphn</span>
          <div className="view-tools">
            <select className="preset-select" aria-label="Graph preset" value={preset} onChange={(event) => {
              changeStart(null)
              setPreset(event.target.value as Preset)
              setPlacement(null)
              chooseTool(null)
            }}>
              {Object.entries(presets).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <button className="tool-button label-button" type="button" aria-pressed={is3D} aria-label="3D view" onClick={() => {
              setIs3D(!is3D)
              setViewMessage('')
            }}>3D</button>
            <SettingsPanel settings={settings} onChange={changeSettings} />
          </div>
        </div>
        <div className="canvas-tools" role="group" aria-label="Graph editing">
          <button className="tool-button label-button" type="button" aria-pressed={tool === 'add'} onClick={() => chooseTool(tool === 'add' ? null : 'add')}>Add node</button>
          <button className="tool-button label-button" type="button" aria-pressed={tool === 'connect'} onClick={() => chooseTool(tool === 'connect' ? null : 'connect')}>Connect</button>
        </div>
        <div className="canvas-tools canvas-layout-tools" role="group" aria-label="Graph layout">
          <button className="tool-button" type="button" onClick={() => setPaused((value) => !value)} aria-label={paused ? 'Resume layout' : 'Pause layout'} title={`${paused ? 'Resume' : 'Pause'} layout · Space`}>
            <PauseIcon paused={paused} />
          </button>
          <button className="tool-button" type="button" onClick={() => setResetSignal((value) => value + 1)} aria-label="Reset layout" title="Reset layout · R">
            <ResetIcon />
          </button>
          <button className="tool-button" type="button" onClick={() => setFitSignal((value) => value + 1)} aria-label="Fit graph to view" title="Fit graph · F">
            <FitIcon />
          </button>
          <button className="tool-button text-button" type="button" onClick={() => setShowWeights((value) => !value)} aria-pressed={showWeights} aria-label="Show edge weights" title="Toggle edge weights · W">
            w
          </button>
        </div>
      </div>
      {(tool || selection) && (
        <div className="editor-row">
          <span role="status">
            {tool === 'add' ? 'Click empty canvas to place a node.' : tool === 'connect' ?
              (source ? `Connect ${nodeLabel(source)} to…` : 'Select the first node.') :
              selectedEdge ? `${nodeLabel(selectedEdge.source)}–${nodeLabel(selectedEdge.target)}` :
              selectedNode ? `Node ${nodeLabel(selectedNode)}` : null}
          </span>
          {tool === 'connect' && (
            <label className="weight-field">Weight <input aria-label="Edge weight" type="number" step="any" value={weight} onChange={(event) => { setWeight(event.target.value); setError('') }} /></label>
          )}
          {selectedEdge && (
            <form className="weight-editor" noValidate onSubmit={(event) => { event.preventDefault(); saveWeight() }}>
              <label className="weight-field">Weight <input aria-label="Edge weight" type="number" step="any" value={weight} onChange={(event) => { setWeight(event.target.value); setError('') }} /></label>
              <button className="tool-button label-button" type="submit">Save</button>
            </form>
          )}
          {tool && <button className="tool-button label-button" type="button" onClick={() => chooseTool(null)}>Cancel</button>}
          {selection && <button className="tool-button label-button delete-button" type="button" onClick={removeSelection}>Delete {selection.kind}</button>}
          {error && <span className="editor-error" role="alert">{error}</span>}
        </div>
      )}
      {viewMessage && <p className="editor-row" role="status">{viewMessage}</p>}
      </div>

      <div className="canvas-footer">
        <p id="canvas-help" className="canvas-help">
          {choosingStart ? 'Click a node to start Prim.' : is3D ? 'click to edit · drag nodes to move · drag empty space to orbit · scroll to zoom' :
            'click nodes or edges to edit · drag to move · scroll to zoom'}
        </p>
      </div>
      {algorithm !== 'explore' && (
        <div className="mst-docks">
          <aside id="mst-inspector" className="mst-inspector" aria-label="Minimum spanning tree" hidden={!treeOpen}>
            {treeOpen && <MstInspector graph={graph} algorithm={algorithm} startNodeId={startNodeId}
              frames={frames} index={frameIndex} playing={playing} previewRun={previewRun} primComparison={primComparison}
              labelFonts={labelFonts} />}
          </aside>
          <MstDetails graph={graph} algorithm={algorithm} frames={frames} index={frameIndex}
            previewRun={previewRun} currentEdgeId={primComparison?.edgeId} />
        </div>
      )}
      </div>
      <div className="algorithm-strip" role="group" aria-label="Algorithm controls">
        <div className="algorithm-setup">
          <div className="algorithm-field">
            <label htmlFor="algorithm-select">Algorithm</label>
            <select id="algorithm-select" className="preset-select" value={algorithm} onChange={(event) => {
              const next = event.target.value as typeof algorithm
              changeStart(null)
              setAlgorithm(next)
              if (algorithm === 'explore') setTreeOpen(true)
              if (next !== 'explore') chooseTool(null)
            }}>
              <option value="explore">Explore</option>
              <option value="kruskal">Kruskal</option>
              <option value="prim">Prim</option>
            </select>
          </div>
          {algorithm === 'prim' && graph.nodes.length > 0 && (
            <div className="algorithm-field mst-start">
              <label htmlFor="prim-start">Start node</label>
              <select id="prim-start" className="preset-select" value={startNodeId ?? ''} onChange={(event) => {
                changeStart(event.target.value || null)
                chooseTool(null)
              }}>
                <option value="">Choose a node</option>
                {graph.nodes.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
            </div>
          )}
        </div>
        {algorithm !== 'explore' && (<>
          <div className="mst-playback" role="group" aria-label="MST playback">
            <button className="tool-button label-button" type="button" disabled={mstIndex === 0} onClick={() => moveMst(mstIndex - 1)}>Back</button>
            <button className={`tool-button label-button${algorithm === 'prim' ? ' mst-prim-forward' : ''}`} type="button"
              disabled={mstIndex >= lastIndex} onClick={() => moveMst(mstIndex + 1)}>{forwardLabel}</button>
            <button className="tool-button label-button mst-play" type="button" data-playing={playing}
              disabled={mstIndex >= lastIndex} onClick={() => setPlaying((value) => !value)}>{playing ? 'Pause' : 'Play'}</button>
            <button className="tool-button label-button" type="button" disabled={!playing && mstIndex === 0} onClick={restartMst}>Restart</button>
          </div>
          <button className="tool-button label-button mst-toggle" type="button" aria-expanded={treeOpen}
            aria-controls="mst-inspector" onClick={() => setTreeOpen(!treeOpen)}>
            {treeOpen ? 'Hide tree' : 'Show tree'}
          </button>
        </>)}
      </div>
    </main>
  )
}

export default App
