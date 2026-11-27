import { useEffect, useState } from 'react'
import { GraphCanvas } from './GraphCanvas'
import { demoGraph } from './graph'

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

function App() {
  const [paused, setPaused] = useState(false)
  const [showWeights, setShowWeights] = useState(true)
  const [resetSignal, setResetSignal] = useState(0)
  const [fitSignal, setFitSignal] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
      if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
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

  return (
    <main className="app-shell">
      <GraphCanvas
        graph={demoGraph}
        paused={paused}
        showWeights={showWeights}
        resetSignal={resetSignal}
        fitSignal={fitSignal}
        onSelectionChange={setSelectedId}
      />

      <div className="toolbar" aria-label="Canvas controls">
        <span className="wordmark">graphn</span>
        <span className="toolbar-divider" aria-hidden="true" />
        <span className="selection-readout" aria-live="polite">{selectedId ? `node ${selectedId.toUpperCase()}` : 'weighted graph'}</span>
        <span className="toolbar-spacer" />
        <button className="tool-button" type="button" onClick={() => setPaused((value) => !value)} aria-label={paused ? 'Resume layout' : 'Pause layout'} title={`${paused ? 'Resume' : 'Pause'} layout · Space`}>
          <PauseIcon paused={paused} />
        </button>
        <button className="tool-button" type="button" onClick={() => setResetSignal((value) => value + 1)} aria-label="Reset layout" title="Reset layout · R">
          <ResetIcon />
        </button>
        <button className="tool-button" type="button" onClick={() => setFitSignal((value) => value + 1)} aria-label="Fit graph to view" title="Fit graph · F">
          <FitIcon />
        </button>
        <button className={`tool-button text-button ${showWeights ? 'is-active' : ''}`} type="button" onClick={() => setShowWeights((value) => !value)} aria-pressed={showWeights} title="Toggle edge weights · W">
          w
        </button>
      </div>

      <p id="canvas-help" className="canvas-help">
        drag to place nodes · drag empty space to pan · scroll to zoom
      </p>
    </main>
  )
}

export default App
