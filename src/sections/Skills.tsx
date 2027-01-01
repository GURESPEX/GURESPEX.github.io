import { Icon } from '../components/Icon'
import { Line } from '../components/Line'
import { education, skills } from '../data/cv'
import { share } from './Experience'

export function Skills() {
  return (
    <section
      id="skills"
      data-stop="skills"
      className="stop stop-right tall"
      style={share(skills.length)}
    >
      <div className="hold">
        <div className="plate" data-solid>
          <h2>Skills</h2>
          <ul className="lines skills">
            {skills.map((group, k) => (
              <Line key={group.name} stop="skills" point={k} thing={`${group.name} board`}>
                <h3>
                  <Icon name={group.icon} />
                  {group.name}
                </h3>
                <ul className="tools-of">
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </Line>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

export function Education() {
  return (
    <section id="education" data-stop="education" className="stop" style={share(2)}>
      <div className="hold">
        <div className="plate" data-solid>
          <h2>Education</h2>
          <p className="dates">
            {education.from} to {education.to}
          </p>
          <ul className="lines">
            <Line stop="education" point={0} thing="Certificate">
              <h3>{education.degree}</h3>
              <p className="company">
                {education.school}
                <span>, {education.college}</span>
              </p>
              <dl className="grades">
                <div>
                  <dt>Honors</dt>
                  <dd>{education.honors}</dd>
                </div>
                <div>
                  <dt>GPA</dt>
                  <dd>{education.gpa}</dd>
                </div>
              </dl>
            </Line>
            <Line stop="education" point={1} thing="Course books">
              <h3>Courses in AI</h3>
              <ul className="tools-of">
                {education.courses.map((course) => (
                  <li key={course}>{course}</li>
                ))}
              </ul>
            </Line>
          </ul>
        </div>
      </div>
    </section>
  )
}
