import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { jobs } from "../content";
import {
  cobalt,
  darkSteel,
  drawn,
  font,
  glass,
  glassInside,
  lampOff,
  steel,
  turned,
} from "./materials";
import { travel } from "./Rig";
import { END, GlassPath, MOUTH, TUBE, WALL_Z, focus, rests, track } from "./track";

const UP = new THREE.Vector3(0, 1, 0);

/** Position and turn of a part that sits around the tube. */
function pose(u: number) {
  const position = track.getPointAt(u);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(UP, track.getTangentAt(u));
  return { position, quaternion };
}

const collarShape = turned(
  [
    [TUBE + 0.005, -0.15],
    [TUBE + 0.1, -0.15],
    [TUBE + 0.115, -0.13],
    [TUBE + 0.115, -0.05],
    [TUBE + 0.075, -0.035],
    [TUBE + 0.075, 0.035],
    [TUBE + 0.115, 0.05],
    [TUBE + 0.115, 0.13],
    [TUBE + 0.1, 0.15],
    [TUBE + 0.005, 0.15],
  ],
  48,
);

const mouthShape = turned(
  [
    [TUBE + 0.005, -0.5],
    [TUBE + 0.09, -0.5],
    [TUBE + 0.1, -0.48],
    [TUBE + 0.1, -0.14],
    [TUBE + 0.14, -0.08],
    [TUBE + 0.2, 0.04],
    [TUBE + 0.31, 0.15],
    [TUBE + 0.335, 0.19],
    [TUBE + 0.32, 0.215],
    [TUBE + 0.27, 0.2],
    [TUBE + 0.15, 0.06],
    [TUBE + 0.04, -0.1],
    [TUBE + 0.005, -0.2],
  ],
  72,
);

function Collars() {
  const collars = useRef<THREE.InstancedMesh>(null!);
  const rods = useRef<THREE.InstancedMesh>(null!);
  const plates = useRef<THREE.InstancedMesh>(null!);
  const spots = useMemo(() => {
    const total = track.getLength();
    const count = Math.round(((END - MOUTH) * total) / 2.6);
    // No collar where a station already holds the tube.
    return Array.from(
      { length: count },
      (_, i) => MOUTH + ((i + 0.9) / count) * (END - MOUTH),
    ).filter((u) => rests.every((r, i) => i > 4 || Math.abs(u - r) * total > 1.7));
  }, []);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const one = new THREE.Vector3(1, 1, 1);
    const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    spots.forEach((u, i) => {
      const { position, quaternion } = pose(u);
      collars.current.setMatrixAt(i, m.compose(position, quaternion, one));
      const from = position.z - TUBE - 0.05;
      const long = from - WALL_Z;
      const mid = new THREE.Vector3(position.x, position.y, WALL_Z + long / 2);
      rods.current.setMatrixAt(i, m.compose(mid, flat, new THREE.Vector3(1, long, 1)));
      const foot = new THREE.Vector3(position.x, position.y, WALL_Z + 0.03);
      plates.current.setMatrixAt(i, m.compose(foot, flat, one));
    });
    for (const mesh of [collars, rods, plates]) {
      mesh.current.instanceMatrix.needsUpdate = true;
      mesh.current.computeBoundingSphere();
    }
  }, [spots]);

  return (
    <>
      <instancedMesh
        ref={collars}
        args={[collarShape, steel, spots.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh ref={rods} args={[undefined, darkSteel, spots.length]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 1, 16]} />
      </instancedMesh>
      <instancedMesh ref={plates} args={[undefined, steel, spots.length]} receiveShadow castShadow>
        <cylinderGeometry args={[0.24, 0.24, 0.06, 32]} />
      </instancedMesh>
    </>
  );
}

/** The sleeve at a job. Its lamp turns cobalt while the capsule is inside. */
function Station({ stop }: { stop: number }) {
  const lamp = useRef<THREE.Mesh>(null!);
  const { position, quaternion } = useMemo(() => pose(rests[stop]), [stop]);
  const lit = useMemo(() => {
    const m = cobalt.clone();
    m.emissive.set("#1a3be0");
    m.emissiveIntensity = 1.2;
    return m;
  }, []);
  useFrame(() => {
    lamp.current.material = Math.abs(travel.place - stop) < 0.12 ? lit : lampOff;
  });
  return (
    <group position={position} quaternion={quaternion}>
      {[-1.02, 1.02].map((y) => (
        <group key={y} position-y={y}>
          <mesh geometry={collarShape} material={darkSteel} scale={[1.08, 1.5, 1.08]} castShadow />
        </group>
      ))}
      {/* The last station faces the camera from the other side. */}
      <group rotation-y={stop === 4 ? 0.75 : 0}>
        {[0.3, 2.84, 3.9, 5.5].map((a) => (
          <mesh
            key={a}
            position={[Math.cos(a) * (TUBE + 0.09), 0, Math.sin(a) * (TUBE + 0.09)]}
            material={steel}
            castShadow
          >
            <cylinderGeometry args={[0.03, 0.03, 2, 12]} />
          </mesh>
        ))}
      </group>
      <mesh ref={lamp} position={[0, 1.02, TUBE + 0.15]} material={lampOff}>
        <sphereGeometry args={[0.07, 24, 16]} />
      </mesh>
    </group>
  );
}

const PANEL = 5;

