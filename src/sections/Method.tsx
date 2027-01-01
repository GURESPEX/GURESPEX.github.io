import { Icon } from '../components/Icon'
import { Line } from '../components/Line'
import { method, workflow } from '../data/cv'
import { line, useLine } from '../world/store'
import { share } from './Experience'

export function Method() {
  const now = useLine()
  const words = now.status.split('|')
  const news = {
    '': now.waiting ? 'A job is on my desk with its evidence.' : 'The agents have work.',
    sent: 'Your job is on the first pad.',
    full: 'The line is full. Sign a job off to make room.',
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
                <button type="button" className="button" onClick={() => line.send()}>
                  <Icon name="box" />
                  Send a job
                </button>
                <button
                  type="button"
                  className="button button-main"
                  aria-disabled={!now.waiting}
                  onClick={() => line.sign()}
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
