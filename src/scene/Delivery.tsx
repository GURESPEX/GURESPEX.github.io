import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { person, stops } from "../content";
import { useStore, useLessMotion } from "../lib/store";
import { At, isNear } from "./At";
import { cobalt, darkSteel, font, ink, steel } from "./materials";
import { PaperSheet, drawMark } from "./sheet";
import { WALL_Z } from "./track";
import { useGrab } from "./useGrab";

const SHELF = -1.35;
const top = new THREE.MeshStandardMaterial({ color: "#8d979f", roughness: 0.7 });

function drawLetter(sheet: PaperSheet, approved: number) {
  sheet.draw((g, w) => {
    g.fillStyle = ink;
    g.font = font(60, 680, true);
    g.fillText("To Natthanan", 60, 130);
    g.font = font(34, 500);
    g.fillStyle = "#434c54";
    g.fillText(person.email, 60, 188, w - 120);
    g.fillStyle = "#ccd3d8";
    for (let i = 0; i < 9; i++) g.fillRect(60, 270 + i * 58, w - 120, 3);
    // The marks the visitor made on the approval desk.
    for (let i = 0; i < approved; i++) {
      g.save();
      g.translate(w - 250 - i * 70, 900 - i * 170);
      drawMark(g, 175, -0.12 + i * 0.15);
      g.restore();
    }
  });
}

/** The end of the line: the capsule on its tray, a letter, and a lever that sends it back up. */
export function Delivery() {
  const calm = useLessMotion();
  const letter = useMemo(() => new PaperSheet(), []);
  const lever = useRef<THREE.Group>(null!);
  const pull = useRef({ held: false, angle: 0, goal: 0 });
  const approved = useStore((s) => s.desk.approved.length);

  useEffect(() => drawLetter(letter, approved), [letter, approved]);

  const up = () => scrollTo({ top: 0, behavior: calm ? "instant" : "smooth" });
  const grab = useGrab({
    start: () => {
      pull.current.held = true;
    },
    move: (_dx, _dy, totalX, totalY) => {
      pull.current.goal = THREE.MathUtils.clamp(Math.max(totalX, totalY) * 0.012, 0, 1);
    },
    end: (moved, cancelled) => {
      const p = pull.current;
      p.held = false;
      // A full pull or a plain click sends the capsule home.
      if (!cancelled && (p.goal > 0.7 || moved < 6)) {
        p.angle = 1;
        up();
      }
      p.goal = 0;
    },
  });

  // A finger on the lever pulls it down. Without this the browser scrolls the page instead.
  const here = useStore((s) => stops[s.stop] === "contact");
  useEffect(() => {
    if (!here) return;
    const keep = (e: TouchEvent) => {
      if (pull.current.held && e.cancelable) e.preventDefault();
    };
    addEventListener("touchstart", keep, { passive: false });
    return () => removeEventListener("touchstart", keep);
  }, [here]);

  useFrame((_, delta) => {
    if (!isNear("contact")) return;
    const p = pull.current;
    p.angle = THREE.MathUtils.damp(p.angle, p.goal, p.held ? 20 : 4, Math.min(delta, 0.2));
    lever.current.rotation.z = 0.35 - p.angle * 1.15;
  });

  return (
    <At stop="contact">
      <mesh position={[0.2, SHELF - 0.09, -0.35]} material={darkSteel} castShadow receiveShadow>
        <boxGeometry args={[5.4, 0.18, 3.9]} />
      </mesh>
      <mesh
        position={[0.2, SHELF + 0.005, -0.35]}
        rotation-x={-Math.PI / 2}
        material={top}
        receiveShadow
      >
        <planeGeometry args={[5.3, 3.8]} />
      </mesh>
      {[-1.8, 2.2].map((x) => (
        <mesh key={x} position={[x, SHELF - 0.5, WALL_Z + 0.9]} material={steel} castShadow>
          <boxGeometry args={[0.14, 0.7, 1.8]} />
        </mesh>
      ))}

      {/* The tray under the capsule. */}
      <mesh position={[1.05, -0.5, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[0.5, 0.5, 1.9, 40, 1, true, Math.PI * 1.18, Math.PI * 0.64]} />
        <meshStandardMaterial
          color="#a9b1b8"
          metalness={0.9}
          roughness={0.35}
          side={THREE.DoubleSide}
        />
      </mesh>
      {[0.4, 1.7].map((x) => (
        <mesh key={x} position={[x, (SHELF - 1) / 2, 0]} material={darkSteel} castShadow>
          <boxGeometry args={[0.12, Math.abs(SHELF + 1), 0.5]} />
        </mesh>
      ))}

      <mesh
        geometry={letter.geometry}
        material={letter.material}
        position={[-0.75, SHELF + 0.02, 0.55]}
        rotation={[-Math.PI / 2, 0, 0.16]}
        scale={0.78}
        receiveShadow
      />

      <group position={[2.1, SHELF, 0.95]}>
        <mesh position-y={0.1} material={darkSteel} castShadow>
          <boxGeometry args={[0.62, 0.2, 0.44]} />
        </mesh>
        <group ref={lever} position-y={0.18}>
          <mesh position-y={0.42} material={steel} castShadow>
            <cylinderGeometry args={[0.04, 0.05, 0.84, 20]} />
          </mesh>
          <mesh position-y={0.9} material={cobalt} castShadow>
            <sphereGeometry args={[0.14, 36, 24]} />
          </mesh>
          <mesh position-y={0.55} {...grab}>
            <boxGeometry args={[0.6, 1.4, 0.6]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      </group>
    </At>
  );
}
