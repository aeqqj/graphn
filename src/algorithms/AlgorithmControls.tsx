import { useState } from 'react'
import type { GraphNode } from '../graph/model/graph'
import { PLAYBACK_SPEED_RANGE } from '../settings/settings'
import { Modal } from '../shared/ui/Modal'
import { RangeInput } from '../shared/ui/RangeInput'
import { algorithmGroups, algorithmLabels, needsStartNode, type AlgorithmMode } from './algorithm-modes'
import type { Playback } from './use-playback'

type Props = {
  nodes: GraphNode[]
  mode: AlgorithmMode
  startNodeId: string | null
  startDisabled: boolean
  playback: Playback
  playbackSpeed: number
  onPlaybackSpeedChange: (speed: number) => void
  forwardLabel?: string
  treeOpen: boolean
  onModeChange: (mode: AlgorithmMode) => void
  onStartChange: (id: string | null) => void
  toggleTree?: () => void
}

const pickerLabels = { ...algorithmLabels, bfs: 'Breadth-first search', dfs: 'Depth-first search' }

function PickerOption({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button className="tool-button label-button algorithm-picker-option" type="button" aria-pressed={selected} onClick={onClick}>
      <span>{label}</span>
      {selected && <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m3 8 3 3 7-7" /></svg>}
    </button>
  )
}

export function AlgorithmControls({
  nodes, mode, startNodeId, startDisabled, playback, playbackSpeed, onPlaybackSpeedChange, forwardLabel = 'Step', treeOpen,
  onModeChange, onStartChange, toggleTree,
}: Props) {
  const [picker, setPicker] = useState<'algorithm' | 'start' | null>(null)
  const { index, lastIndex, playing, seek, togglePlaying, restart } = playback
  const startNode = nodes.find(({ id }) => id === startNodeId)
  const chooseStart = (id: string | null) => {
    setPicker(null)
    if (id !== startNodeId) onStartChange(id)
  }
  const renderMode = (option: AlgorithmMode) => (
    <PickerOption key={option} label={pickerLabels[option]} selected={mode === option}
      onClick={() => {
        setPicker(null)
        if (option !== mode) onModeChange(option)
      }} />
  )

  return (
    <div className="algorithm-strip" role="group" aria-label="Algorithm controls">
      <div className="algorithm-setup">
        <button className="tool-button label-button algorithm-picker-trigger" type="button" aria-haspopup="dialog"
          aria-label={`Choose algorithm, current mode ${algorithmLabels[mode]}`} onClick={() => setPicker('algorithm')}>
          <span className="algorithm-picker-label">Algorithm</span>
          <span className="algorithm-picker-value">{algorithmLabels[mode]}</span>
        </button>
        {needsStartNode(mode) && nodes.length > 0 && (
          <button className="tool-button label-button algorithm-picker-trigger" type="button" aria-haspopup="dialog" disabled={startDisabled}
            aria-label={startNode ? `Choose start node, current node ${startNode.label}` : 'Choose start node'} onClick={() => setPicker('start')}>
            <span className={startNode ? 'algorithm-picker-label' : undefined}>{startNode ? 'Start node' : 'Choose start node'}</span>
            {startNode && <span className="algorithm-picker-value">{startNode.label}</span>}
          </button>
        )}
      </div>
      {mode !== 'explore' && (
        <div className="algorithm-playback" role="group" aria-label="Algorithm playback">
          <button className="tool-button label-button" type="button" disabled={index === 0} onClick={() => seek(index - 1)}>Back</button>
          <button className={`tool-button label-button${mode === 'prim' ? ' prim-forward' : ''}`} type="button"
            disabled={index >= lastIndex} onClick={() => seek(index + 1)}>{forwardLabel}</button>
          <button className="tool-button label-button algorithm-play" type="button"
            disabled={index >= lastIndex} onClick={togglePlaying}>{playing ? 'Pause' : 'Play'}</button>
          <div className="flex items-center gap-1 max-[940px]:flex-[1_0_max-content]">
            <button className="tool-button label-button" type="button" disabled={!playing && index === 0} onClick={restart}>Restart</button>
            {(playing || index > 0) && (
              <label className="flex w-[7rem] items-center gap-2 px-1">
                <span className="sr-only">Playback speed</span>
                <RangeInput {...PLAYBACK_SPEED_RANGE} value={playbackSpeed} aria-valuetext={`${playbackSpeed}×`}
                  onChange={(event) => onPlaybackSpeedChange(event.currentTarget.valueAsNumber)} />
                <span className="w-[3.2em] shrink-0 text-end tabular-nums" aria-hidden="true">{playbackSpeed}×</span>
              </label>
            )}
          </div>
        </div>
      )}
      {toggleTree && (
        <button className="tool-button label-button algorithm-side-action" type="button" aria-expanded={treeOpen}
          aria-controls="mst-tree-content" aria-label={treeOpen ? 'Hide tree' : 'Show tree'} onClick={toggleTree}>
          <span className="mst-toggle-full">{treeOpen ? 'Hide tree' : 'Show tree'}</span>
          <span className="mst-toggle-short">Tree</span>
        </button>
      )}
      <Modal open={picker !== null} title={picker === 'start' ? 'Choose start node' : 'Choose algorithm'}
        className="algorithm-picker" onDismiss={() => setPicker(null)}>
        {picker === 'start' ? <>
          <div className="algorithm-picker-options start-node-options">
            {nodes.map(({ id, label }) => <PickerOption key={id} label={label} selected={id === startNodeId} onClick={() => chooseStart(id)} />)}
          </div>
          {startNode && <button className="tool-button label-button start-node-clear" type="button" onClick={() => chooseStart(null)}>Clear start node</button>}
        </> : <>
          {renderMode('explore')}
          {algorithmGroups.map(({ label, modes }) => (
            <fieldset key={label} className="algorithm-picker-group">
              <legend>{label}</legend>
              <div className="algorithm-picker-options">{modes.map(renderMode)}</div>
            </fieldset>
          ))}
        </>}
      </Modal>
    </div>
  )
}
