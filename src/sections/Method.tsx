import { FloorStatus } from '../components/FloorStatus'
import { Icon } from '../components/Icon'
import { method } from '../data/cv'

const owner = { me: 'Me', agent: 'Agent' }

export function Method() {
  return (
    <section id="method" className="method" data-shot="method">
      <div className="window">
        <FloorStatus />
      </div>
      <div className="plate" data-solid>
        <h2>How I work</h2>
        <p className="intro">AI agents help me with the code. I review what they change.</p>
        <ul className="steps">
          {method.map((step) => (
            <li key={step.name} data-who={step.who}>
              <Icon name={step.icon} />
              <h3>{step.name}</h3>
              <p className="who">{owner[step.who]}</p>
              <p>{step.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
