import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { skills } from "../content";
import { cards } from "../lib/cards";
import { useStore, useLessMotion } from "../lib/store";
import { At, isNear } from "./At";
import { cobalt, darkSteel, drawn, enamel, font, ink, paper, paperColor, steel } from "./materials";
import { WALL_Z } from "./track";
import { overPage, useGrab } from "./useGrab";

const W = 1.9;
const H = 1.12;
const GAP = 0.2;
const FRONT = 1.45;
const FLOOR = -0.95;
const COLS = 5;
const ROWS = Math.ceil(cards.length / COLS);
const CELL_W = 400;
const CELL_H = 236;

const cardBox = new THREE.BoxGeometry(W, H, 0.014).translate(0, H / 2, 0);
const tabBox = new THREE.BoxGeometry(0.36, 0.13, 0.014).translate(0, H + 0.06, 0);

/** Drag left or toward you to flick through the cards, or click one to bring it up. */
export function Drawer() {
  const calm = useLessMotion();
  const holder = useRef<THREE.Group>(null!);
  const tilt = useRef(cards.map(() => 0));
  const from = useRef(0);
  /** How far the hand pulls past the first or the last card. */
  const past = useRef(0);

  // All faces share one picture, each card shows its own part of it.
  const { face, faces } = useMemo(() => {
    const map = drawn(COLS * CELL_W, ROWS * CELL_H, (g) => {
      cards.forEach((card, i) => {
        g.save();
        g.translate((i % COLS) * CELL_W, Math.floor(i / COLS) * CELL_H);
        g.fillStyle = paperColor;
        g.fillRect(0, 0, CELL_W, CELL_H);
        g.fillStyle = "#434c54";
        g.font = font(20, 500);
        g.fillText(card.group, 24, 40);
        g.fillStyle = cobaltLine;
        g.fillRect(24, 56, CELL_W - 48, 3);
        g.fillStyle = ink;
        g.font = font(card.name.length > 13 ? 38 : 50, 680, true);
        g.fillText(card.name, 22, 122, CELL_W - 44);
        g.fillStyle = "#d3d9dd";
        g.fillRect(24, 150, CELL_W - 48, 2);
        g.fillStyle = "#434c54";
        g.font = font(23, 500);
        g.fillText(card.use, 24, 190, CELL_W - 48);
        g.restore();
      });
    });
    return {
      face: new THREE.MeshStandardMaterial({ map, roughness: 0.8 }),
      faces: cards.map((_, i) => {
        const plane = new THREE.PlaneGeometry(W, H).translate(0, H / 2, 0.0085);
        const uv = plane.attributes.uv;
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        for (let k = 0; k < uv.count; k++)
          uv.setXY(k, (col + uv.getX(k)) / COLS, 1 - (row + 1 - uv.getY(k)) / ROWS);
        return plane;
      }),
    };
  }, []);

  const pick = (card: number) => {
    if (card !== useStore.getState().card) useStore.getState().set({ card });
  };
  const grab = useGrab({
    start: () => {
      from.current = useStore.getState().card;
    },
    move: (_dx, _dy, totalX, totalY) => {
      const goal = from.current + (totalY - totalX) / 36;
      const card = THREE.MathUtils.clamp(Math.round(goal), 0, cards.length - 1);
      past.current = THREE.MathUtils.clamp(goal - card, -6, 6);
      pick(card);
    },
    end: (_moved, cancelled) => {
      past.current = 0;
      // The finger was only scrolling the page.
      if (cancelled) pick(from.current);
    },
  });

  useFrame((_, delta) => {
    if (!isNear("skills")) return;
    const now = useStore.getState().card;
    const dt = Math.min(delta, 0.2);
    // At either end the cards give a little and spring back.
    const give = calm || Math.abs(past.current) < 1 ? 0 : past.current * 0.035;
    holder.current.position.z = THREE.MathUtils.damp(holder.current.position.z, give, 12, dt);
    holder.current.children.forEach((card, i) => {
      // Cards before the picked one lie forward, the ones behind it lean back.
      const goal = i < now ? 1.18 - Math.min(now - i, 8) * 0.012 : i === now ? -0.1 : -0.26;
      tilt.current[i] = calm ? goal : THREE.MathUtils.damp(tilt.current[i], goal, 11, dt);
      card.rotation.x = tilt.current[i];
      const lift = i === now ? 0.16 : 0;
      card.position.y = calm ? lift : THREE.MathUtils.damp(card.position.y, lift, 10, dt);
    });
  });

  const long = cards.length * GAP + 0.5;
  const back = FRONT + 0.3 - long;
  const tabs = skills.map(({ group }, g) => ({
    start: cards.findIndex((card) => card.group === group),
    x: -W / 2 + 0.2 + g * 0.375,
  }));

  return (
    <At stop="skills">
      {/* The cabinet on the wall, with the other drawers shut. */}
      <mesh position={[0, -0.35, WALL_Z + 0.3]} material={darkSteel} castShadow receiveShadow>
        <boxGeometry args={[5, 4.1, 0.6]} />
      </mesh>
      {[-1, 1].flatMap((x) =>
        [-1, 0, 1].map((y) => (
          <Front
            key={`${x}${y}`}
            at={[x * 1.22 * (y === 0 ? 1.62 : 1), -0.35 + y * 1.32, WALL_Z + 0.63]}
            wide={y === 0 ? 0.5 : 2.34}
          />
        )),
      )}

      <group {...grab}>
        {/* The open drawer. */}
        <group position={[0, FLOOR, 0]}>
          <mesh
            position={[0, -0.03, FRONT + 0.3 - long / 2]}
            material={steel}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[W + 0.24, 0.06, long]} />
          </mesh>
          {[-1, 1].map((x) => (
            <mesh
              key={x}
              position={[x * (W / 2 + 0.1), 0.3, FRONT + 0.3 - long / 2]}
              material={steel}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.05, 0.66, long]} />
            </mesh>
          ))}
          <mesh position={[0, 0.3, back]} material={steel}>
            <boxGeometry args={[W + 0.24, 0.66, 0.05]} />
          </mesh>
          <mesh position={[0, -0.2, FRONT + 0.32]} material={enamel} castShadow receiveShadow>
            <boxGeometry args={[W + 0.4, 0.62, 0.09]} />
          </mesh>
          <mesh
            position={[0, -0.2, FRONT + 0.44]}
            rotation-z={Math.PI / 2}
            material={cobalt}
            castShadow
          >
            <capsuleGeometry args={[0.05, 0.6, 8, 20]} />
          </mesh>
        </group>
        <group ref={holder} position={[0, FLOOR, 0]}>
          {cards.map((card, i) => {
            const tab = tabs.find((t) => t.start === i);
            return (
              <group
                key={card.name}
                position-z={FRONT - 0.05 - i * GAP}
                onClick={(e: ThreeEvent<MouseEvent>) => {
                  if (overPage(e) || e.delta > 6) return;
                  e.stopPropagation();
                  useStore.getState().set({ card: i });
                }}
              >
                <mesh geometry={cardBox} material={paper} castShadow receiveShadow />
                <mesh geometry={faces[i]} material={face} receiveShadow />
                {tab && <mesh geometry={tabBox} position-x={tab.x} material={cobalt} />}
              </group>
            );
          })}
        </group>
      </group>
    </At>
  );
}

const cobaltLine = "#1a3be0";

function Front({ at, wide }: { at: [number, number, number]; wide: number }) {
  return (
    <group position={at}>
      <mesh material={enamel} castShadow receiveShadow>
        <boxGeometry args={[wide, 1.2, 0.08]} />
      </mesh>
      <mesh position={[0, -0.15, 0.1]} rotation-z={Math.PI / 2} material={steel} castShadow>
        <capsuleGeometry args={[0.035, wide * 0.22, 8, 16]} />
      </mesh>
    </group>
  );
}
