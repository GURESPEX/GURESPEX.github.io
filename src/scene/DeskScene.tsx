import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { stops } from "../content";
import type { Sheet } from "../lib/desk";
import { useStore, useLessMotion } from "../lib/store";
import { At, isNear } from "./At";
import {
  cobalt,
  darkSteel,
  drawn,
  felt,
  font,
  glass,
  glassInside,
  lampOff,
  steel,
  turned,
} from "./materials";
import { travel } from "./Rig";
import { PaperSheet, drawWork } from "./sheet";
import { WALL_Z, focus } from "./track";
import { useGrab } from "./useGrab";

const TOP = -1.1;
const DESK_Y = focus.desk[1];
const AGENTS = ["Plan", "Build", "Test"] as const;
const agentX = (agent: Sheet["agent"]) => -2.1 + AGENTS.indexOf(agent) * 0.74;
const OUT = new THREE.Vector3(1.72, 0, -0.75);
const REST = new THREE.Vector3(-0.15, TOP + 0.02, 0.15);
/** The signature box of the sheet, seen from the middle of the desk. */
const STAMP: [number, number] = [REST.x + 0.305, REST.z + 0.82];
const LIFT = 0.52;
/** The column the arm of the press turns on, and how far the arm stands aside. */
const POST_Z = -1.15;
const REACH = STAMP[1] - POST_Z;
const ASIDE = { right: 0.62, left: -0.95 };
/** How far the press comes before it stops over failing tests. 1 is on the paper. */
const REFUSE = 0.76;

const mouth = turned([
  [0.3, 0.3],
  [0.35, 0.3],
  [0.35, 0.06],
  [0.42, -0.03],
  [0.43, -0.07],
  [0.41, -0.09],
  [0.36, -0.05],
  [0.3, 0.05],
]);
/** A neck, and a ball from there to the top. */
const handle = turned(
  [
    [0.06, 0.55],
    [0.06, 0.98],
    ...Array.from({ length: 24 }, (_, i) => {
      const a = -1.29 + (i / 23) * (Math.PI / 2 + 1.29);
      return [0.215 * Math.cos(a), 1.185 + 0.215 * Math.sin(a)];
    }),
  ],
  64,
);
/** A bell: outside from the top to the rim, then back up inside. */
const bell = (t: number, r: number) => [
  r + 0.4 * Math.sin((t * Math.PI) / 2),
  0.4 * Math.cos((t * Math.PI) / 2),
];
const shade = turned(
  [
    [0.1, 0.42],
    ...Array.from({ length: 14 }, (_, i) => bell(i / 13, 0.18)),
    ...Array.from({ length: 14 }, (_, i) => bell(1 - i / 13, 0.16)),
  ],
  64,
);

function Pipe({ x, z, label }: { x: number; z: number; label: string }) {
  const map = useMemo(
    () =>
      drawn(256, 96, (g, w, h) => {
        g.font = font(60, 620, true);
        g.fillStyle = "#e6eaec";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(label, w / 2, h / 2 + 4, w);
      }),
    [label],
  );
  return (
    <group position={[x, 0.75, z]}>
      <mesh geometry={mouth} material={steel} castShadow />
      <mesh material={glassInside} position-y={4.3} renderOrder={5}>
        <cylinderGeometry args={[0.31, 0.31, 8, 32, 1, true]} />
      </mesh>
      <mesh material={glass} position-y={4.3} renderOrder={6}>
        <cylinderGeometry args={[0.31, 0.31, 8, 32, 1, true]} />
      </mesh>
      <mesh position={[0, 0.72, 0.35]} renderOrder={7}>
        <planeGeometry args={[0.62, 0.232]} />
        <meshBasicMaterial map={map} transparent toneMapped={false} />
      </mesh>
      <mesh position-y={1.2} rotation-x={Math.PI / 2} material={darkSteel}>
        <torusGeometry args={[0.33, 0.035, 12, 40]} />
      </mesh>
      <mesh
        position={[0, 1.2, (WALL_Z - z) / 2 - 0.17]}
        rotation-x={Math.PI / 2}
        material={darkSteel}
      >
        <cylinderGeometry args={[0.05, 0.05, Math.abs(WALL_Z - z) - 0.33, 12]} />
      </mesh>
    </group>
  );
}

