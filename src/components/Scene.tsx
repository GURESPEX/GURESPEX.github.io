import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { jobs, method } from '../data/cv'
import { guide, useGuide } from '../world/guide'
import { useLine } from '../world/store'
import { STOPS } from '../world/tour'
import { Icon } from './Icon'

const Stage = lazy(() => import('../scene/Stage'))

/** Any failure in the scene leaves the still picture and the whole page in place. */
class Guard extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override componentDidCatch() {
    this.props.onFail()
  }
  override render() {
    return this.state.failed ? null : this.props.children
  }
}

function hasWebGL() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}

/** The picture that stands in for the hall, one for each shape of screen. */
export function Still() {
  return (
    <picture>
      <source
        media="(max-width: 860px) and (orientation: portrait), (max-width: 599px)"
        srcSet="/world/still-band.webp"
      />
      <img className="still" src="/world/still-wide.webp" alt="" />
    </picture>
  )
}

/** Over each robot: what it is for, what it is doing and how it feels. */
function Tags() {
  const line = useLine()
  const words = line.status.split('|')
  const moods = line.feeling.split('|')
  return words.map((word, k) => (
    <p key={method[k]!.name} className="tag" data-mood={moods[k]} hidden>
      <b>{method[k]!.name}:</b> {word}
    </p>
  ))
}

/** The evidence of the job on his desk, and the stamp when it is signed off. */
function Proof() {
  const { waiting, fixed } = useLine()
  return (
    <p className="proof" hidden>
      <b>Evidence</b>
      {[
        'Tests pass',
        'Checked by another agent',
        fixed ? 'Fault found, then fixed' : 'No fault found',
      ].map((line) => (
        <span key={line}>
          <Icon name="check" />
          {line}
        </span>
      ))}
      {!waiting && <strong>Signed</strong>}
    </p>
  )
}

/** The name of the lit thing, beside the thing. */
function Spot() {
  const { stop, point, hover } = useGuide()
  const key = hover.replace('hall:', '') || `${STOPS[stop]}-${point}`
  const dash = key.lastIndexOf('-')
  const [id, k] = [key.slice(0, dash), Number(key.slice(dash + 1))]
  const name = id.startsWith('job-') ? jobs[Number(id.slice(4))]?.things[k] : undefined
  return (
    <p className="spot" hidden>
      {name}
    </p>
  )
}

export function Scene() {
  const [wanted, setWanted] = useState(false)
  const [ready, setReady] = useState(false)
  const losses = useRef(0)

  useEffect(() => guide.start(), [])

  useEffect(() => {
    if (!hasWebGL()) return
    // With a hall behind it the page is longer: every line gets its own stretch of the walk.
    document.documentElement.toggleAttribute('data-walk', true)
    if (!guide.back()) document.getElementById(location.hash.slice(1))?.scrollIntoView()
    // Words first: the scene waits until the page has been painted and is quiet.
    const start = () => setWanted(true)
    if ('requestIdleCallback' in window) {
      const id = requestIdleCallback(start, { timeout: 1500 })
      return () => cancelIdleCallback(id)
    }
    const id = setTimeout(start, 300)
    return () => clearTimeout(id)
  }, [])

  // The controls of the hall only show while there is a hall.
  useEffect(() => {
    document.documentElement.toggleAttribute('data-live', ready)
  }, [ready])

  const stop = () => {
    setReady(false)
    setWanted(false)
  }

  return (
    <div className="scene" data-ready={ready || undefined} aria-hidden="true">
      <Still />
      {wanted && (
        <Guard
          onFail={() => {
            stop()
            document.documentElement.removeAttribute('data-walk')
          }}
        >
          <Suspense fallback={null}>
            <Stage
              onReady={() => setReady(true)}
              onLost={() => {
                stop()
                // Phones take the graphics card back at times. A few new tries, then the picture stays.
                if (losses.current++ < 3) setTimeout(() => setWanted(hasWebGL()), 1500)
              }}
            />
          </Suspense>
        </Guard>
      )}
      <Tags />
      <Spot />
      <Proof />
    </div>
  )
}
