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
    },
    {
      id: "search",
      title: "Speed up the search query",
      agent: "Build",
      rev: 1,
      tests: 18,
      failing: 2,
    },
    {
      id: "status",
      title: "Show live status in the list",
      agent: "Test",
      rev: 1,
      tests: 9,
      failing: 0,
    },
  ],
  approved: [],
});

export const canApprove = (desk: Desk): boolean => desk.queue[0]?.failing === 0;

/** Returns the same desk when the first sheet has failing tests or nothing waits. */
export function approve(desk: Desk): Desk {
  if (!canApprove(desk)) return desk;
  const [sheet, ...rest] = desk.queue;
  return { queue: rest, approved: [...desk.approved, sheet] };
}

/** The agent fixes the sheet and brings the next revision, behind the others that wait. */
export function sendBack(desk: Desk): Desk {
  const [sheet, ...rest] = desk.queue;
  if (!sheet) return desk;
  return { ...desk, queue: [...rest, { ...sheet, rev: sheet.rev + 1, failing: 0 }] };
}
