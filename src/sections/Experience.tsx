import type { CSSProperties } from 'react'
import { Line } from '../components/Line'
import { jobs } from '../data/cv'
import type { StopId } from '../world/tour'

export const share = (points: number) => ({ '--points': points }) as CSSProperties

export function Experience() {
  return (
    <div id="experience">
      {jobs.map((job, k) => {
        const stop = `job-${k}` as StopId
        return (
          <section
            key={stop}
            id={stop}
            data-stop={stop}
            className="stop"
            style={share(job.points.length)}
          >
            <div className="hold">
              <div className="plate" data-solid>
                {k === 0 && <h2>Experience</h2>}
                <p className="dates">
                  {job.from} to {job.to}
                </p>
                <h3>{job.title}</h3>
                <p className="company">
                  {job.company}
                  <span>, {job.place}</span>
                </p>
                <ul className="lines">
                  {job.points.map((point, i) => (
                    <Line key={point} stop={stop} point={i} thing={job.things[i]!}>
                      {point}
                    </Line>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )
      })}
    </div>
  )
}
