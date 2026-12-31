import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type ComponentType, type RefObject } from "react";
import * as THREE from "three";
import type { Project } from "../content";
import {
  cobalt,
  cobaltColor,
  darkSteel,
  drawn,
  enamel,
  felt,
  font,
  ink,
  paper,
  paperColor,
  steel,
  turned,
} from "./materials";

/** 0 while the model waits at the back, 1 while it stands in front. */
type ModelProps = { live: RefObject<number> };

const potShape = turned([
  [0, 0],
  [0.5, 0],
  [0.58, 0.05],
  [0.62, 0.34],
  [0.67, 0.36],
  [0.67, 0.39],
  [0.6, 0.39],
  [0.56, 0.09],
  [0, 0.06],
]);
const lidShape = turned([
  [0.63, 0],
  [0.65, 0.02],
  [0.55, 0.1],
  [0.3, 0.17],
  [0.06, 0.19],
  [0.05, 0.24],
  [0.1, 0.28],
  [0.09, 0.33],
  [0, 0.35],
]);

/** A shabu pot with two soups. The lid lifts when it is in front. */
function Shabu({ live }: ModelProps) {
  const lid = useRef<THREE.Group>(null!);
  const divider = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      [-0.57, -0.28, 0, 0.28, 0.57].map(
        (x, i) => new THREE.Vector3(x, 0, i === 1 ? 0.17 : i === 3 ? -0.17 : 0),
      ),
    );
    const shape = new THREE.Shape([
      new THREE.Vector2(-0.12, -0.015),
      new THREE.Vector2(0.12, -0.015),
      new THREE.Vector2(0.12, 0.015),
      new THREE.Vector2(-0.12, 0.015),
    ]);
    return new THREE.ExtrudeGeometry(shape, { extrudePath: curve, steps: 40, bevelEnabled: false });
  }, []);
  const soups = useMemo(() => {
    const map = drawn(512, 512, (g, w) => {
      g.fillStyle = "#e9dcc0";
      g.fillRect(0, 0, w, w);
      g.fillStyle = "#9c3a22";
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, w / 2);
      g.bezierCurveTo(w * 0.25, w * 0.78, w * 0.4, w * 0.58, w / 2, w / 2);
      g.bezierCurveTo(w * 0.6, w * 0.42, w * 0.75, w * 0.22, w, w / 2);
      g.lineTo(w, 0);
      g.fill();
    });
    return new THREE.MeshPhysicalMaterial({ map, roughness: 0.25, clearcoat: 0.6 });
  }, []);
  const bits = useMemo(
    () =>
      [
        ["#f1b48f", -0.25, -0.22, 0.09],
        ["#3f7d46", 0.12, -0.3, 0.07],
        ["#f4efe3", 0.32, -0.1, 0.08],
        ["#3f7d46", -0.3, 0.3, 0.075],
        ["#c9603f", 0.05, 0.28, 0.09],
        ["#f4efe3", 0.3, 0.26, 0.075],
      ] as [string, number, number, number][],
    [],
  );
  useFrame((_, dt) => {
    const g = lid.current;
    g.position.y = THREE.MathUtils.damp(g.position.y, 0.43 + live.current * 0.42, 6, dt);
    g.position.x = THREE.MathUtils.damp(g.position.x, live.current * 0.42, 6, dt);
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, live.current * -0.75, 6, dt);
  });
  return (
    <group>
      <mesh position-y={0.06} material={darkSteel} castShadow>
        <cylinderGeometry args={[0.52, 0.6, 0.12, 48]} />
      </mesh>
      <mesh position={[0, 0.07, 0.56]} rotation-x={Math.PI / 2} material={cobalt} castShadow>
        <cylinderGeometry args={[0.055, 0.055, 0.08, 24]} />
      </mesh>
      <group position-y={0.12}>
        <mesh geometry={potShape} material={steel} castShadow receiveShadow />
        <mesh position-y={0.3} rotation-x={-Math.PI / 2} material={soups} receiveShadow>
          <circleGeometry args={[0.585, 48]} />
        </mesh>
        <mesh geometry={divider} material={steel} position-y={0.27} />
        {bits.map(([color, x, z, r], i) => (
          <mesh key={i} position={[x, 0.31, z]} rotation={[0.2, i, 0.1]} castShadow>
            <cylinderGeometry args={[r, r, 0.035, i % 2 ? 7 : 20]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
        ))}
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * 0.7, 0.28, 0]}
            rotation-x={Math.PI / 2}
            material={darkSteel}
            castShadow
          >
            <torusGeometry args={[0.1, 0.022, 12, 28]} />
          </mesh>
        ))}
      </group>
      <group ref={lid} position-y={0.52}>
        <mesh geometry={lidShape} material={steel} castShadow />
      </group>
    </group>
  );
}