function Wall() {
  const material = useMemo(() => {
    const map = drawn(512, 512, (g, w, h) => {
      g.fillStyle = "#dfe4e7";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#ccd3d8";
      g.fillRect(0, 0, w, 2);
      g.fillRect(0, 0, 2, h);
      g.fillStyle = "#eef1f2";
      g.fillRect(0, 2, w, 1.5);
      g.fillRect(2, 0, 1.5, h);
      for (const x of [18, w - 16])
        for (const y of [18, h - 16]) {
          g.fillStyle = "#b6bec4";
          g.beginPath();
          g.arc(x, y, 3.6, 0, 7);
          g.fill();
          g.fillStyle = "#eef1f2";
          g.beginPath();
          g.arc(x - 0.8, y - 0.8, 2.2, 0, 7);
          g.fill();
        }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(60 / PANEL, 130 / PANEL);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.75, metalness: 0.05 });
  }, []);
  return (
    <mesh position={[0, -45, WALL_Z]} material={material} receiveShadow>
      <planeGeometry args={[60, 130]} />
    </mesh>
  );
}

/** Large numerals painted on the wall behind a station. */
function Mark({ text, at, size = 1.9 }: { text: string; at: [number, number]; size?: number }) {
  const map = useMemo(
    () =>
      drawn(1024, 384, (g, w, h) => {
        g.font = font(330, 700, true);
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = "#b4bdc4";
        g.fillText(text, w / 2, h / 2 + 14, w);
      }),
    [text],
  );
  return (
    <mesh position={[at[0], at[1], WALL_Z + 0.01]} receiveShadow>
      <planeGeometry args={[size * 2.667, size]} />
      <meshStandardMaterial
        map={map}
        transparent
        roughness={0.8}
        polygonOffset
        polygonOffsetFactor={-1}
      />
    </mesh>
  );
}

/** The pressure in the tube. It rises with the speed of the scroll. */
function Gauge() {
  const needle = useRef<THREE.Group>(null!);
  const last = useRef({ place: 0, value: 0.18 });
  const face = useMemo(
    () =>
      drawn(512, 512, (g, w) => {
        g.fillStyle = "#f6f7f7";
        g.fillRect(0, 0, w, w);
        g.translate(w / 2, w / 2);
        g.strokeStyle = "#14181c";
        for (let i = 0; i <= 20; i++) {
          const a = -Math.PI * 1.25 + (i / 20) * Math.PI * 1.5;
          const long = i % 5 ? 18 : 40;
          g.lineWidth = i % 5 ? 4 : 8;
          g.beginPath();
          g.moveTo(Math.cos(a) * 210, Math.sin(a) * 210);
          g.lineTo(Math.cos(a) * (210 - long), Math.sin(a) * (210 - long));
          g.stroke();
        }
        g.strokeStyle = "#1a3be0";
        g.lineWidth = 14;
        g.beginPath();
        g.arc(0, 0, 226, Math.PI * -0.05, Math.PI * 0.25);
        g.stroke();
        g.fillStyle = "#14181c";
        g.textAlign = "center";
        g.font = font(38, 560);
        g.fillText("Pressure", 0, 130);
      }),
    [],
  );
  useFrame((_, delta) => {
    const l = last.current;
    const speed = Math.abs(travel.place - l.place) / Math.max(delta, 0.001);
    l.place = travel.place;
    l.value = THREE.MathUtils.damp(
      l.value,
      Math.min(0.95, 0.18 + speed * 0.9),
      5,
      Math.min(delta, 0.2),
    );
    needle.current.rotation.z = Math.PI * 0.75 - l.value * Math.PI * 1.5;
  });
  return (
    <group position={[1.75, 1.25, WALL_Z + 0.1]}>
      <mesh rotation-x={Math.PI / 2} material={steel} castShadow receiveShadow>
        <cylinderGeometry args={[0.56, 0.62, 0.2, 64]} />
      </mesh>
      <mesh position-z={0.105}>
        <circleGeometry args={[0.5, 64]} />
        <meshStandardMaterial map={face} roughness={0.6} />
      </mesh>
      <group ref={needle} position-z={0.125}>
        <mesh position-y={0.15} material={cobalt}>
          <boxGeometry args={[0.022, 0.5, 0.012]} />
        </mesh>
      </group>
      <mesh rotation-x={Math.PI / 2} position-z={0.13} material={darkSteel}>
        <cylinderGeometry args={[0.055, 0.055, 0.04, 32]} />
      </mesh>
    </group>
  );
}

export function Room() {
  const path = useMemo(() => new GlassPath(MOUTH, END), []);
  const mouth = useMemo(() => pose(MOUTH), []);
  const end = useMemo(() => pose(END), []);
  return (
    <>
      <Wall />
      {jobs.map((job, i) => (
        <Mark
          key={i}
          text={job.mark}
          size={[0.95, 0.95, 0.6, 0.6][i]}
          // Clear of the tube as the camera sees it: inside the loop, then beside the pipe.
          at={[
            [-0.95, 2.35, 0.74, -1.14][i],
            focus[`job-${i}` as "job-0"][1] + [-0.28, 2.1, 0.9, 1][i],
          ]}
        />
      ))}
      <mesh material={glassInside} renderOrder={2}>
        <tubeGeometry args={[path, 450, TUBE, 24]} />
      </mesh>
      <mesh material={glass} renderOrder={4}>
        <tubeGeometry args={[path, 450, TUBE, 24]} />
      </mesh>
      <Collars />
      {[1, 2, 3, 4].map((stop) => (
        <Station key={stop} stop={stop} />
      ))}
      <group position={mouth.position} quaternion={mouth.quaternion} rotation-order="XYZ">
        <mesh
          geometry={mouthShape}
          material={steel}
          rotation-x={Math.PI}
          castShadow
          receiveShadow
        />
      </group>
      <group position={end.position} quaternion={end.quaternion}>
        <mesh geometry={collarShape} scale={1.12} material={steel} castShadow receiveShadow />
      </group>
      <Gauge />
    </>
  );
}
