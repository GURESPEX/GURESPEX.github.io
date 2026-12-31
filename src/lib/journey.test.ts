import { expect, test } from "vite-plus/test";
import { between, placeAt, rest, spanOf } from "./journey";

const view = 800;
// Three stops: two as tall as the window, one twice as tall.
const spans = [spanOf(0, 800, view), spanOf(800, 1600, view), spanOf(1600, 3200, view)];

test("a stop taller than the window holds while it fills the view", () => {
  expect(spans).toEqual([
    [400, 400],
    [1200, 1200],
    [2000, 2800],
  ]);
  expect(placeAt(spans, 2000)).toBe(2);
  expect(placeAt(spans, 2400)).toBe(2);
});

test("the place starts at 0, ends at the last stop and never goes back", () => {
  expect(placeAt(spans, -50)).toBe(0);
  expect(placeAt(spans, 99_999)).toBe(2);
  let before = 0;
  for (let y = 0; y <= 3200; y += 7) {
    const now = placeAt(spans, y);
    expect(now).toBeGreaterThanOrEqual(before);
    before = now;
  }
});

test("half way between two stops is half way", () => {
  expect(placeAt(spans, 800)).toBeCloseTo(0.5);
  expect(rest(0.1)).toBe(0);
  expect(rest(0.9)).toBe(1);
});

test("between reads the list and stays inside it", () => {
  expect(between([0, 10, 30], 1.5)).toBe(20);
  expect(between([0, 10, 30], 2)).toBe(30);
  expect(between([5], 0)).toBe(5);
});

test("a stop shorter than the window is a single point", () => {
  expect(spanOf(100, 500, view)).toEqual([300, 300]);
});

test("the edges of a stop belong to it, and the way between has its exact shape", () => {
  expect(placeAt([], 100)).toBe(0);
  expect(placeAt(spans, 400)).toBe(0);
  expect(placeAt(spans, 1200)).toBe(1);
  expect(placeAt(spans, 2800)).toBe(2);
  expect(placeAt(spans, 1400)).toBeCloseTo(1 + rest(0.25));
  expect(rest(0.25)).toBeCloseTo(0.0337, 3);
});

test("between never reads past the last value", () => {
  expect(between([0, 10, 30], 1.25)).toBe(15);
  expect(between([0, 10, 30], 7)).toBe(30);
});
