import { Icon } from '../components/Icon'
import { Line } from '../components/Line'
import { person, projects } from '../data/cv'
import { share } from './Experience'

export function Projects() {
  return (
    <section
      id="projects"
      data-stop="projects"
      className="stop tall"
      style={share(projects.length)}
    >
      <div className="hold">
        <div className="plate" data-solid>
          <h2>Projects</h2>
          <ul className="lines projects">
            {projects.map((project, k) => (
              <Line key={project.name} stop="projects" point={k} thing={project.name}>
                <h3>
                  <Icon name={project.icon} />
                  {project.name}
                </h3>
                <p className="kind">{project.kind}</p>
                <p>{project.text}</p>
                <p className="stack">{project.stack.join(', ')}</p>
              </Line>
            ))}
            <li className="more">
              <a href={person.github}>
                <Icon name="github" />
                More on GitHub
              </a>
            </li>
          </ul>
        </div>
      </div>
    </section>
  )
}
