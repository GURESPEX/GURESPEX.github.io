import { Icon } from '../components/Icon'
import { projects } from '../data/cv'

export function Projects() {
  return (
    <section id="projects" className="side" data-shot="projects">
      <div className="plate" data-solid>
        <h2>Projects</h2>
        <ul className="projects">
          {projects.map((project) => (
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
        </ul>
      </div>
    </section>
  )
}
