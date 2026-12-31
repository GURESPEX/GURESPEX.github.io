import { createFileRoute } from '@tanstack/react-router'
import { education, focus, jobs, person, projects, site, skills } from '../data/cv'
import { PDF } from '../sections/Hero'

const bare = (url: string) => url.replace(/^https:\/\/(www\.)?/, '')

// The printed CV. scripts/finish-build.mjs turns this page into the PDF.
export const Route = createFileRoute('/cv')({
  head: () => ({
    meta: [{ title: `${person.name}, CV` }, { name: 'robots', content: 'noindex' }],
  }),
  component: () => (
    <main className="paper">
      <p className="paper-nav">
        <a href="/">Back to the site</a>
        <a href={PDF} download>
          Download the PDF
        </a>
      </p>
      <header>
        <h1 translate="no">{person.name}</h1>
        <p className="paper-role">
          {person.role}. {person.job}.
        </p>
        <p>
          {person.place} | <a href={`mailto:${person.email}`}>{person.email}</a> |{' '}
          <a href={site}>{bare(site)}</a>
          <br />
          <a href={person.linkedin}>{bare(person.linkedin)}</a> |{' '}
          <a href={person.github}>{bare(person.github)}</a>
        </p>
      </header>
      <p>{person.summary}</p>

      <h2>Focus</h2>
      <ul>
        {focus.map((item) => (
          <li key={item.name}>
            <b>{item.printed ?? item.name}.</b> {item.proof}
          </li>
        ))}
      </ul>

      <h2>Experience</h2>
      {jobs.map((job) => (
        <section key={job.from}>
          <h3>
            <span>
              {job.title}, {job.company}
            </span>
            <span>
              {job.from} to {job.to}
            </span>
          </h3>
          <ul>
            {job.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>
      ))}

      <h2>Projects</h2>
      <ul>
        {projects.map((project) => (
          <li key={project.name}>
            <b>{project.name}</b> ({project.stack.join(', ')}). {project.text}
          </li>
        ))}
      </ul>

      <h2>Skills</h2>
      {skills.map((group) => (
        <p key={group.name}>
          <b>{group.name}:</b> {group.items.join(', ')}
        </p>
      ))}

      <h2>Education</h2>
      <h3>
        <span>
          {education.degree}, {education.school}
        </span>
        <span>
          {education.from} to {education.to}
        </span>
      </h3>
      <p>
        {education.honors}. Cumulative GPA {education.gpa}. {education.college}.
      </p>
    </main>
  ),
})
