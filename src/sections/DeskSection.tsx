import { useStore, type DeskEvent } from "../lib/store";
import { newDesk } from "../lib/desk";

function say({ kind, sheet }: DeskEvent): string {
  if (kind === "refused")
    return `Not approved. ${sheet!.failing} of ${sheet!.tests} tests fail, so it has to go back.`;
  if (kind === "approved") return `Approved: ${sheet!.title}.`;
  if (kind === "returned") return `Sent back: ${sheet!.title}. The agent brings a new revision.`;
  return "";
}

export function DeskSection() {
  const { desk, event, acting, approve, sendBack, resetDesk } = useStore();
  const sheet = acting ?? desk.queue[0];
  const busy = acting !== null;
  const all = newDesk().queue.length;

  return (
    <section id="desk" className="stop" data-stop="desk" aria-labelledby="desk-title">
      <div className="text">
        <h2 id="desk-title">Agents build. I approve.</h2>
        <p>
          Agents such as Claude Code hand me work and I check it. Take my seat: approve
          <span className="by-hand"> by holding the stamp down</span>, or send it back.
        </p>

        <div className="ticket" data-solid>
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
          <p className={`ticket-said ${event.kind === "refused" ? "bad" : ""}`} role="status">
            {say(event) || `${all} sheets wait for a decision.`}
          </p>
          <p className="actions">
            {sheet ? (
              <>
                <button type="button" className="button" aria-disabled={busy} onClick={approve}>
                  Approve
                </button>
                <button type="button" className="quiet" aria-disabled={busy} onClick={sendBack}>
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
          This desk is a small demonstration, not a live connection. The rule on it is real: work
          with failing tests does not get my approval.
        </p>
      </div>
    </section>
  );
}
