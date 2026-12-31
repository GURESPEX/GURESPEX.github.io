import { useFrame } from "@react-three/fiber";
import { useRef, type ReactNode } from "react";
import type * as THREE from "three";
import { stops, type Stop } from "../content";
import { travel } from "./Rig";
import { focus } from "./track";

export const isNear = (stop: Stop) => Math.abs(travel.place - stops.indexOf(stop)) < 0.95;

/** Holds what stands at a stop and hides it while the camera is elsewhere. */
export function At({ stop, children }: { stop: Stop; children: ReactNode }) {
  const group = useRef<THREE.Group>(null!);
  useFrame(() => {
    group.current.visible = isNear(stop);
  });
  return (
    <group ref={group} position={focus[stop]}>
      {children}
    </group>
  );
}
