import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'
import { useGuide } from '../world/guide'
import { line, useLine } from '../world/store'
import { STOPS } from '../world/tour'
import type { StopId } from '../world/tour'
import { PDF } from './Hero'

/** The milestones, in the order he walks past them. */
const MILES: Record<StopId, { when: string; name: string }> = {
  hero: { when: 'Today', name: 'Hello' },
  'job-0': { when: '2025', name: 'Techcons Biz' },
  'job-1': { when: '2024', name: 'Co-op' },
  'job-2': { when: '2024', name: 'Teaching' },
  'job-3': { when: '2024', name: 'Internship' },
  method: { when: 'Method', name: 'How I work' },
  projects: { when: 'Shelf', name: 'Projects' },
  skills: { when: 'Tools', name: 'Skills' },
  education: { when: '2021', name: 'Education' },
  contact: { when: 'Exit', name: 'Contact' },
}

/** The way through the page: a rail with a stop for every milestone, and a robot that rides it. */
export function Route() {
  const { stop } = useGuide()
  const { paused } = useLine()
  const [open, setOpen] = useState(false)
  const here = MILES[STOPS[stop]!]
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!open) return
    const press = (event: PointerEvent) =>
      nav.current?.contains(event.target as Node) || setOpen(false)
    const key = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', press)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', press)
      window.removeEventListener('keydown', key)
    }
  }, [open])
  const button = (name: IconName, label: string) => (
    <>
      <Icon name={name} />
      <span className="hint">{label}</span>
    </>
  )
  return (
    <nav ref={nav} className="route" aria-label="Timeline" data-open={open || undefined} data-solid>
      <div className="track">
        <ol id="milestones" data-lenis-prevent={open || undefined}>
          {STOPS.map((id, k) => (
            <li key={id} data-past={k < stop || undefined}>
              <a
                href={`#${id}`}
                aria-current={k === stop ? 'step' : undefined}
                onClick={() => setOpen(false)}
              >
                <i />
                <span className="when">{MILES[id].when}</span>
                <span className="name">{MILES[id].name}</span>
              </a>
            </li>
          ))}
        </ol>
        <div className="ride" aria-hidden="true">
          <span>
            <Icon name="robot" />
          </span>
        </div>
      </div>
      <button
        type="button"
        className="here"
        aria-expanded={open}
        aria-controls="milestones"
        onClick={() => setOpen(!open)}
      >
        <Icon name="map" />
        <span>
          <span className="when">{here.when}</span> {here.name}
        </span>
      </button>
      <div className="tools">
        <button
          type="button"
          className="pause"
          aria-label={paused ? 'Resume the scene' : 'Pause the scene'}
          onClick={() => line.pause(!paused)}
        >
          {button(paused ? 'play' : 'pause', paused ? 'Resume' : 'Pause')}
        </button>
        <a href={PDF} download aria-label="Download the CV as PDF">
          {button('download', 'CV')}
        </a>
      </div>
    </nav>
  )
}
