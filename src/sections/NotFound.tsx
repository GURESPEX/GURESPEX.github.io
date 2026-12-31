import { Still } from '../components/Scene'
import { person } from '../data/cv'

export function NotFound() {
  return (
    <main className="lost">
      <div className="scene">
        <Still />
      </div>
      <div className="plate">
        <h1>This page does not exist.</h1>
        <p>The CV of {person.name} is one page, and it is at the front door.</p>
        <a className="button button-main" href="/">
          Open the CV
        </a>
      </div>
    </main>
  )
}
