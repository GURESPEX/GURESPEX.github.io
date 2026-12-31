import * as THREE from "three";
import { stops, type Stop } from "../content";

type P = [number, number, number];

export const TUBE = 0.5;
export const WALL_Z = -2.7;

/** The middle of each stop in the post room. The room goes down as the page does. */
export const focus: Record<Stop, P> = {
  intake: [0, 0, 0],
  "job-0": [0, -11, 0],
  "job-1": [0, -21, 0],
  "job-2": [0, -31, 0],
  "job-3": [0, -41, 0],
  desk: [0, -53, 0],
  projects: [0, -66, 0],
  skills: [0, -78, 0],
  contact: [0, -90, 0],
};

const loop: P[] = Array.from({ length: 13 }, (_, i) => {
  const a = -(i / 12) * Math.PI * 2;
  return [1.6 * Math.cos(a), -11 + 1.6 * Math.sin(a), 0.6 - (i / 12) * 1.7];
});

const points: P[] = [
  [0, 2.6, 0],
  [0, 0.5, 0],
  [0, -2.5, 0],
  [0.5, -6, 0.2],
  [1.6, -8.8, 0.6],
  ...loop,
  [1.5, -13.6, -1],
  [-0.2, -16.2, -0.7],
  [-1.6, -18.4, -0.4],
  [-1.2, -20, 0],
  [0, -21, 0.2],
  [1.2, -22, 0],
  [1.6, -23.6, -0.4],
  [0.6, -26, -0.6],
  [0, -28.6, -0.2],
  [0, -31, 0.2],
  [0, -33.4, -0.2],
  [0, -38, -0.5],
  [0, -41, -0.5],
  [0.2, -44, -0.9],
  [2.4, -48.5, -1.7],
  [2.7, -53, -1.8],
  [1.6, -58, -1.8],
  [-1.8, -62, -1.8],
  [-2.5, -66, -1.8],
  [-2.7, -71, -1.8],
  [-2.9, -75, -1.7],
  [-2.9, -80, -1.7],
  [-2.3, -85, -0.8],
  [-1.9, -87.4, -0.2],
  [-1.9, -88.8, 0],
  [-1.2, -90.1, 0],
  [0.1, -90.5, 0],
  [1.1, -90.5, 0],
];

export const track = new THREE.CatmullRomCurve3(
  points.map((p) => new THREE.Vector3(...p)),
  false,
  "centripetal",
);
track.arcLengthDivisions = 1500;

/** The part of the track nearest to a height, 0 to 1 by length. */
function at(y: number, x?: number): number {
  let best = 0;
  let gap = Infinity;
  const v = new THREE.Vector3();
  for (let i = 0; i <= 3000; i++) {
    track.getPointAt(i / 3000, v);
    const d = Math.abs(v.y - y) + (x === undefined ? 0 : Math.abs(v.x - x));
    if (d < gap) {
      gap = d;
      best = i / 3000;
    }
  }
  return best;
}

/** Where the capsule rests at each stop. */
export const rests: number[] = stops.map((stop) => {
  if (stop === "intake") return at(0.95);
  if (stop === "job-0") return at(-12.6, 0);
  if (stop === "contact") return 1;
  return at(focus[stop][1]);
});

export const MOUTH = at(-0.1);
export const END = at(-90.45, -0.6);

/** The glass runs over part of the track: the capsule starts above it and ends outside it. */
export class GlassPath extends THREE.Curve<THREE.Vector3> {
  constructor(
    private from: number,
    private to: number,
  ) {
    super();
  }
  override getPoint(t: number, target = new THREE.Vector3()) {
    return track.getPointAt(this.from + (this.to - this.from) * t, target);
  }
}
