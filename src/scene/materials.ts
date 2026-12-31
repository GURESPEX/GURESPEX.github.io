import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

export const ink = "#14181c";
export const paperColor = "#f6f7f7";
export const cobaltColor = "#1a3be0";

export const steel = new THREE.MeshStandardMaterial({
  color: "#cdd3d7",
  metalness: 0.9,
  roughness: 0.3,
});
export const darkSteel = new THREE.MeshStandardMaterial({
  color: "#4a525a",
  metalness: 0.75,
  roughness: 0.42,
});
export const cobalt = new THREE.MeshPhysicalMaterial({
  color: cobaltColor,
  metalness: 0.1,
  roughness: 0.34,
  clearcoat: 0.7,
  clearcoatRoughness: 0.2,
});
export const felt = new THREE.MeshStandardMaterial({ color: "#1b1f24", roughness: 1 });
export const paper = new THREE.MeshStandardMaterial({
  color: paperColor,
  roughness: 0.85,
  side: THREE.DoubleSide,
});
export const enamel = new THREE.MeshStandardMaterial({
  color: "#e9ecee",
  roughness: 0.5,
  metalness: 0.05,
});
export const lampOff = new THREE.MeshStandardMaterial({ color: "#7e878f", roughness: 0.4 });

/** Glass that is clear in the middle and bright at the edge, like a real tube. No refraction pass. */
function makeGlass(clear: number, edge: number, side: THREE.Side) {
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#eaf1f4",
    transparent: true,
    roughness: 0.04,
    metalness: 0,
    envMapIntensity: 1.5,
    depthWrite: false,
    side,
  });
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
       float shine = max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b);
       float rim = pow(1.0 - facing, 2.4);
       outgoingLight = mix(outgoingLight, vec3(0.3, 0.38, 0.45), rim * 0.7);
       diffuseColor.a = mix(${clear.toFixed(2)}, ${edge.toFixed(2)}, rim) + smoothstep(1.0, 2.2, shine) * 0.45;
       #include <opaque_fragment>`,
    );
  };
  glass.customProgramCacheKey = () => `glass-${clear}-${edge}`;
  return glass;
}
export const glass = makeGlass(0.13, 0.95, THREE.FrontSide);
export const glassInside = makeGlass(0.04, 0.4, THREE.BackSide);

/** A part from the lathe: [radius, height] from the bottom up, with crisp edges. */
export const turned = (profile: number[][], segments = 48) =>
  toCreasedNormals(
    new THREE.LatheGeometry(
      profile.map(([x, y]) => new THREE.Vector2(x, y)),
      segments,
    ),
    0.75,
  );

/** A texture drawn on a 2D canvas. Fonts are loaded before the scene starts. */
export function drawn(
  width: number,
  height: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export const font = (size: number, weight = 600, wide = false) => {
  // Safari has no fontStretch on canvas and draws the normal width, which still fits.
  return `${wide ? "expanded " : ""}${weight} ${size}px "Archivo Variable", sans-serif`;
};
