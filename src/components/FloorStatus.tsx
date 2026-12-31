import { floor, useFloor } from '../world/store'
import { Icon } from './Icon'

/** The scene's count in words, and the way to use it without a mouse. */
export function FloorStatus() {
  const { agents, review, shipped, full, paused } = useFloor()
  return (
    <div className="floor" data-solid>
      <button
        type="button"
        className="button button-job"
        onClick={() => floor.drop(Math.random() * 5 - 2.5, 2.4 + Math.random() * 1.8)}
      >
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
      <button
        type="button"
        className="button button-pause"
        aria-label={paused ? 'Resume the scene' : 'Pause the scene'}
        onClick={() => floor.pause(!paused)}
      >
        <Icon name={paused ? 'play' : 'pause'} />
        <span>{paused ? 'Resume' : 'Pause'}</span>
      </button>
      <p role="status">{full ? 'Six jobs are open. The next one can go in after a review.' : ''}</p>
    </div>
  )
}
