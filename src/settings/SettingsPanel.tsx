import { useId, useRef } from 'react'
import { DEFAULT_SETTINGS, GRAPH_TEXT_SIZE_RANGE, type FontChoice, type GraphnSettings } from './settings'
import './settings.css'

type SettingsPanelProps = {
  settings: GraphnSettings
  onChange: (settings: GraphnSettings) => void
}

const fontOptions: readonly (readonly [FontChoice, string])[] = [
  ['plex', 'Plex Sans'],
  ['system', 'System'],
  ['mono', 'Plex Mono'],
]

function SettingSelect<T extends string | number>({ label, value, options, onChange }: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (value: T) => void
}) {
  return (
    <label className="graphn-settings-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => {
        const option = options.find(([key]) => String(key) === event.currentTarget.value)
        if (option) onChange(option[0])
      }}>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
  )
}

function TextSizeSlider({ label, value, onChange }: {
  label: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <label className="graphn-settings-field">
      <span>{label}</span>
      <span className="graphn-settings-range">
        <input type="range" {...GRAPH_TEXT_SIZE_RANGE} step={1} value={value}
          aria-valuetext={`${value}%`}
          onChange={(event) => onChange(event.currentTarget.valueAsNumber)} />
        <span aria-hidden="true">{value}%</span>
      </span>
    </label>
  )
}

export default function SettingsPanel({ settings, onChange }: SettingsPanelProps) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  return (
    <>
      <button
        ref={trigger}
        className="tool-button label-button"
        type="button"
        aria-haspopup="dialog"
        aria-controls={id}
        onClick={() => dialog.current?.showModal()}
      >Settings</button>
      <dialog
        ref={dialog}
        id={id}
        className="graphn-settings"
        aria-labelledby={`${id}-title`}
        onClose={() => trigger.current?.focus()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <h2 id={`${id}-title`}>Settings</h2>
        <div className="graphn-settings-fields">
          <SettingSelect label="Interface font" value={settings.interfaceFont} options={fontOptions}
            onChange={(interfaceFont) => onChange({ ...settings, interfaceFont })} />
          <SettingSelect label="Graph font" value={settings.labelFont} options={fontOptions}
            onChange={(labelFont) => onChange({ ...settings, labelFont })} />
          <TextSizeSlider label="Node label size" value={settings.nodeLabelSize}
            onChange={(nodeLabelSize) => onChange({ ...settings, nodeLabelSize })} />
          <TextSizeSlider label="Edge weight size" value={settings.edgeWeightSize}
            onChange={(edgeWeightSize) => onChange({ ...settings, edgeWeightSize })} />
          <SettingSelect label="UI size" value={settings.uiScale} options={[[1, '100%'], [1.15, '115%'], [1.3, '130%']]}
            onChange={(uiScale) => onChange({ ...settings, uiScale })} />
          <SettingSelect label="Playback speed" value={settings.playbackSpeed} options={[[0.5, '0.5×'], [1, '1×'], [2, '2×']]}
            onChange={(playbackSpeed) => onChange({ ...settings, playbackSpeed })} />
        </div>
        <div className="graphn-settings-actions">
          <button className="tool-button label-button" type="button" onClick={() => onChange({ ...DEFAULT_SETTINGS })}>
            Reset defaults
          </button>
          <button className="tool-button label-button graphn-settings-done" type="button" onClick={() => dialog.current?.close()}>
            Done
          </button>
        </div>
      </dialog>
    </>
  )
}
