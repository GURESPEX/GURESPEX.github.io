/** Turns the scroll position into a place on the tube. Pure, tested in journey.test.ts. */

/**
 * The stretch of the page, in pixels, where a stop fills the view.
 * The scene holds still there, so the text can be read.
 */
export type Span = [from: number, to: number];

/** `top` and `bottom` of a stop in page pixels, and the height of the window. */
export function spanOf(top: number, bottom: number, view: number): Span {
  if (bottom - top <= view) return [(top + bottom) / 2, (top + bottom) / 2];
  return [top + view / 2, bottom - view / 2];
}

/** 0 at the first stop, 1 at the second, and an eased value on the way between them. */
export function placeAt(spans: Span[], viewMiddle: number): number {
  const last = spans.length - 1;
  if (last < 0) return 0;
  for (let i = 0; i <= last; i++) {
    const [from, to] = spans[i];
    if (viewMiddle < from) {
      if (i === 0) return 0;
      const left = spans[i - 1][1];
      return i - 1 + rest((viewMiddle - left) / (from - left));
    }
    if (viewMiddle <= to) return i;
  }
  return last;
}

const HOLD = 0.18;

/** 0 for the first part, 1 for the last part, smooth in between. */
export function rest(t: number): number {
  const x = Math.min(1, Math.max(0, (t - HOLD) / (1 - 2 * HOLD)));
  return x * x * (3 - 2 * x);
}

/** Reads a list of numbers, one per stop, at a place between two stops. */
export function between(values: number[], place: number): number {
  const i = Math.min(values.length - 1, Math.max(0, Math.floor(place)));
  const next = values[Math.min(values.length - 1, i + 1)];
  return values[i] + (next - values[i]) * (place - i);
}
