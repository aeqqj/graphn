import { useEffect, useState, type CSSProperties } from 'react'
import './startup-intro.css'

const INTRO_DURATION = 1400
const SESSION_KEY = 'graphn.startup-intro-seen'

export function shouldPlayStartupIntro() {
  const navigation = window.performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  try {
    if (window.sessionStorage.getItem(SESSION_KEY)) return false
    window.sessionStorage.setItem(SESSION_KEY, '1')
  } catch {
    // Navigation timing still identifies refreshes when storage is unavailable.
  }
  return (!navigation || navigation.type === 'navigate') && !document.hidden
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function StartupIntro() {
  const [visible, setVisible] = useState(true)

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
    <div className="startup-intro" style={{ '--intro-duration': `${INTRO_DURATION}ms` } as CSSProperties}
      aria-hidden="true" inert onAnimationEnd={() => setVisible(false)}>
      <img className="startup-logo" src="/brand/graphn-intro.svg?v=2" alt="" width="381" height="98" fetchPriority="high" />
    </div>
  )
}