type Phase = "none" | "in" | "idle" | "stamp" | "out" | "back";
const ease = (t: number) => t * t * (3 - 2 * t);
const span = (t: number, from: number, to: number) =>
  ease(THREE.MathUtils.clamp((t - from) / (to - from), 0, 1));

export function DeskScene({ shadows }: { shadows: boolean }) {
  const calm = useLessMotion();
  const paper = useMemo(() => new PaperSheet(), []);
  const sheetMesh = useRef<THREE.Mesh>(null!);
  const arm = useRef<THREE.Group>(null!);
  const stamp = useRef<THREE.Group>(null!);
  const spot = useRef<THREE.SpotLight>(null!);
  const signal = useRef<THREE.Mesh>(null!);
  const target = useMemo(() => {
    const t = new THREE.Object3D();
    t.position.set(0, DESK_Y + TOP, 0.2);
    return t;
  }, []);
  const lamps = useMemo(() => {
    const lit = (color: string) =>
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2 });
    return { good: lit("#3f63ff"), bad: lit("#e0331a"), bulb: lit("#fff6e6") };
  }, []);
  const run = useRef({
    phase: "in" as Phase,
    t: 0,
    shown: undefined as Sheet | undefined,
    marked: false,
    aside: ASIDE.right,
    held: false,
    /** Seconds the hand has been on the stamp. */
    hold: 0,
    press: 0,
    refusedAt: -9999,
  });

  useEffect(() => {
    const r = run.current;
    const lay = (sheet: Sheet | undefined) => {
      r.shown = sheet;
      r.marked = false;
      r.phase = sheet ? "in" : "none";
      r.t = 0;
      if (sheet) drawWork(paper, sheet);
    };
    lay(useStore.getState().desk.queue[0]);
    return useStore.subscribe((now, before) => {
      if (now.event === before.event) return;
      const { kind, sheet } = now.event;
      if (kind === "reset") return lay(now.desk.queue[0]);
      if (kind === "refused") {
        r.refusedAt = performance.now();
        if (sheet) drawWork(paper, sheet, "refused");
        return;
      }
      // A quick second click decides about a sheet that is still on its way in.
      if (sheet && r.shown !== sheet) {
        r.shown = sheet;
        r.marked = false;
        drawWork(paper, sheet);
      }
      r.phase = kind === "returned" ? "back" : "stamp";
      r.t = 0;
      if (isNear("desk")) useStore.getState().set({ acting: sheet });
    });
  }, [paper]);
  useEffect(() => () => useStore.getState().set({ acting: null, hurry: false }), []);

  const grab = useGrab(
    {
      start: () => {
        run.current.held = true;
        run.current.hold = 0;
      },
      end: (_moved, cancelled) => {
        const r = run.current;
        if (!cancelled && r.held && r.phase === "idle") useStore.getState().set({ tooSoon: true });
        r.held = false;
      },
    },
    "pointer",
  );

  useFrame((_, delta) => {
    const near = THREE.MathUtils.smoothstep(
      1 - Math.abs(travel.place - stops.indexOf("desk")),
      0.4,
      0.75,
    );
    spot.current.intensity = 110 * near;
    spot.current.shadow.autoUpdate = near > 0;
    const free = () => {
      if (useStore.getState().acting) useStore.getState().set({ acting: null, hurry: false });
    };
    if (!isNear("desk")) return free();
    const dt = Math.min(delta, 0.2) * (useStore.getState().hurry ? 5 : 1);
    const r = run.current;
    r.t += dt;
    r.hold += dt;

    // The press: the arm swings over the box, then the stamp goes down. It stays while it is held.
    const blocked = r.phase === "idle" && !!(r.shown?.failing || r.shown?.caught);
    const sinceRefused = performance.now() - r.refusedAt;
    const refusing = sinceRefused < 700;
    const wanted =
      (r.phase === "stamp" && (!r.marked || r.held || r.t < 0.12)) ||
      (r.held && r.phase === "idle") ||
      refusing;
    // With reduced motion the press stays where it is and only the mark appears.
    const goal = calm || !wanted ? 0 : blocked || refusing ? REFUSE : 1;
    r.press = THREE.MathUtils.damp(r.press, goal, goal > r.press ? 11 : 7, dt);
    // It leaves to the left after a mark, clear of the way out, and waits on the right.
    const leaving = r.marked || r.phase === "out";
    r.aside = calm
      ? ASIDE.right
      : r.press > 0.9 && leaving
        ? ASIDE.left
        : THREE.MathUtils.damp(r.aside, leaving ? ASIDE.left : ASIDE.right, 6, dt);
    const swung = span(r.press, 0, 0.6);
    const shake =
      refusing && !calm ? Math.sin(sinceRefused / 14) * 0.03 * (1 - sinceRefused / 700) : 0;
    arm.current.rotation.y = r.aside * (1 - swung) + shake;
    stamp.current.position.y = TOP + 0.03 + LIFT * (1 - span(r.press, 0.5, 1));
    if (
      r.held &&
      r.phase === "idle" &&
      (calm ? r.hold > 0.5 : r.press > (blocked ? REFUSE - 0.03 : 0.985))
    ) {
      if (blocked) r.held = false;
      useStore.getState().approve();
    }
    signal.current.material =
      sinceRefused < 1800 || r.shown?.caught ? lamps.bad : r.marked ? lamps.good : lampOff;

    const mesh = sheetMesh.current;
    mesh.visible = r.phase !== "none" && !!r.shown;
    if (!r.shown) return;
    const door = r.phase === "out" ? OUT : new THREE.Vector3(agentX(r.shown.agent), 0, -0.75);
    /** 0 on the desk, 1 rolled up under the tube, 2 gone up the tube. */
    let way = 0;
    if (r.phase === "stamp") {
      if ((calm || r.press > 0.97) && !r.marked) {
        r.marked = true;
        r.t = 0;
        drawWork(paper, r.shown, "approved");
      }
      // The mark lies open for a moment after the hand lets go.
      if (r.held) r.t = 0;
      const next = useStore.getState().desk.queue[0];
      if (r.marked && next?.id === r.shown.id) {
        // It does not leave: the paper shows what the tests missed.
        if (r.t > 0.7) {
          r.shown = next;
          r.marked = false;
          r.phase = "idle";
          drawWork(paper, next);
          free();
        }
      } else if (r.marked && r.t > 1.3) {
        r.phase = "out";
        r.t = 0;
      }
    } else if (r.phase === "out" || r.phase === "back") {
      const t = calm ? 9 : r.t;
      way = span(t, 0, 0.6) + span(t, 0.5, 1);
      if (t > 1) {
        const next = useStore.getState().desk.queue[0];
        r.shown = next;
        r.marked = false;
        r.phase = next ? "in" : "none";
        r.t = 0;
        way = 2;
        if (next) drawWork(paper, next);
        else return free();
      }
    } else if (r.phase === "in") {
      const t = calm ? 9 : r.t;
      way = 2 - span(t, 0.1, 0.65) - span(t, 0.55, 1.1);
      if (t > 0.5) free();
      if (t > 1.1) r.phase = "idle";
    }

    const over = Math.min(way, 1);
    const up = Math.max(way - 1, 0);
    paper.roll(over * 0.98);
    mesh.position.set(
      THREE.MathUtils.lerp(REST.x, door.x, over),
      THREE.MathUtils.lerp(REST.y, 0.1, over) + up * 5,
      THREE.MathUtils.lerp(REST.z, door.z, over) - (over * 0.98 > 0.5 ? 0.24 * over : 0),
    );
    mesh.rotation.x = (-Math.PI / 2) * (1 - over);
  });

  return (
    <>
      {/* Outside the group: a light that comes and goes makes every shader compile again. */}
      <primitive object={target} />
      <spotLight
        ref={spot}
        position={[-0.3, DESK_Y + 3.1, 1.3]}
        target={target}
        angle={0.62}
        distance={7}
        penumbra={0.8}
        color="#fff1dc"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-camera-near={0.5}
        shadow-camera-far={9}
      />
      {/* They hang from above, so they would show in the light room before the desk does. */}
      <At stop="desk" within={0.5}>
        <group position={[-0.3, 2.35, 0.2]}>
          <mesh geometry={shade} material={darkSteel} />
          <mesh position-y={0.05} rotation-x={Math.PI / 2} material={lamps.bulb}>
            <circleGeometry args={[0.44, 40]} />
          </mesh>
          <mesh position-y={3.4} material={darkSteel}>
            <cylinderGeometry args={[0.025, 0.025, 6, 8]} />
          </mesh>
        </group>
        {AGENTS.map((agent) => (
          <Pipe key={agent} x={agentX(agent)} z={-0.75} label={agent} />
        ))}
        <Pipe x={OUT.x} z={OUT.z} label="Out" />
      </At>
      <At stop="desk">
        {/* The desk, held by two brackets on the wall. */}
        <mesh position={[0, TOP - 0.1, 0.1]} material={darkSteel} castShadow receiveShadow>
          <boxGeometry args={[5, 0.2, 3]} />
        </mesh>
        <mesh
          position={[0, TOP + 0.004, 0.1]}
          rotation-x={-Math.PI / 2}
          material={felt}
          receiveShadow
        >
          <planeGeometry args={[4.8, 2.8]} />
        </mesh>
        {[-1.9, 1.9].map((x) => (
          <mesh key={x} position={[x, TOP - 0.55, WALL_Z + 0.9]} material={steel} castShadow>
            <boxGeometry args={[0.14, 0.7, 1.8]} />
          </mesh>
        ))}

        <mesh
          ref={sheetMesh}
          geometry={paper.geometry}
          material={paper.material}
          castShadow
          receiveShadow
        />

        {/* The press: a column behind the sheet, an arm that turns on it, and the stamp. */}
        <group ref={arm} position={[STAMP[0], 0, POST_Z]}>
          <mesh position={[0, TOP + 0.6, 0]} material={steel} castShadow>
            <cylinderGeometry args={[0.13, 0.13, 1.2, 32]} />
          </mesh>
          <mesh position={[0, TOP + 0.06, 0]} material={darkSteel} castShadow>
            <cylinderGeometry args={[0.24, 0.28, 0.12, 40]} />
          </mesh>
          <mesh position={[0, TOP + 1.12, REACH / 2]} material={darkSteel} castShadow>
            <boxGeometry args={[0.24, 0.2, REACH + 0.44]} />
          </mesh>
          {/* On the front end of the arm, where nothing covers it. */}
          <mesh ref={signal} position={[0, TOP + 1.12, REACH + 0.24]} material={lampOff}>
            <sphereGeometry args={[0.085, 24, 16]} />
          </mesh>
          <group ref={stamp} position={[0, TOP + LIFT, REACH]}>
            <mesh position-y={0.07} material={cobalt} castShadow>
              <boxGeometry args={[1, 0.09, 0.46]} />
            </mesh>
            <mesh position-y={0.17} material={steel} castShadow>
              <boxGeometry args={[0.92, 0.12, 0.4]} />
            </mesh>
            <mesh position-y={0.8} material={steel} castShadow>
              <cylinderGeometry args={[0.075, 0.075, 1.2, 24]} />
            </mesh>
            <mesh geometry={handle} material={cobalt} position-y={0.02} castShadow />
            <mesh position-y={0.7} {...grab}>
              <boxGeometry args={[1.1, 1.7, 0.8]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        </group>
      </At>
    </>
  );
}
