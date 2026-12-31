import { skills } from "../content";

/** One card per skill, in drawer order. */
export const cards = skills.flatMap(({ group, items }) => items.map((name) => ({ name, group })));
