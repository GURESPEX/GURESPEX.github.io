import { FloorStatus } from '../components/FloorStatus'
import { Icon } from '../components/Icon'
import { method } from '../data/cv'

export function Method() {
  return (
    <section id="method" className="method" data-shot="method">
      <div className="window">
        <h2 data-solid>How I work</h2>
        <FloorStatus />
      </div>
      <div className="plate" data-solid>
        <ul className="steps">
          {method.map((step) => (
            <li key={step.name} data-who={step.who}>
              <Icon name={step.icon} />
              <h3>{step.name}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
