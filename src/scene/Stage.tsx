import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { shadeRoom, useStore } from "../lib/store";
import { Capsule } from "./Capsule";
import { DeskScene } from "./DeskScene";
import { Delivery } from "./Delivery";
import { Drawer } from "./Drawer";
import { Table } from "./Table";
import { FOV, Rig, travel } from "./Rig";
import { Room } from "./Room";

/** One key light with shadows that follows the camera down, and soft panels for the reflections. */
function Lights({ shadows }: { shadows: boolean }) {
  const key = useRef<THREE.DirectionalLight>(null!);
  const fill = useRef<THREE.HemisphereLight>(null!);
  const scene = useThree((s) => s.scene);
  const target = useMemo(() => new THREE.Object3D(), []);

  const level = useRef(0);
  const shown = useRef(-1);
  useEffect(() => () => shadeRoom(), []);
  useFrame((_, delta) => {
    const { y } = travel;
    target.position.set(0, y, 0);
    key.current.position.set(-5, y + 7, 8);
    // The room goes dark around the approval desk.
    const goal = useStore.getState().dark ? 1 : 0;
    const dark = (level.current = THREE.MathUtils.damp(
      level.current,
      goal,
      14,
      Math.min(delta, 0.2),
    ));
    if (Math.abs(dark - shown.current) > 0.004) shadeRoom((shown.current = dark));
    key.current.intensity = THREE.MathUtils.lerp(2, 0.03, dark);
    fill.current.intensity = THREE.MathUtils.lerp(0.85, 0.035, dark);
    scene.environmentIntensity = THREE.MathUtils.lerp(0.62, 0.11, dark);
  });

  return (
    <>
      <primitive object={target} />
      <hemisphereLight ref={fill} args={["#ffffff", "#b9c2c9", 1.1]} />
      <directionalLight
        ref={key}
        target={target}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-radius={7}
        shadow-blurSamples={14}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-near={0.5}
        shadow-camera-far={26}
      />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#a9b2b9"]} />
        <Lightformer
          form="rect"
          intensity={5}
          position={[0, 6, 3]}
          scale={[9, 3, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={6}
          position={[-6, 1, 3]}
          scale={[1, 9, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={3}
          position={[6, 0, 4]}
          scale={[0.6, 9, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.15}
          position={[1.5, 0, 7]}
          scale={[3, 9, 1]}
          target={[0, 0, 0]}
        />
      </Environment>
    </>
  );
}

/** Tells the page that the first picture is there, or that the browser took it away. */
function Ready({ onLost }: { onLost: () => void }) {
  const frames = useRef(0);
  const { gl, scene, camera } = useThree();
  // Compile every shader now, so no stop stutters when the camera first gets there.
  useEffect(() => {
    void gl.compileAsync(scene, camera);
    // The same for the drawn pictures, one in each frame.
    const maps = new Set<THREE.Texture>();
    scene.traverse((o) => {
      const { map } = ((o as THREE.Mesh).material ?? {}) as { map?: THREE.Texture | null };
      if (map) maps.add(map);
    });
    const left = [...maps];
    const next = () => {
      const map = left.pop();
      if (!map) return;
      gl.initTexture(map);
      id = requestAnimationFrame(next);
    };
    let id = requestAnimationFrame(next);
    return () => cancelAnimationFrame(id);
  }, [gl, scene, camera]);
  useEffect(() => {
    gl.domElement.addEventListener("webglcontextlost", onLost);
    return () => gl.domElement.removeEventListener("webglcontextlost", onLost);
  }, [gl, onLost]);
  useFrame(() => {
    if (++frames.current === 3) useStore.getState().set({ sceneReady: true });
  });
  useEffect(() => () => useStore.getState().set({ sceneReady: false }), []);
  return null;
}

export default function Stage({ light, onLost }: { light: boolean; onLost: () => void }) {
  const [{ dpr, shadows }, setQuality] = useState(() => ({
    dpr: light ? 0.3 : Math.min(devicePixelRatio, 2),
    shadows: !light,
  }));
  // A slow device first loses sharpness, then the shadows.
  const easeOff = () =>
    setQuality((q) =>
      q.dpr > 1 ? { ...q, dpr: Math.max(1, q.dpr * 0.75) } : { ...q, shadows: false },
    );
  return (
    <Canvas
      shadows="variance"
      dpr={dpr}
      camera={{ fov: FOV, near: 0.5, far: 60 }}
      gl={{
        antialias: !light,
        powerPreference: "high-performance",
        toneMapping: THREE.NeutralToneMapping,
      }}
      eventSource={document.body}
      eventPrefix="client"
    >
      <PerformanceMonitor onDecline={easeOff} flipflops={3} />
      <Rig />
      <Lights shadows={shadows} />
      <Room />
      <Capsule />
      <DeskScene shadows={shadows} />
      <Table />
      <Drawer />
      <Delivery />
      <Ready onLost={onLost} />
    </Canvas>
  );
}
