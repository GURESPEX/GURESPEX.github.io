import type { ReactNode } from 'react'
import { guide, useGuide } from '../world/guide'
import { STOPS } from '../world/tour'
import type { StopId } from '../world/tour'
import { Icon } from './Icon'

/** True while the thing in the hall that belongs to this line is lit. */
export function useLit(stop: StopId, point: number) {
  const now = useGuide()
  const hover = now.hover.replace('hall:', '')
  return hover ? hover === `${stop}-${point}` : STOPS[now.stop] === stop && now.point === point
}

/** What makes an element point at its thing in the hall. */
export const pointing = (stop: StopId, point: number) => ({
  onPointerEnter: (event: { pointerType: string }) =>
    event.pointerType === 'mouse' && guide.point(`${stop}-${point}`),
  onPointerLeave: () => guide.point(''),
  onFocus: () => guide.point(`${stop}-${point}`),
  onBlur: () => guide.point(''),
})

/** One line of the resume, tied to one thing in the hall. */
export function Line({
  stop,
  point,
  thing,
  className = '',
  children,
}: {
  stop: StopId
  point: number
  thing: string
  className?: string
  children: ReactNode
}) {
  const lit = useLit(stop, point)
  return (
    <li className={`line ${className}`} data-lit={lit || undefined} {...pointing(stop, point)}>
      <button
        type="button"
        className="pin"
        aria-label={`Show in the workshop: ${thing}`}
        onClick={() => guide.go(stop, point)}
      >
        <Icon name="map-pin" />
      </button>
      <div>{children}</div>
    </li>
  )
}
