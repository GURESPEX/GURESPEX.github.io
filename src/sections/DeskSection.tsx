import { useStore, type DeskEvent } from "../lib/store";

function say({ kind, sheet }: DeskEvent): string {
  const missed = sheet?.fix?.missed && `${sheet.fix.missed}. All ${sheet.tests} tests missed it.`;
  if (kind === "caught") return `Too soon: ${missed}`;
  if (kind === "refused")
    return sheet!.caught
      ? `Still wrong: ${sheet!.fix!.missed}. Send it back.`
      : `Not approved. ${sheet!.failing} of ${sheet!.tests} tests fail, so it has to go back.`;
  if (kind === "returned" && missed && !sheet!.caught) return `Good catch: ${missed}`;
  if (kind === "approved") return `Approved: ${sheet!.title}.`;
  if (kind === "returned") return `Sent back: ${sheet!.title}. The agent brings a new revision.`;
  return "";
}

function waiting(left: number): string {
  if (!left) return "Every sheet is approved.";
  return left === 1 ? "1 sheet waits for a decision." : `${left} sheets wait for a decision.`;
}

export function DeskSection() {
  const { desk, event, acting, tooSoon, sceneReady, approve, sendBack, resetDesk } = useStore();
  const sheet = acting ?? desk.queue[0];
  const busy = acting !== null;
  const refused = event.kind === "refused" || event.kind === "caught";
  // Once the next sheet lies on the desk, news about the last one would seem to be about this one.
  // What a person caught may stay: it is the point of the desk.
  const caught = event.kind === "returned" && event.sheet?.fix?.missed && !event.sheet.caught;
  const old = !refused && !caught && sceneReady && !busy;
  const said = old || event.kind === "reset" ? waiting(desk.queue.length) : say(event);

  return (
    <section id="desk" className="stop" data-stop="desk" aria-labelledby="desk-title">
      <div className="text">
        <h2 id="desk-title">Agents build. I approve.</h2>
        <p>Agents such as Claude Code hand me work, and I read it before it ships. Take my seat.</p>

        <div className="ticket">
          {sheet ? (
            <>
              <h3>{sheet.title}</h3>
              <p className="ticket-facts">
                <span>{sheet.agent} agent</span>
                <span>Revision {sheet.rev}</span>
                <span className={sheet.failing ? "bad" : "good"}>
                  {sheet.failing
                    ? `${sheet.failing} of ${sheet.tests} tests fail`
                    : `${sheet.tests} of ${sheet.tests} tests pass`}
                </span>
              </p>
            </>
          ) : (
            <h3>The desk is clear</h3>
          )}
          {sheet && (
            <pre className="ticket-code">
              {sheet.lines.map((line, i) => (
                <code key={line} className={sheet.caught && i === sheet.fix?.line ? "missed" : ""}>
                  {line}
                </code>
              ))}
            </pre>
          )}
          <p className={`ticket-said ${refused && !tooSoon ? "bad" : ""}`} role="status">
            {tooSoon ? (
              "Hold the stamp down until it marks the paper."
            ) : event.n ? (
              said
            ) : (
              <>
                Read the change. Press Approve
                <span className="by-hand">, hold the stamp down</span> or send it back.
              </>
            )}
          </p>
          <p className="actions">
            {sheet ? (
              <>
                <button
                  type="button"
                  className={refused ? "quiet" : "button"}
                  aria-disabled={busy}
                  onClick={approve}
                >
                  Approve
                </button>
                <button
                  type="button"
                  className={refused ? "button" : "quiet"}
                  aria-disabled={busy}
                  onClick={sendBack}
                >
                  Send back
                </button>
              </>
            ) : (
              <button type="button" className="button" onClick={resetDesk}>
                Bring new sheets
              </button>
            )}
          </p>
        </div>
        <p className="note">
          This desk is a small demonstration, not a live connection. Its point is real: green tests
          alone do not get my approval.
        </p>
      </div>
    </section>
  );
}
