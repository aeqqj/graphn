import { useState } from 'react'
import { Modal } from '../../shared/ui/Modal'
import type { RandomGraphOptions } from '../model/random-graph'

type Props = { onGenerate: (options: RandomGraphOptions) => void }

export function GraphRandomizer({ onGenerate }: Props) {
  const [open, setOpen] = useState(false)
  const [countMode, setCountMode] = useState<'fixed' | 'range'>('fixed')
  const [nodeCount, setNodeCount] = useState(8)
  const [countMin, setCountMin] = useState(5)
  const [countMax, setCountMax] = useState(15)
  const [weightMin, setWeightMin] = useState(1)
  const [weightMax, setWeightMax] = useState(10)
  const [weightDistribution, setWeightDistribution] = useState<'uniform' | 'triangular'>('uniform')
  const [density, setDensity] = useState(35)
  const generate = () => onGenerate({ nodeCount: countMode === 'fixed' ? nodeCount : { min: countMin, max: countMax }, density, weightMin, weightMax, weightDistribution })

  return (
    <div className="graph-randomizer">
      <button type="button" className="tool-button label-button randomize-button" onClick={() => setOpen(true)}
        aria-haspopup="dialog" title="Choose node count and weight distribution">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M3 6h3c5 0 7 12 12 12h3M17 14l4 4-4 4M3 18h3c2 0 3.5-2 5-5M13 9c1.5-2 3-3 5-3h3M17 2l4 4-4 4" />
        </svg>
        Randomize
      </button>
      <Modal open={open} title="Random graph" className="randomizer-modal" onDismiss={() => setOpen(false)}>
        <form className="randomizer-form" onSubmit={(event) => { event.preventDefault(); generate(); setOpen(false) }}>
          <div className="randomizer-fields">
            <fieldset className="randomizer-section">
              <legend>Node count</legend>
              <div className="segmented-control">
                <label><input type="radio" name="count-mode" checked={countMode === 'fixed'} onChange={() => setCountMode('fixed')} /><span>Fixed count</span></label>
                <label><input type="radio" name="count-mode" checked={countMode === 'range'} onChange={() => setCountMode('range')} /><span>Random range</span></label>
              </div>
              {countMode === 'fixed' ? <label className="creation-field">Number of nodes
                <input type="number" min={2} max={60} required value={Number.isNaN(nodeCount) ? '' : nodeCount} onChange={(event) => setNodeCount(event.currentTarget.valueAsNumber)} />
              </label> : <div className="range-fields">
                <label className="creation-field">Minimum nodes<input type="number" min={2} max={60} required value={Number.isNaN(countMin) ? '' : countMin} onChange={(event) => setCountMin(event.currentTarget.valueAsNumber)} /></label>
                <label className="creation-field">Maximum nodes<input type="number" min={countMin || 2} max={60} required value={Number.isNaN(countMax) ? '' : countMax} onChange={(event) => setCountMax(event.currentTarget.valueAsNumber)} /></label>
              </div>}
            </fieldset>
            <fieldset className="randomizer-section">
              <legend>Edge weights</legend>
              <div className="range-fields">
                <label className="creation-field">Minimum weight<input type="number" min={-999} max={999} required value={Number.isNaN(weightMin) ? '' : weightMin} onChange={(event) => setWeightMin(event.currentTarget.valueAsNumber)} /></label>
                <label className="creation-field">Maximum weight<input type="number" min={Number.isFinite(weightMin) ? weightMin : -999} max={999} required value={Number.isNaN(weightMax) ? '' : weightMax} onChange={(event) => setWeightMax(event.currentTarget.valueAsNumber)} /></label>
              </div>
              <label className="creation-field distribution-field">Distribution
                <select aria-label="Weight distribution" value={weightDistribution} onChange={(event) => setWeightDistribution(event.target.value as typeof weightDistribution)}>
                  <option value="uniform">Uniform</option>
                  <option value="triangular">Middle-weighted</option>
                </select>
              </label>
            </fieldset>
            <label className="randomizer-field">
              <span>Connection density <output>{density}%</output></span>
              <input type="range" min={0} max={100} step={5} value={density} onChange={(event) => setDensity(event.currentTarget.valueAsNumber)} />
            </label>
          </div>
          <div className="randomizer-actions">
            <p className="creation-hint">Replaces the current graph.</p>
            <button type="submit" className="tool-button label-button primary-button">Generate graph</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
