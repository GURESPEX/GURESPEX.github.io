import { Icon } from '../components/Icon'
import { education, focus, skills } from '../data/cv'

export function Skills() {
  return (
    <section id="skills" className="side side-right" data-shot="skills">
      <div className="plate" data-solid>
        <h2>Skills</h2>
        <dl className="skills">
          {skills.map((group) => (
            <div key={group.name}>
              <dt>
                <Icon name={group.icon} />
                {group.name}
              </dt>
              <dd>{group.items.join(', ')}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="plate" data-solid data-shot="agents">
        <h2>Focus</h2>
        <dl className="focus">
          {focus.map((item) => (
            <div key={item.name}>
              <dt>
                <Icon name={item.icon} />
                {item.name}
              </dt>
              <dd>
                <p>{item.text}</p>
                <p className="proof">{item.proof}</p>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="plate" data-solid id="education" data-shot="skills">
        <h2>Education</h2>
        <p className="dates">
          {education.from} to {education.to}
        </p>
        <h3>{education.degree}</h3>
        <p className="company">
          {education.school} <span>{education.college}</span>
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
        <p>Courses in AI: {education.courses.join(', ')}.</p>
      </div>
    </section>
  )
}
