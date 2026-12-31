/** The rules of the approval desk. Pure functions, so verify/desk.mjs can check every state. */

export type Sheet = {
  id: string;
  title: string;
  /** The agent that brought it. */
  agent: "Plan" | "Build" | "Test";
  /** Goes up by one each time the sheet is sent back. */
  rev: number;
  tests: number;
  failing: number;
  /** The change itself. */
  lines: string[];
  /** What the agent changes when the sheet goes back. `missed` is wrong although every test passes. */
  fix?: { line: number; to: string; missed?: string };
  /** The stamp came down on it, and what the tests missed came out. */
  caught?: boolean;
};

export type Desk = {
  /** Waiting for a decision. The first one lies on the desk. */
  queue: Sheet[];
  approved: Sheet[];
};

export const newDesk = (): Desk => ({
  queue: [
    {
      id: "form",
      title: "Validate the sign-in form",
      agent: "Build",
      rev: 1,
      tests: 12,
      failing: 0,
      lines: [
        "function canSignIn(email, password) {",
        "  if (!isEmail(email)) return false;",
        "  return password !== null;",
        "}",
      ],
      fix: { line: 2, to: '  return password !== "";', missed: "an empty password gets in" },
    },
    {
      id: "search",
      title: "Search by several words",
      agent: "Build",
      rev: 1,
      tests: 18,
      failing: 2,
      lines: [
        'const words = text.split(" ");',
        "return rows.filter((row) =>",
        "  words.some((word) => row.has(word)),",
        ");",
      ],
      fix: { line: 2, to: "  words.every((word) => row.has(word))," },
    },
    {
      id: "status",
      title: "Test the live status",
      agent: "Test",
      rev: 1,
      tests: 9,
      failing: 0,
      lines: [
        'test("shows the live status", () => {',
        '  hub.send("status", 7, "done");',
        '  expect(row(7)).toHaveText("done");',
        "});",
      ],
    },
  ],
  approved: [],
});

/** True when the stamp may come down on the first sheet. */
export const canApprove = ({ queue: [sheet] }: Desk): boolean =>
  sheet?.failing === 0 && !sheet.caught;

/**
 * Returns the same desk when the first sheet has failing tests, was caught before, or nothing
 * waits. A sheet with something the tests missed stays on the desk, caught.
 */
export function approve(desk: Desk): Desk {
  if (!canApprove(desk)) return desk;
  const [sheet, ...rest] = desk.queue;
  if (sheet.fix) return { ...desk, queue: [{ ...sheet, caught: true }, ...rest] };
  return { queue: rest, approved: [...desk.approved, sheet] };
}

/** The agent fixes the sheet and brings the next revision, behind the others that wait. */
export function sendBack(desk: Desk): Desk {
  const [sheet, ...rest] = desk.queue;
  if (!sheet) return desk;
  const { fix, caught: _, ...same } = sheet;
  const lines = sheet.lines.map((line, i) => (i === fix?.line ? fix.to : line));
  return { ...desk, queue: [...rest, { ...same, lines, rev: sheet.rev + 1, failing: 0 }] };
}
