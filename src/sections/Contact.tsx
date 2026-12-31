import { person } from "../content";

export function Contact() {
  return (
    <section id="contact" className="stop" data-stop="contact" aria-labelledby="contact-title">
      <div className="text">
        <h2 id="contact-title">Send me something to build</h2>
        <p>I work in {person.place}. Email reaches me fastest.</p>
        <p className="mail">
          <a href={`mailto:${person.email}`}>{person.email}</a>
        </p>
        <p className="actions">
          <a className="quiet" href={person.linkedin}>
            LinkedIn
          </a>
          <a className="quiet" href={person.github}>
            GitHub
          </a>
        </p>
        <p className="note by-hand">Pull or tap the lever to send the capsule back to the top.</p>
      </div>
    </section>
  );
}
