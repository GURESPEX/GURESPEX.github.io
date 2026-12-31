import { projects } from "../content";
import { useStore } from "../lib/store";

/** A native accordion, so every project can be read without JavaScript. */
export function Projects() {
  const project = useStore((s) => s.project);
  const set = useStore((s) => s.set);
  return (
    <section id="projects" className="stop" data-stop="projects" aria-labelledby="projects-title">
      <div className="text">
        <h2 id="projects-title">Six things I made</h2>
        <p>
          Pick one<span className="by-hand">, or turn the table</span>.
        </p>
        <div className="projects">
          {projects.map((item, i) => (
            <details key={item.id} open={i === project}>
              <summary
                onClick={(e) => {
                  e.preventDefault();
                  const title = e.currentTarget;
                  set({ project: i });
                  // The item above closes, and the picked title must not go behind the bar.
                  requestAnimationFrame(() =>
                    title.scrollIntoView({ block: "nearest", behavior: "instant" }),
                  );
                }}
              >
                {item.name}
              </summary>
              <p>{item.what}</p>
              <p>{item.how}</p>
              {item.link ? (
                <p>
                  <a href={item.link}>
                    Code on GitHub<span className="hidden">: {item.name}</span>
                  </a>
                </p>
              ) : (
                <p className="note">The code is not public.</p>
              )}
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
