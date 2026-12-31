import { skills, usedIn } from "../content";

/** One card for each skill that the work on this page used, in drawer order. */
export const cards = skills.flatMap(({ group, items }) =>
  items.flatMap((name) => (usedIn[name] ? [{ name, group, use: usedIn[name] }] : [])),
);
