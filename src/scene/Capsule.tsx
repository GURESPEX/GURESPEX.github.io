import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { between } from "../lib/journey";
import { person } from "../content";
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
    [0.385, 0.27],
    [0.365, 0.33],
    [0.31, 0.375],
    [0.2, 0.39],
    [0, 0.39],
  ],
  64,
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

/** The capsule itself. `Capsule` moves it along the track. */
export function CapsuleBody() {
  const roll = useMemo(() => {
    const map = drawn(1024, 384, (g, w, h) => {
      g.fillStyle = paperColor;
      g.fillRect(0, 0, w, h);
      g.fillStyle = ink;
      for (const x of [40, 40 + w / 2]) {
        g.font = font(44, 650, true);
        g.fillText("N. Thongchomphu", x, 92, w / 2 - 60);
        g.font = font(30, 500);
        g.fillText(person.role, x, 142);
        g.fillStyle = "#c2c9ce";
        for (let i = 0; i < 5; i++)
          g.fillRect(x, 190 + i * 32, i === 4 ? 210 : 400 - (i % 2) * 40, 7);
        g.fillStyle = ink;
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
  }, []);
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
  const spin = useRef({ angle: -0.35, speed: 0, held: false });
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
        <CapsuleBody />
        <mesh {...grab}>
          <cylinderGeometry args={[0.5, 0.5, 1.7, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
