import { person } from '../data/cv'

export function NotFound() {
  return (
    <main className="lost">
      <img src="/world/still-wide.png" alt="" />
      <h1>This page does not exist.</h1>
      <p>The CV of {person.name} is one page, and it is at the front door.</p>
      <a className="button button-main" href="/">
        Open the CV
      </a>
    </main>
  )
}
