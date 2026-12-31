import { Still } from '../components/Scene'
import { person } from '../data/cv'

export function NotFound() {
  return (
    <main className="lost">
      <div className="scene">
        <Still />
      </div>
      <div className="plate">
        <h1>Page not found</h1>
        <p>The CV of {person.name} is on the home page.</p>
        <a className="button button-main" href="/">
          Open the CV
        </a>
      </div>
    </main>
  )
}
