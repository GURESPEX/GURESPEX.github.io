import Lenis from 'lenis'
import { useSyncExternalStore } from 'react'
import { placeAt, scrollFor, STOPS } from './tour'
import type { Hold, Place, StopId } from './tour'

// The one place that reads the scroll. The route, the lit lines, the camera and the
// figure all follow from `guide.place`.

/** Below this the hall is a band on top of the page instead of the room behind it. The same words stand in site.css. */
export const BAND = '(max-width: 860px) and (orientation: portrait), (max-width: 599px)'

const START: Place = { stop: 0, point: 0, x: 0, him: 0, between: 0, before: 0, route: 0 }

let holds: Array<Hold> = []
let place = START
let lenis: Lenis | null = null
/** A thing the visitor points at, in the page or in the hall, as stop-number. */
let hover = ''
let snapshot = { stop: 0, point: 0, hover: '' }
const listeners = new Set<() => void>()

function publish() {
  if (snapshot.stop === place.stop && snapshot.point === place.point && snapshot.hover === hover)
    return
  snapshot = { stop: place.stop, point: place.point, hover }
  for (const listener of listeners) listener()
}

/** Where every stop holds the screen, from the page as it is laid out now. */
function measure() {
  const band = matchMedia(BAND).matches
  const style = getComputedStyle(document.documentElement)
  const size = (name: string) => parseFloat(style.getPropertyValue(name)) || 0
  const top = band ? (document.querySelector('.scene')?.getBoundingClientRect().height ?? 0) : 0
  const room = window.innerHeight - top - size('--route')
  const end = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
  holds = STOPS.flatMap((id) => {
    const box = document.querySelector(`[data-stop="${id}"]`)?.getBoundingClientRect()
    if (!box) return []
    const from = box.top + window.scrollY - top - room * 0.24
    return [{ id, from, to: Math.max(from + 1, box.bottom + window.scrollY - top - room * 0.76) }]
  })
  if (!holds.length) return
  holds[0]!.from = 0
  const last = holds.at(-1)!
  last.to = end
  last.from = Math.min(last.from, end - 1)
}

function read() {
  if (!holds.length) return
  place = placeAt(holds, window.scrollY)
  // On the robot itself: a variable on the root makes the browser restyle the whole page every frame.
  const ride = document.querySelector<HTMLElement>('.ride')
  if (ride) ride.style.transform = `translateX(${(place.route * 100).toFixed(2)}%)`
  publish()
}

export const guide = {
  get place() {
    return place
  },
  get hover() {
    return hover
  },
  /** True once the page has been measured. */
  get live() {
    return holds.length > 0
  },
  point(key: string) {
    hover = key
    publish()
  },
  /** Goes to a thing of a stop, smoothly unless the visitor asked for less motion. */
  go(id: StopId, point = 0) {
    measure()
    this.to(scrollFor(holds, id, point))
  },
  /** The visitor asked for less motion. */
  get calm() {
    return matchMedia('(prefers-reduced-motion: reduce)').matches
  },
  to(top: number) {
    if (lenis) lenis.scrollTo(top, { duration: 1.4 })
    else window.scrollTo({ top })
  },
  /** After a reload the page is as long as before only now, so the browser could not find the place itself. */
  back() {
    const [visit] = performance.getEntriesByType('navigation') as Array<PerformanceNavigationTiming>
    const kept = Number(sessionStorage.getItem('place'))
    if (!kept || !visit || visit.type === 'navigate') return false
    history.scrollRestoration = 'manual'
    window.scrollTo(0, kept)
    void document.fonts.ready.then(() => window.scrollTo(0, kept))
    return true
  },
  start() {
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    const smooth = () => {
      lenis?.destroy()
      lenis = calm.matches
        ? null
        : new Lenis({ autoRaf: true, lerp: 0.12, anchors: true, stopInertiaOnNavigate: true })
    }
    // Late fonts and pictures move things, so the page is measured again whenever it changes height.
    const again = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        measure()
        read()
      })
    }
    const sizes = new ResizeObserver(again)
    sizes.observe(document.body)
    window.addEventListener('resize', again)
    const keep = () => sessionStorage.setItem('place', String(Math.round(window.scrollY)))
    window.addEventListener('pagehide', keep)
    window.addEventListener('scroll', read, { passive: true })
    calm.addEventListener('change', smooth)
    smooth()
    again()
    return () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      window.removeEventListener('resize', again)
      window.removeEventListener('pagehide', keep)
      window.removeEventListener('scroll', read)
      calm.removeEventListener('change', smooth)
      lenis?.destroy()
      lenis = null
      holds = []
    }
  },
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useGuide = () =>
  useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  )
