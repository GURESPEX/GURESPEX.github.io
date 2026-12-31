import { Icon } from '../components/Icon'
import { education, person } from '../data/cv'

export const PDF = '/Natthanan-Thongchomphu-CV.pdf'

export function Hero() {
  const [first, last] = person.name.split(' ')
  return (
    <section id="top" className="hero" data-shot="hero">
      <div className="hero-text">
        <h1 translate="no">
          <span>{first}</span> <span>{last}</span>
        </h1>
        <p className="role">{person.role}</p>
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
            <Icon name="briefcase" />
            {person.job}
          </li>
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
