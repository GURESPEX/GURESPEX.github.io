import { education, skills } from "../content";
import { cards } from "../lib/cards";
import { useStore } from "../lib/store";

export function Skills() {
  const card = useStore((s) => s.card);
  const set = useStore((s) => s.set);
  const now = cards[card];
  return (
    <section id="skills" className="stop trail" data-stop="skills" aria-labelledby="skills-title">
      <div className="text">
        <h2 id="skills-title">What I work with</h2>
        <label className="flick" data-solid>
          <span>
            Flick through<span className="by-hand">: drag the cards, or use this slider</span>
          </span>
          <input
            type="range"
            min={0}
            max={cards.length - 1}
            value={card}
            aria-valuetext={`${now.name}, ${now.group}`}
            onChange={(e) => set({ card: Number(e.target.value) })}
          />
        </label>
        <dl className="skills">
          {skills.map(({ group, items }) => (
            <div key={group}>
              <dt>{group}</dt>
              <dd>
                {items.map((name, i) => (
                  <span key={name}>
                    <span className={name === now.name ? "picked" : undefined}>{name}</span>
                    {i < items.length - 1 && ", "}
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <h3>{education.school}</h3>
        <p>
          {education.degree}. {education.result}.
        </p>
      </div>
    </section>
  );
}
