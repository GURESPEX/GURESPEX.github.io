import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { between } from "../lib/journey";
import { jobs, person, type Job } from "../content";
import { wantsLessMotion } from "../lib/store";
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

/** The paper inside: who it is from, or the job of the station it stands in. */
function address(g: CanvasRenderingContext2D, w: number, h: number, job?: Job) {
  g.fillStyle = paperColor;
  g.fillRect(0, 0, w, h);
  for (const x of [40, 40 + w / 2]) {
    g.fillStyle = ink;
    g.font = font(35, 650, true);
    g.fillText(job?.company ?? "N. Thongchomphu", x, 92, w / 2 - 60);
    g.font = font(27, 500);
    g.fillText(job?.role ?? person.role, x, 142, w / 2 - 60);
    if (job) g.fillText(job.when, x, 188, w / 2 - 60);
    g.fillStyle = "#c2c9ce";
    for (let i = job ? 1 : 0; i < 5; i++)
      g.fillRect(x, 190 + i * 32, i === 4 ? 210 : 400 - (i % 2) * 40, 7);
  }
}

/** The capsule itself. `Capsule` moves it along the track. */
export function CapsuleBody({ travels = false }: { travels?: boolean }) {
  const roll = useMemo(() => {
    const map = drawn(1024, 384, address);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
  }, []);
  const at = useRef(0);
  useFrame(() => {
    const stop = travels ? Math.round(travel.place) : 0;
    if (stop === at.current) return;
    at.current = stop;
    const map = roll.map as THREE.CanvasTexture<HTMLCanvasElement>;
    const { width, height } = map.image;
    address(map.image.getContext("2d")!, width, height, jobs[stop - 1]);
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
  const calm = useMemo(wantsLessMotion, []);
  const holder = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const spin = useRef({ angle: 1.2, speed: 0, held: false });
  const tangent = useMemo(() => new THREE.Vector3(), []);

  const grab = useGrab({
    start: () => {
      spin.current.held = true;
      spin.current.speed = 0;
    },
    move: (dx, dy) => {
      spin.current.angle += dx * 0.012;
      spin.current.speed = dx * 0.5;
      scrollBy({ top: dy * 1.6, behavior: "instant" });
    },
    end: () => {
      spin.current.held = false;
    },
  });

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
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
    }
    body.current.rotation.y = s.angle + Math.sin(t * 0.45) * 0.35 * float;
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
