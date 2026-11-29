import type { ComponentPropsWithoutRef, CSSProperties } from 'react'
import '../../styles/range.css'

type Props = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'min' | 'max' | 'value'> & { min: number; max: number; value: number }

export function RangeInput({ min, max, value, className = '', style, ...props }: Props) {
  const progress = max > min ? Math.min(100, Math.max(0, (value - min) / (max - min) * 100)) : 0

  return <input {...props} className={`range-control ${className}`} type="range" min={min} max={max} value={value}
    style={{ ...style, '--range-progress': `${progress}%` } as CSSProperties} />
}
