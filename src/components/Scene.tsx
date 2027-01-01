import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

const Stage = lazy(() => import('../scene/Stage'))

/** Any failure in the scene leaves the still picture and the whole page in place. */
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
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

/** The picture that stands in for the scene, one for each shape of screen. */
export function Still() {
  return (
    <picture>
      <source
        media="(max-aspect-ratio: 9/10) and (max-height: 700px)"
        srcSet="/world/still-short.png"
      />
      <source
        media="(max-aspect-ratio: 9/10) and (min-width: 600px)"
        srcSet="/world/still-tablet.png"
      />
      <source media="(max-aspect-ratio: 9/10)" srcSet="/world/still-tall.png" />
      <source media="(max-aspect-ratio: 3/2)" srcSet="/world/still-square.png" />
      <img className="still" src="/world/still-wide.png" alt="" />
    </picture>
  )
}

export function Scene() {
  const [wanted, setWanted] = useState(false)
  const [ready, setReady] = useState(false)
  const losses = useRef(0)

  // Words first: the scene waits until the page has been painted and is quiet.
  useEffect(() => {
    if (!hasWebGL()) return
    const start = () => setWanted(true)
    if ('requestIdleCallback' in window) {
      const id = requestIdleCallback(start, { timeout: 1500 })
      return () => cancelIdleCallback(id)
    }
    const id = setTimeout(start, 300)
    return () => clearTimeout(id)
  }, [])

  // The controls of the floor only show while there is a floor.
  useEffect(() => {
    document.documentElement.toggleAttribute('data-live', ready)
  }, [ready])

  return (
    <div className="scene" data-ready={ready || undefined} aria-hidden="true">
      <Still />
      {wanted && (
        <Guard>
          <Suspense fallback={null}>
            <Stage
              onReady={() => setReady(true)}
              onLost={() => {
                setReady(false)
                setWanted(false)
                // Phones take the graphics card back at times. A few new tries, then the picture stays.
                if (losses.current++ < 3) setTimeout(() => setWanted(hasWebGL()), 1500)
              }}
            />
          </Suspense>
        </Guard>
      )}
    </div>
  )
}
