import { FloorStatus } from '../components/FloorStatus'
import { Icon } from '../components/Icon'
import { focus, method } from '../data/cv'

const owner = { me: 'Me', agent: 'Agent', both: 'Agent and me' }

export function Method() {
  return (
    <section id="method" className="method" data-shot="method">
      <div className="window">
        <FloorStatus />
      </div>
      <div className="plate" data-solid>
        <h2>Agents carry. I sign off.</h2>
        <p className="intro">
          The floor above runs the way I work. Drop a job and an agent brings it to the counter.
          Nothing ships until I have read it.
        </p>
        <ol className="steps">
          {method.map((step) => (
            <li key={step.name} data-who={step.who}>
              <Icon name={step.icon} size={48} />
              <h3>{step.name}</h3>
              <p className="who">{owner[step.who]}</p>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
        <dl className="focus">
          {focus.map((item) => (
            <div key={item.name}>
              <dt>
                <Icon name={item.icon} />
                {item.name}
              </dt>
              <dd>
                <p>{item.text}</p>
                <p className="proof">{item.proof}</p>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