/** A desk fan, for the appliance shop. */
function Fan({ live }: ModelProps) {
  const blades = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const speed = useRef(0);
  const blade = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0.05, -0.05);
    s.bezierCurveTo(0.16, -0.2, 0.42, -0.2, 0.43, 0.02);
    s.bezierCurveTo(0.4, 0.14, 0.18, 0.1, 0.05, 0.05);
    return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false, curveSegments: 20 });
  }, []);
  useFrame(({ clock }, dt) => {
    speed.current = THREE.MathUtils.damp(speed.current, live.current * 13, 1.5, dt);
    blades.current.rotation.z -= speed.current * dt;
    head.current.rotation.y = Math.sin(clock.elapsedTime * 0.7) * 0.45 * live.current;
  });
  return (
    <group>
      <mesh position-y={0.05} material={enamel} castShadow>
        <cylinderGeometry args={[0.32, 0.38, 0.1, 48]} />
      </mesh>
      {[-0.1, 0, 0.1].map((x, i) => (
        <mesh key={x} position={[x, 0.11, 0.2]} material={i ? darkSteel : cobalt} castShadow>
          <boxGeometry args={[0.07, 0.04, 0.09]} />
        </mesh>
      ))}
      <mesh position-y={0.36} material={steel} castShadow>
        <cylinderGeometry args={[0.035, 0.045, 0.55, 24]} />
      </mesh>
      <group ref={head} position-y={0.86}>
        <mesh position-z={-0.14} rotation-x={Math.PI / 2} material={enamel} castShadow>
          <capsuleGeometry args={[0.12, 0.16, 8, 32]} />
        </mesh>
        <group ref={blades} position-z={0.05}>
          {[0, 1, 2].map((i) => (
            <group key={i} rotation-z={(i * Math.PI * 2) / 3}>
              <mesh geometry={blade} material={cobalt} rotation-x={0.35} castShadow />
            </group>
          ))}
          <mesh rotation-x={Math.PI / 2} position-z={0.02} material={steel}>
            <cylinderGeometry args={[0.075, 0.075, 0.09, 32]} />
          </mesh>
        </group>
        {[-0.05, 0.16].map((z) => (
          <group key={z} position-z={z}>
            {[0.5, 0.36, 0.22].map((r) => (
              <mesh key={r} material={steel} castShadow={r === 0.5}>
                <torusGeometry args={[r, r === 0.5 ? 0.016 : 0.006, 10, 64]} />
              </mesh>
            ))}
            {Array.from({ length: 12 }, (_, i) => (
              <mesh key={i} rotation-z={(i * Math.PI) / 12} material={steel}>
                <boxGeometry args={[1, 0.007, 0.007]} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </group>
  );
}

const WORDS = ["The", "results", "are", "kinda", "good"];

/** Word tiles under a reader that goes both ways, like the Bi-LSTM. It lifts the informal one. */
function Words({ live }: ModelProps) {
  const reader = useRef<THREE.Group>(null!);
  const tiles = useRef<THREE.Group>(null!);
  const faces = useMemo(
    () =>
      WORDS.map((word) => {
        const found = word === "kinda";
        const map = drawn(256, 192, (g, w, h) => {
          g.fillStyle = found ? cobaltColor : paperColor;
          g.fillRect(0, 0, w, h);
          g.fillStyle = found ? "#fff" : ink;
          g.font = font(68, 650);
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText(word, w / 2, h / 2 + 4, w - 24);
        });
        return [
          paper,
          paper,
          paper,
          paper,
          new THREE.MeshStandardMaterial({ map, roughness: 0.7 }),
          paper,
        ];
      }),
    [],
  );
  useFrame(({ clock }, dt) => {
    const x = Math.sin(clock.elapsedTime * 1.1) * 0.74 * live.current;
    reader.current.position.x = THREE.MathUtils.damp(reader.current.position.x, x, 8, dt);
    tiles.current.children.forEach((tile, i) => {
      const up = i === 3 ? live.current * 0.3 : 0;
      tile.position.y = THREE.MathUtils.damp(tile.position.y, 0.34 + up, 5, dt);
    });
  });
  return (
    <group>
      <mesh position-y={0.07} material={darkSteel} castShadow receiveShadow>
        <boxGeometry args={[1.85, 0.14, 0.5]} />
      </mesh>
      <group ref={tiles}>
        {WORDS.map((word, i) => (
          <mesh
            key={word}
            position={[(i - 2) * 0.355, 0.34, 0.02]}
            rotation-x={-0.12}
            material={faces[i]}
            castShadow
          >
            <boxGeometry args={[0.335, 0.38, 0.06]} />
          </mesh>
        ))}
      </group>
      <group ref={reader} position-z={0.02}>
        {[-0.2, 0.2].map((x) => (
          <mesh key={x} position={[x, 0.62, 0]} material={steel} castShadow>
            <boxGeometry args={[0.035, 1, 0.2]} />
          </mesh>
        ))}
        <mesh position-y={1.12} material={steel} castShadow>
          <boxGeometry args={[0.44, 0.07, 0.24]} />
        </mesh>
      </group>
    </group>
  );
}

/** A hand of character cards, with plain figures and no game art. */
function Cards({ live }: ModelProps) {
  const hand = useRef<THREE.Group>(null!);
  const faces = useMemo(
    () =>
      ["#1a3be0", "#37414a", "#7e8a94", "#24314f", "#5c74e8"].map((color, i) => {
        const map = drawn(320, 460, (g, w, h) => {
          g.fillStyle = paperColor;
          g.fillRect(0, 0, w, h);
          g.fillStyle = color;
          g.fillRect(18, 18, w - 36, h - 140);
          g.save();
          g.beginPath();
          g.rect(18, 18, w - 36, h - 140);
          g.clip();
          g.fillStyle = "#e6eaec";
          g.beginPath();
          g.arc(w / 2, 150, 52 + (i % 3) * 5, 0, 7);
          g.fill();
          g.beginPath();
          g.ellipse(w / 2, 350, 100 + (i % 2) * 22, 130, 0, 0, 7);
          g.fill();
          g.restore();
          g.fillStyle = "#c2c9ce";
          g.fillRect(24, h - 92, 170, 16);
          g.fillRect(24, h - 60, 230 - i * 14, 12);
        });
        return [
          paper,
          paper,
          paper,
          paper,
          new THREE.MeshStandardMaterial({ map, roughness: 0.55 }),
          paper,
        ];
      }),
    [],
  );
  useFrame((_, dt) => {
    hand.current.children.forEach((card, i) => {
      const spread = 0.05 + live.current * 0.27;
      card.rotation.z = THREE.MathUtils.damp(card.rotation.z, (2 - i) * spread, 6, dt);
    });
  });
  return (
    <group>
      <mesh position-y={0.08} material={darkSteel} castShadow>
        <boxGeometry args={[0.8, 0.16, 0.5]} />
      </mesh>
      <group position={[0, 0.02, 0]} rotation-x={-0.12}>
        <group ref={hand}>
          {faces.map((face, i) => (
            <group key={i} position-z={(i - 2) * 0.045}>
              <mesh position-y={0.72} material={face} castShadow>
                <boxGeometry args={[0.6, 0.86, 0.018]} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}

/** A ball on an easing curve, for the portfolio about movement. */
function Ease({ live }: ModelProps) {
  const ball = useRef<THREE.Mesh>(null!);
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        Array.from({ length: 21 }, (_, i) => {
          const t = i / 20;
          return new THREE.Vector3(-0.8 + t * 1.6, 0.3 + t * t * (3 - 2 * t) * 0.75, 0);
        }),
      ),
    [],
  );
  useFrame(({ clock }) => {
    const beat = 0.5 - 0.5 * Math.cos(clock.elapsedTime * 1.7);
    curve.getPointAt(beat * live.current * 0.94 + 0.03, ball.current.position);
    ball.current.position.y += 0.13;
  });
  return (
    <group>
      <mesh position-y={0.05} material={darkSteel} castShadow receiveShadow>
        <boxGeometry args={[1.9, 0.1, 0.5]} />
      </mesh>
      {[-0.07, 0.07].map((z) => (
        <mesh key={z} position-z={z} material={steel} castShadow>
          <tubeGeometry args={[curve, 60, 0.022, 10]} />
        </mesh>
      ))}
      {[0.06, 0.36, 0.64, 0.94].map((t) => {
        const p = curve.getPointAt(t);
        return (
          <mesh key={t} position={[p.x, p.y / 2 + 0.04, 0]} material={steel} castShadow>
            <boxGeometry args={[0.035, p.y - 0.06, 0.16]} />
          </mesh>
        );
      })}
      <mesh ref={ball} material={cobalt} castShadow>
        <sphereGeometry args={[0.13, 40, 28]} />
      </mesh>
    </group>
  );
}

/** A page frame that narrows and widens while its blocks find a new layout. */
function Layout({ live }: ModelProps) {
  const sides = useRef<THREE.Group>(null!);
  const beams = useRef<THREE.Group>(null!);
  const blocks = useRef<THREE.Group>(null!);
  useFrame(({ clock }, dt) => {
    const narrow =
      THREE.MathUtils.smoothstep(Math.sin(clock.elapsedTime * 0.9), -0.35, 0.35) * live.current;
    const w = THREE.MathUtils.lerp(1.6, 0.74, narrow);
    sides.current.children.forEach((side, i) => (side.position.x = (i ? 0.5 : -0.5) * w));
    beams.current.children.forEach((beam) => (beam.scale.x = w));
    const wide = [
      [0, 0.98, 1.44, 0.2],
      [-0.49, 0.55, 0.44, 0.5],
      [0, 0.55, 0.44, 0.5],
      [0.49, 0.55, 0.44, 0.5],
    ];
    const tall = [
      [0, 1.02, 0.6, 0.14],
      [0, 0.8, 0.6, 0.22],
      [0, 0.54, 0.6, 0.22],
      [0, 0.28, 0.6, 0.22],
    ];
    blocks.current.children.forEach((block, i) => {
      const at = narrow > 0.5 ? tall[i] : wide[i];
      block.position.x = THREE.MathUtils.damp(block.position.x, at[0], 9, dt);
      block.position.y = THREE.MathUtils.damp(block.position.y, at[1], 9, dt);
      block.scale.x = THREE.MathUtils.damp(block.scale.x, at[2], 9, dt);
      block.scale.y = THREE.MathUtils.damp(block.scale.y, at[3], 9, dt);
    });
  });
  return (
    <group>
      <mesh position-y={0.04} material={darkSteel} castShadow>
        <boxGeometry args={[1.9, 0.08, 0.5]} />
      </mesh>
      <group ref={sides}>
        {[0, 1].map((i) => (
          <mesh key={i} position-y={0.66} material={steel} castShadow>
            <boxGeometry args={[0.05, 1.16, 0.12]} />
          </mesh>
        ))}
      </group>
      <group ref={beams}>
        {[0.11, 1.21].map((y) => (
          <mesh key={y} position-y={y} material={steel} castShadow>
            <boxGeometry args={[1, 0.05, 0.12]} />
          </mesh>
        ))}
      </group>
      <group ref={blocks}>
        {[cobalt, enamel, felt, enamel].map((material, i) => (
          <mesh key={i} position={[0, 0.6, 0]} scale={[0.4, 0.3, 1]} material={material} castShadow>
            <boxGeometry args={[1, 1, 0.07]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export const models: Record<Project["id"], ComponentType<ModelProps>> = {
  shabu: Shabu,
  words: Words,
  khaikhong: Fan,
  valorant: Cards,
  nath: Ease,
  jjson: Layout,
};
