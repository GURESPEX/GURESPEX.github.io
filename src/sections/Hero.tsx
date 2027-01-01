import { Icon } from '../components/Icon'
import { education, jobs, person } from '../data/cv'

export const PDF = '/Natthanan-Thongchomphu-CV.pdf'

export function Hero() {
  const [first, last] = person.name.split(' ')
  return (
    <section id="hero" data-stop="hero" className="stop hero">
      <div className="hero-text" data-solid>
        <h1 translate="no">
          <span>{first}</span> <span>{last}</span>
        </h1>
        <p className="role">{person.role}</p>
        <p className="job">
          {person.job}, since {jobs[0]!.from}
          <small>
            Before: co-op at Techcons Biz, {jobs[1]!.from} to {jobs[1]!.to}
          </small>
        </p>
        <p className="lead">{person.summary}</p>
        <div className="actions">
          <a className="button button-main" href={`mailto:${person.email}`}>
            <Icon name="mail" />
            Email me
          </a>
          <a className="button" href={PDF} download>
            <Icon name="download" />
            CV as PDF
          </a>
        </div>
        <ul className="facts">
          <li>
            <Icon name="book" />
            {education.honors}, Computer Science
          </li>
          <li>
            <Icon name="map-pin" />
            {person.place}
          </li>
        </ul>
      </div>
    </section>
  )
}
