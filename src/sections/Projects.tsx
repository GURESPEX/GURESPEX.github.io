import { Icon } from '../components/Icon'
import { projects } from '../data/cv'

export function Projects() {
  return (
    <section id="projects" className="side" data-shot="projects">
      <div className="plate" data-solid>
        <h2>Projects</h2>
        <ul className="projects">
          {projects.slice(0, 3).map((project) => (
            <li key={project.name}>
              <h3>
                <Icon name={project.icon} />
                {project.name}
              </h3>
              <p className="kind">{project.kind}</p>
              <p>{project.text}</p>
              <p className="stack">{project.stack.join(', ')}</p>
            </li>
          ))}
          <li>
            <h3>
              <Icon name="layout" />
              Smaller projects
            </h3>
            <ul className="smaller">
              {projects.slice(3).map((project) => (
                <li key={project.name}>
                  <b>{project.name}</b>
                  <p>{project.text}</p>
                  <p className="kind">{project.stack.join(', ')}</p>
                </li>
              ))}
            </ul>
          </li>
        </ul>
      </div>
    </section>
  )
}
