import { bare, education, jobs, method, person, projects, site, skills, workflow } from '../data/cv'

/** The CV for paper: the page at /cv, and what the front page prints. */
export const Paper = () => (
  <>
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

    <h2>Experience</h2>
    {jobs.map((job) => (
      <section key={job.from}>
        <h3>
          <span>
            {job.title}, {job.company}
          </span>{' '}
          <span>
            | {job.from} to {job.to}
          </span>
        </h3>
        <ul>
          {job.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </section>
    ))}

    <h2>How I work with AI</h2>
    <p>{workflow.lead}</p>
    <ul>
      <li>
        {method
          .slice(0, 2)
          .map((step) => step.text)
          .join(' ')}
      </li>
      <li>{workflow.playbook}</li>
    </ul>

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
      </span>{' '}
      <span>
        | {education.from} to {education.to}
      </span>
    </h3>
    <p>
      {education.honors}. Cumulative GPA {education.gpa}. {education.college}.
    </p>
    <p>Courses in AI: {education.courses.join(', ')}.</p>
  </>
)
