import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { projects } from "../content";
import { useStore, wantsLessMotion } from "../lib/store";
import { At, isNear } from "./At";
import { cobalt, darkSteel, steel, turned } from "./materials";
import { models } from "./models";
import { WALL_Z } from "./track";
import { overPage, useGrab } from "./useGrab";

const STEP = (Math.PI * 2) / projects.length;
const TOP = -1;

const plate = turned(
  [
    [0, -0.24],
    [2.1, -0.24],
    [2.2, -0.2],
    [2.2, -0.1],
    [2.26, -0.08],
    [2.26, -0.02],
    [2.24, 0],
    [0, 0],
  ],
  96,
);

function Item({ index }: { index: number }) {
  const { id } = projects[index];
  const Model = models[id];
  const group = useRef<THREE.Group>(null!);
  const live = useRef(index === 0 ? 1 : 0);
  const calm = useMemo(wantsLessMotion, []);
  useFrame((_, delta) => {
    if (!isNear("projects")) return;
    const front = useStore.getState().project === index;
    // With reduced motion the model takes its open pose once and then stays still.
    live.current = calm
      ? Number(front)
      : THREE.MathUtils.damp(live.current, Number(front), 5, Math.min(delta, 0.05));
    group.current.scale.setScalar(THREE.MathUtils.lerp(0.72, 1.32, live.current));
  });
  const angle = index * STEP;
  return (
    <group rotation-y={angle}>
      <group
        ref={group}
        position-z={1.5}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          if (overPage(e) || e.delta > 6) return;
          e.stopPropagation();
          useStore.getState().set({ project: index });
        }}
      >
        <Model live={live} />
      </group>
    </group>
  );
}

/** A turntable with one object for each project. Drag to turn it, click to pick. */
export function Table() {
  const calm = useMemo(wantsLessMotion, []);
  const table = useRef<THREE.Group>(null!);
  const turn = useRef({ now: 0, goal: 0, held: false });

  const grab = useGrab({
    start: () => {
      turn.current.held = true;
      turn.current.goal = turn.current.now;
    },
    move: (dx) => {
      turn.current.goal += dx * 0.0075;
    },
    end: (moved) => {
      turn.current.held = false;
      if (moved < 7) return;
      const n = projects.length;
      const index = ((Math.round(-turn.current.goal / STEP) % n) + n) % n;
      useStore.getState().set({ project: index });
    },
  });

  useFrame((_, delta) => {
    if (!isNear("projects")) return;
    const t = turn.current;
    if (!t.held) {
      // The short way round to the picked project.
      const want = -useStore.getState().project * STEP;
      const full = Math.PI * 2;
      t.goal = want + Math.round((t.now - want) / full) * full;
    }
    t.now = calm
      ? t.goal
      : THREE.MathUtils.damp(t.now, t.goal, t.held ? 18 : 5, Math.min(delta, 0.05));
    table.current.rotation.y = t.now;
  });

  return (
    <At stop="projects">
      <group ref={table} position-y={TOP}>
        <group {...grab}>
          <mesh geometry={plate} material={steel} castShadow receiveShadow />
          {projects.map((_, i) => (
            <Item key={i} index={i} />
          ))}
        </group>
        {projects.map((p, i) => (
          <mesh
            key={p.id}
            position={[Math.sin(i * STEP) * 2.2, -0.15, Math.cos(i * STEP) * 2.2]}
            rotation-y={i * STEP}
            material={cobalt}
          >
            <boxGeometry args={[0.1, 0.07, 0.03]} />
          </mesh>
        ))}
      </group>
      <mesh position-y={TOP - 0.5} material={darkSteel} castShadow>
        <cylinderGeometry args={[0.5, 0.7, 0.55, 48]} />
      </mesh>
      <mesh position={[0, TOP - 0.75, WALL_Z / 2]} material={darkSteel} castShadow>
        <boxGeometry args={[0.7, 0.3, Math.abs(WALL_Z) + 0.6]} />
      </mesh>
    </At>
  );
}
