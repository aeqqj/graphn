import { useEffect, useState } from 'react'

export type Playback = {
  index: number
  lastIndex: number
  playing: boolean
  seek: (index: number) => void
  togglePlaying: () => void
  restart: () => void
}

export function usePlayback(lastIndex: number, speed: number, stepDelay: number | ((index: number) => number)): Playback {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const delay = typeof stepDelay === 'number' ? stepDelay : stepDelay(index)

  useEffect(() => {
    if (!playing || index >= lastIndex) return
    const timer = window.setTimeout(() => {
      setIndex(index + 1)
      if (index + 1 === lastIndex) setPlaying(false)
    }, delay / speed)
    return () => window.clearTimeout(timer)
  }, [playing, index, lastIndex, speed, delay])

  const seek = (next: number) => {
    setPlaying(false)
    setIndex(next)
  }

  return { index, lastIndex, playing, seek, restart: () => seek(0), togglePlaying: () => setPlaying((value) => !value) }
}
