import { floor, useFloor } from '../world/store'
import { Icon } from './Icon'

export function Pause({ className }: { className: string }) {
  const { paused } = useFloor()
  return (
    <button
      type="button"
      className={className}
      aria-label={paused ? 'Resume the scene' : 'Pause the scene'}
      onClick={() => floor.pause(!paused)}
    >
      <Icon name={paused ? 'play' : 'pause'} />
      <span>{paused ? 'Resume' : 'Pause'}</span>
    </button>
  )
}

const CAPTION = { draft: 'Agent drafts', review: 'I review', ship: 'It ships', rest: '' }

/** Says what the first screen shows. The words of the page say the same, so it is not read out. */
export function Caption() {
  const { now } = useFloor()
  return (
    <p className="caption" data-now={now} aria-hidden="true">
      {CAPTION[now]}
    </p>
  )
}

/** The scene's count in words, and the way to use it without a mouse. */
export function FloorStatus() {
  const { agents, review, shipped, full, visited, now } = useFloor()
  const news = {
    draft: 'An agent has your job.',
    review: 'I am reading it.',
    ship: 'Approved. It is on its way out.',
    rest: `Shipped, ${shipped} so far.`,
  }
  return (
    <div className="floor" data-solid>
      <button type="button" className="button button-job" onClick={() => floor.give()}>
        <Icon name="box" />
        Give the agents a job
      </button>
      <dl>
        <div className="agent">
          <dt>
            <Icon name="robot" />
            With agents
          </dt>
          <dd>{agents}</dd>
        </div>
        <div className="human">
          <dt>
            <Icon name="eye" />
            In review
          </dt>
          <dd>{review}</dd>
        </div>
        <div>
          <dt>
            <Icon name="truck" />
            Shipped
          </dt>
          <dd data-testid="shipped">{shipped}</dd>
        </div>
      </dl>
      <Pause className="button button-pause" />
      <p role="status">
        {full
          ? 'Six jobs are open. The next one can go in after a review.'
          : visited
            ? news[now]
            : 'Or pick a spot on the floor.'}
      </p>
    </div>
  )
}
