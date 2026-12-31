import { jobs } from '../data/cv'

export function Experience() {
  return (
    <section id="experience" className="side side-right" data-shot="experience">
      <div className="plate" data-solid>
        <h2>Experience</h2>
        <ol className="jobs">
          {jobs.map((job) => (
            <li key={job.from}>
              <p className="dates">
                {job.from} to {job.to}
              </p>
              <h3>{job.title}</h3>
              <p className="company">
                {job.company} <span>{job.place}</span>
              </p>
              <ul>
                {job.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
