import { Icon } from '../components/Icon'
import { Line } from '../components/Line'
import { method, workflow } from '../data/cv'
import { guide } from '../world/guide'
import { DESK } from '../world/line'
import { line, useLine } from '../world/store'
import { STOPS } from '../world/tour'
import { share } from './Experience'

/** Signing happens at the desk: the hall goes there first, so the visitor sees the evidence and the
 * stamp. On a small screen that takes the button out of sight, so the page then goes back to it. */
function signAtDesk(button: HTMLElement) {
  const { place } = guide
  if (STOPS[place.stop] === 'method' && place.point === DESK) return line.sign()
  const from = window.scrollY
  line.wait()
  guide.go('method', DESK)
  const walk = guide.calm ? 1200 : 3400
  let desk = 0
  setTimeout(() => {
    desk = window.scrollY
    line.sign()
  }, walk)
  setTimeout(() => {
    const gone = button.getBoundingClientRect().bottom < 0
    if (gone && Math.abs(window.scrollY - desk) < 4) guide.to(from)
  }, walk + 2400)
}

export function Method() {
  const now = useLine()
  const words = now.status.split('|')
  const news = {
    '': now.waiting
      ? `A job is on my desk. Its tests pass, and another agent ${now.fixed ? 'found a fault that is now fixed' : 'found no fault'}.`
      : 'The agents have work.',
    sent: 'Your job has joined the line.',
    full: 'The line is full. Sign a job off to make room.',
    reading: 'I am reading the evidence.',
    signed: `Signed off. ${now.shipped} shipped so far.`,
  }
  return (
    <section id="method" data-stop="method" className="stop method" style={share(method.length)}>
      <div className="hold">
        <div className="plate method-plate" data-solid>
          <div className="method-head">
            <div>
              <h2>How I work</h2>
              <p>{workflow.lead}</p>
            </div>
            <div className="controls">
              <div className="actions">
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    line.send()
                    if (guide.calm) line.finish()
                  }}
                >
                  <Icon name="box" />
                  Send a job
                </button>
                <button
                  type="button"
                  className="button button-main"
                  aria-disabled={!now.waiting}
                  onClick={(event) => {
                    if (now.waiting && now.news !== 'reading') signAtDesk(event.currentTarget)
                  }}
                >
                  <Icon name="check" />
                  Sign it off
                </button>
              </div>
              <p role="status" className="note">
                {now.paused ? 'The line is paused.' : news[now.news]}
              </p>
            </div>
          </div>
          <ol className="lines steps">
            {method.map((step, k) => (
              <Line
                key={step.name}
                stop="method"
                point={k}
                thing={step.who === 'me' ? 'my desk' : `the ${step.name.toLowerCase()} robot`}
                className={step.who}
              >
                <h3>
                  <Icon name={step.icon} />
                  {step.name}
                </h3>
                <p className="tool">{step.tool}</p>
                <p>{step.text}</p>
                <p className="now">
                  {k < 5 ? words[k] : now.waiting ? 'Reading' : 'Waiting for evidence'}
                </p>
              </Line>
            ))}
          </ol>
          <p className="playbook">{workflow.playbook}</p>
        </div>
      </div>
    </section>
  )
}
