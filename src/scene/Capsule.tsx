import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { between } from "../lib/journey";
import { jobs, person, stops, type Job, type Stop } from "../content";
import { useLessMotion } from "../lib/store";
import {
  cobalt,
  drawn,
  felt,
  font,
  glass,
  glassInside,
  ink,
  paperColor,
  steel,
  turned,
} from "./materials";
import { travel } from "./Rig";
import { rests, track } from "./track";
import { useGrab } from "./useGrab";

/** Half of the capsule from the joint outward: cobalt cap, felt ring, steel end. */
const capShape = turned(
  [
    [0.3, 0],
    [0.375, 0],
    [0.385, 0.012],
    [0.385, 0.1],
    [0.36, 0.115],
    [0.36, 0.2],
    [0.385, 0.215],
    // The shoulder: a quarter of a circle.
    ...Array.from({ length: 10 }, (_, i) => {
      const a = (i / 9) * (Math.PI / 2);
      return [0.265 + 0.12 * Math.cos(a), 0.27 + 0.12 * Math.sin(a)];
    }),
    [0, 0.39],
  ],
  96,
);
const feltShape = turned(
  [
    [0.35, 0.115],
    [0.43, 0.122],
    [0.44, 0.14],
    [0.44, 0.176],
    [0.43, 0.194],
    [0.35, 0.2],
  ],
  48,
);
const knobShape = turned(
  [
    [0, 0.45],
    [0.11, 0.45],
    [0.125, 0.44],
    [0.125, 0.405],
    [0.15, 0.39],
    [0.15, 0.38],
  ],
  40,
);

const BODY = 0.72;

function Cap({ flip = false }: { flip?: boolean }) {
  return (
    <group rotation-x={flip ? Math.PI : 0} position-y={flip ? -BODY / 2 : BODY / 2}>
      <mesh geometry={capShape} material={cobalt} castShadow />
      <mesh geometry={feltShape} material={felt} castShadow />
      <mesh geometry={knobShape} material={steel} castShadow />
      {Array.from({ length: 28 }, (_, i) => (i / 28) * Math.PI * 2).map((a) => (
        <mesh
          key={a}
          position={[Math.cos(a) * 0.386, 0.056, Math.sin(a) * 0.386]}
          rotation-y={-a}
          material={cobalt}
        >
          <boxGeometry args={[0.02, 0.07, 0.035]} />
        </mesh>
      ))}
    </group>
  );
}

/** The label repeats around the paper, so one of them can always face the reader. */
const SIDES = 3;
const LABEL = { width: 1536, height: 576 };

/** Where the capsule lies on its side, and the turn that brings its words upright. */
const LYING: Partial<Record<Stop, number>> = { "job-0": -Math.PI / 2, contact: Math.PI / 2 };

/**
 * The paper inside: who it is from, or the job of the station it stands in. Where the capsule lies
 * on its side the words run along it, so they still read from left to right.
 */
function address(g: CanvasRenderingContext2D, w: number, h: number, job?: Job, lies = 0) {
  g.fillStyle = paperColor;
  g.fillRect(0, 0, w, h);
  const wide = lies ? 430 : 350;
  const x = -wide / 2;
  const bottom = lies ? 190 : h / 2 - 90;
  for (let side = 0; side < SIDES; side++) {
    g.save();
    g.translate((w / SIDES) * (side + 0.5), h / 2);
    g.rotate(lies);
    let y = lies ? -110 : 118 - h / 2;
    const write = (text: string, size: number, weight: number, stretched?: boolean) => {
      g.font = font(size, weight, stretched);
      let line = "";
      for (const word of [...text.split(" "), ""]) {
        const longer = line ? `${line} ${word}` : word;
        if (word && g.measureText(longer).width <= wide) line = longer;
        else {
          g.fillText(line, x, y, wide);
          y += size * 1.16;
          line = word;
        }
      }
      y += size * 0.22;
    };
    g.fillStyle = ink;
    write(job?.company ?? person.name, lies ? 76 : 46, 650, true);
    write(job ? (job.label ?? job.role) : person.role, lies ? 46 : 36, 500);
    g.fillStyle = "#434c54";
    if (job) write(job.when, lies ? 40 : 32, 500);
    g.fillStyle = "#c2c9ce";
    for (; y < bottom; y += 42) g.fillRect(x, y, y > bottom - 50 ? 200 : wide, 9);
    g.restore();
  }
}

