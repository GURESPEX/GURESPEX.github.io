import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { stops, type Stop } from "../content";
import { between } from "../lib/journey";
import { journey, lightRoom, useLessMotion } from "../lib/store";
import { focus } from "./track";

type View = {
  /** Around the object and above it, in degrees. */
  turn: number;
  rise: number;
  dist: number;
  /** How wide the object is. The camera backs off until it fits its part of the screen. */
  fit: number;
  /** Which side of a wide screen the object stands on: 1 is right. */
  side: number;
  up?: number;
  /** How high the object is, for the upper half of an upright screen, and its middle there. */
  tall: number;
  mid?: number;
  /** The same as `fit`, for an upright window. */
  slim?: number;
};

const views: Record<Stop, View> = {
  intake: { turn: -14, rise: 4, dist: 7.2, fit: 3, side: 1, up: 0.35, tall: 3, mid: 0.3 },
  "job-0": { turn: 16, rise: 6, dist: 11, fit: 4.6, side: 1, up: 0, tall: 3.9, mid: -0.65 },
  "job-1": { turn: -18, rise: -5, dist: 11, fit: 4.8, side: -1, up: 0, tall: 3.4 },
  "job-2": { turn: 20, rise: 5, dist: 10, fit: 4, side: 1, up: 0, tall: 3.4 },
  "job-3": { turn: -16, rise: 8, dist: 10.5, fit: 4.6, side: -1, up: 0, tall: 3.4 },
  desk: {
    turn: -8,
    rise: 32,
    dist: 10.5,
    fit: 4.7,
    slim: 5.1,
    side: 1,
    up: 0.45,
    tall: 3.9,
    mid: -0.6,
  },
  projects: { turn: 0, rise: 19, dist: 11.5, fit: 5.2, side: 1, up: 0, tall: 3.4 },
  skills: { turn: -24, rise: 24, dist: 9.5, fit: 4.2, side: -1, up: 0.2, tall: 3.4 },
  contact: { turn: 8, rise: 23, dist: 11, fit: 5.2, side: 1, up: -0.1, tall: 3.4 },
};

export const FOV = 28;
/** Words beside the object or below it. Same condition as the media query in styles.css. */
const isWide = (width: number, height: number) => width >= 860 || width > height;
const BAR = 64;

/** The place on the tube after smoothing. Every moving part reads this one. */
export const travel = { place: 0, y: 0 };

const list = (key: keyof View) => stops.map((s) => views[s][key] ?? 0);
const keys = {
  turn: list("turn"),
  rise: list("rise"),
  dist: list("dist"),
  fit: list("fit"),
  tall: list("tall"),
  mid: list("mid"),
  slim: stops.map((s) => views[s].slim ?? views[s].fit),
  side: list("side"),
  x: stops.map((s) => focus[s][0]),
  y: stops.map((s, i) => focus[s][1] + list("up")[i]),
  z: stops.map((s) => focus[s][2]),
};

/** Moves the camera with the scroll and leans it a little toward the pointer. */
export function Rig() {
  const calm = useLessMotion();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const lean = useRef({ x: 0, y: 0 });

  useFrame(({ pointer, size }, delta) => {
    const dt = Math.min(delta, 0.2);
    travel.place = calm
      ? Math.round(journey.place)
      : THREE.MathUtils.damp(travel.place, journey.place, 7, dt);
    const p = travel.place;
    lightRoom(p, journey.place - p);
    // Says where the camera stands, or nothing while it moves. The browser tests wait for it.
    const rest = Math.abs(p - journey.place) < 0.002 ? stops[Math.round(p)] : "";
    const { dataset } = document.documentElement;
    if (dataset.rest !== rest) dataset.rest = rest;
    const wide = isWide(size.width, size.height);

    lean.current.x = calm ? 0 : THREE.MathUtils.damp(lean.current.x, pointer.x, 3, dt);
    lean.current.y = calm ? 0 : THREE.MathUtils.damp(lean.current.y, pointer.y, 3, dt);

    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const share = wide ? 0.52 : 0.94;
    const needed =
      between(wide ? keys.fit : keys.slim, p) / (2 * half * (size.width / size.height) * share);
    const room = wide ? 0.88 : 0.5 - BAR / size.height;
    const dist = Math.max(
      wide ? between(keys.dist, p) : 0,
      needed,
      between(keys.tall, p) / (2 * half * room),
    );
    const turn = THREE.MathUtils.degToRad(between(keys.turn, p) + lean.current.x * 3.5);
    const rise = THREE.MathUtils.degToRad(between(keys.rise, p) + lean.current.y * -2);

    const x = between(keys.x, p);
    const y = between(keys.y, p) + (wide ? 0 : between(keys.mid, p));
    const z = between(keys.z, p);
    travel.y = y;
    camera.position.set(
      x + dist * Math.sin(turn) * Math.cos(rise),
      y + dist * Math.sin(rise),
      z + dist * Math.cos(turn) * Math.cos(rise),
    );
    camera.lookAt(x, y, z);

    // Slide the picture so the object stands beside the text, or above it on a phone.
    const right = wide ? between(keys.side, p) * 0.23 : 0;
    const top = wide ? 0 : 0.25 - BAR / 2 / size.height;
    camera.setViewOffset(
      size.width,
      size.height,
      -right * size.width,
      top * size.height,
      size.width,
      size.height,
    );
  }, -1);
  return null;
}
