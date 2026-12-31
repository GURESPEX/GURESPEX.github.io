import { useEffect } from "react";
import { jobs, person } from "../content";
import { followScroll, useStore } from "../lib/store";
import { StageLoader } from "../scene/StageLoader";
import { Contact } from "./Contact";
import { DeskSection } from "./DeskSection";
import { Projects } from "./Projects";
import { Skills } from "./Skills";
import { TopBar } from "./TopBar";

export function Page() {
  const dark = useStore((s) => s.dark);
  const ready = useStore((s) => s.sceneReady);
  const plain = useStore((s) => s.plain);
  useEffect(followScroll, []);

  useEffect(() => {
    // While the scene runs, its lamps set the room.
    if (!ready) document.documentElement.dataset.room = dark ? "dark" : "light";
  }, [dark, ready]);

  return (
    <div className="page" data-scene={ready || undefined} data-plain={plain || undefined}>
      <a className="skip" href="#experience">
        Skip to experience
      </a>
      <StageLoader />
      <TopBar />
      <main id="top">
        <section className="stop hero" data-stop="intake">
          <div className="text">
            <h1>
              Natthanan <span>Thongchomphu</span>
            </h1>
            <p className="thai" lang="th">
              {person.thaiName}
            </p>
            <p className="lead">
              Full stack developer, now AI-native. At <a href="#job-0">{jobs[0].company}</a> I build
              web systems with React, TypeScript and .NET. AI agents do much of the typing, and I
              check what they hand me before it ships.
            </p>
            <p className="actions">
              <a className="button" href="#contact">
                Get in touch
              </a>
              <a className="quiet" href="#desk">
                See how I work
              </a>
            </p>
            <p className="note by-hand">Pull the capsule down to start.</p>
          </div>
        </section>

        <div id="experience">
          {jobs.map((job, i) => (
            <section
              key={job.when}
              id={`job-${i}`}
              className={`stop ${i % 2 ? "trail" : ""}`}
              data-stop={`job-${i}`}
              aria-labelledby={`job-${i}-title`}
            >
              <div className="text">
                <p className="when">{job.when}</p>
                <h2 id={`job-${i}-title`}>{job.company}</h2>
                <p className="role">{job.role}</p>
                <ul className="points">
                  {job.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
                {i === 0 && (
                  <p className="note by-hand">
                    Spin the capsule to read its label. It changes at every station.
                  </p>
                )}
              </div>
            </section>
          ))}
        </div>

        <DeskSection />
        <Projects />
        <Skills />
        <Contact />
      </main>
    </div>
  );
}