/** The capsule itself. `Capsule` moves it along the track. */
export function CapsuleBody({ travels = false }: { travels?: boolean }) {
  const roll = useMemo(() => {
    const map = drawn(LABEL.width, LABEL.height, address);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
  }, []);
  const at = useRef(0);
  useFrame(() => {
    const stop = travels ? Math.round(travel.place) : 0;
    if (stop === at.current) return;
    at.current = stop;
    const map = roll.map as THREE.CanvasTexture<HTMLCanvasElement>;
    const { width, height } = map.image;
    address(map.image.getContext("2d")!, width, height, jobs[stop - 1], LYING[stops[stop]]);
    map.needsUpdate = true;
  });
  return (
    <>
      <mesh material={roll} rotation-x={Math.PI} castShadow>
        <cylinderGeometry args={[0.27, 0.27, BODY + 0.1, 48, 1, true]} />
      </mesh>
      <mesh material={glassInside} renderOrder={0}>
        <cylinderGeometry args={[0.35, 0.35, BODY, 48, 1, true]} />
      </mesh>
      <mesh material={glass} renderOrder={1}>
        <cylinderGeometry args={[0.35, 0.35, BODY, 48, 1, true]} />
      </mesh>
      <Cap />
      <Cap flip />
    </>
  );
}

const UP = new THREE.Vector3(0, 1, 0);

/** Drag sideways to spin it, drag along the tube to pull the page with it. */
export function Capsule() {
  const calm = useLessMotion();
  const holder = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const spin = useRef({ angle: 1.2, speed: 0, held: false });
  const tangent = useMemo(() => new THREE.Vector3(), []);

  /** The hand took it at the very top of the page, and pulls it down. */
  const pull = useRef({ from: false, down: 0 });
  useEffect(() => {
    // There a finger that moves down has nothing to scroll, so it may take the capsule along.
    const keep = (e: TouchEvent) => {
      if (spin.current.held && pull.current.from && pull.current.down > 0) e.preventDefault();
    };
    addEventListener("touchmove", keep, { passive: false });
    return () => removeEventListener("touchmove", keep);
  }, []);

  const grab = useGrab({
    start: () => {
      pull.current = { from: scrollY < 5, down: 0 };
      spin.current.held = true;
      spin.current.speed = 0;
    },
    move: (dx, dy, _x, down) => {
      pull.current.down = down;
      spin.current.angle += dx * 0.012;
      spin.current.speed = dx * 0.5;
      scrollBy({ top: dy * 1.6, behavior: "instant" });
    },
    end: () => {
      spin.current.held = false;
      if (pull.current.from && pull.current.down > 60)
        document.querySelector("#experience")!.scrollIntoView();
    },
  });

  const view = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock, camera }, delta) => {
    const dt = Math.min(delta, 0.2);
    const u = between(rests, travel.place);
    track.getPointAt(u, holder.current.position);
    holder.current.quaternion.setFromUnitVectors(UP, track.getTangentAt(u, tangent));

    // It floats on the air at the mouth of the tube until the page moves.
    const float = calm ? 0 : Math.max(0, 1 - travel.place * 6);
    const t = clock.elapsedTime;
    holder.current.position.y += Math.sin(t * 1.3) * 0.035 * float;
    body.current.rotation.z = (0.16 + Math.sin(t * 0.9) * 0.03) * float;
    body.current.rotation.x = Math.sin(t * 0.7) * 0.03 * float;

    const s = spin.current;
    if (!s.held) {
      s.speed = THREE.MathUtils.damp(s.speed, 0, 1.6, dt);
      s.angle += s.speed * dt;
      // Once it slows down, the nearest label turns to the reader.
      if (Math.abs(s.speed) < 0.6) {
        holder.current.updateMatrixWorld();
        const eye = holder.current.worldToLocal(view.copy(camera.position));
        const step = (Math.PI * 2) / SIDES;
        const off = (Math.atan2(eye.x, eye.z) - s.angle) / step;
        const goal = s.angle + (off - Math.round(off)) * step;
        s.angle = THREE.MathUtils.damp(s.angle, goal, calm ? 99 : 3, dt);
      }
    }
    body.current.rotation.y = s.angle + Math.sin(t * 0.45) * 0.2 * float;
  });

  return (
    <group ref={holder}>
      <group ref={body} rotation-order="ZXY">
        <CapsuleBody travels />
        <mesh {...grab}>
          <cylinderGeometry args={[0.5, 0.5, 1.7, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
