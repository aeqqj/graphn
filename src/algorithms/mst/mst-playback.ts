import type { MstFrame } from './mst'

type MstPlaybackStep = {
  frameIndex: number
  primComparison?: NonNullable<MstFrame['primComparisons']>[number]
}

export function buildMstPlayback(frames: readonly MstFrame[]): MstPlaybackStep[] {
  return frames.flatMap(({ primComparisons }, frameIndex) => [
    ...(primComparisons ?? []).map((primComparison) => ({ frameIndex, primComparison })),
    { frameIndex },
  ])
}
