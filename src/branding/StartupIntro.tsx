import { useEffect, useId, useState, type CSSProperties } from 'react'
import './startup-intro.css'

const INTRO_DURATION = 2200
const pathNodes = [[16, 64], [51, 39], [86, 54], [111, 19]] as const
const offPathNodes = [[36, 14], [61, 84]] as const
const branches = [
  [16, 64, -42, 42], [36, 14, -18, -22], [36, 14, 18, -50],
  [51, 39, 85, -35], [111, 19, 145, -20], [111, 19, 170, 40],
  [86, 54, 137, 110], [61, 84, 78, 138], [16, 64, -15, 112],
] as const
const delay = (ms: number): CSSProperties => ({ '--spawn-delay': `${ms}ms` }) as CSSProperties

export function StartupIntro() {
  const clipId = useId()
  const [visible, setVisible] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    if (!visible) return
    const finish = () => setVisible(false)
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncMotion = () => { if (motion.matches) finish() }
    const onVisibility = () => { if (document.hidden) finish() }
    const timer = window.setTimeout(finish, INTRO_DURATION + 100)
    window.addEventListener('pointerdown', finish, { capture: true, once: true })
    window.addEventListener('keydown', finish, { capture: true, once: true })
    document.addEventListener('visibilitychange', onVisibility)
    motion.addEventListener('change', syncMotion)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', finish, true)
      window.removeEventListener('keydown', finish, true)
      document.removeEventListener('visibilitychange', onVisibility)
      motion.removeEventListener('change', syncMotion)
    }
  }, [visible])

  if (!visible) return null
  return (
    <div className="startup-intro" aria-hidden="true" inert onAnimationEnd={(event) => {
      if (event.target === event.currentTarget) setVisible(false)
    }}>
      <div className="startup-scene">
        <svg className="startup-logo" viewBox="0 0 373 98" fill="none">
          <defs><clipPath id={clipId}><rect x="135" width="238" height="98" /></clipPath></defs>
          <g className="startup-graph">
            <g className="startup-branches" stroke="#6B7280" strokeWidth="2" strokeLinecap="round">
              {branches.map(([x1, y1, x2, y2], index) => <g key={index}>
                <path className="startup-edge" d={`M${x1} ${y1}L${x2} ${y2}`} pathLength="1" style={delay(260 + index * 55)} />
                <circle className="startup-node" cx={x2} cy={y2} r="4" fill="#6B7280" stroke="none" style={delay(400 + index * 55)} />
              </g>)}
            </g>
            <g stroke="#6B7280" strokeWidth="2" strokeLinecap="round">
              <path className="startup-edge" d="M16 64L36 14L51 39" pathLength="1" style={delay(300)} />
              <path className="startup-edge" d="M51 39L61 84L86 54" pathLength="1" style={delay(500)} />
            </g>
            {offPathNodes.map(([cx, cy], index) => <circle key={index} className="startup-node" cx={cx} cy={cy} r="6" fill="#6B7280" style={delay(330 + index * 190)} />)}
            <g stroke="#4F46E5" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
              {pathNodes.slice(1).map(([x, y], index) => <path key={index} className="startup-edge" pathLength="1"
                d={`M${pathNodes[index][0]} ${pathNodes[index][1]}L${x} ${y}`} style={delay(180 + index * 190)} />)}
            </g>
            {pathNodes.map(([cx, cy], index) => <circle key={index} className="startup-node" cx={cx} cy={cy} r="8" fill="#4F46E5" style={delay(index * 190)} />)}
          </g>
          <image className="startup-wordmark" href="/brand/graphn-logo-dark.svg" width="373" height="98" clipPath={`url(#${clipId})`} />
        </svg>
      </div>
    </div>
  )
}
