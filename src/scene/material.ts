import { ShaderMaterial, Texture, Vector2, Vector3 } from 'three'

/** The page background. Each channel sits on a 15-bit step, so plain fog never dithers. */
export const FOG = new Vector3(24 / 31, 24 / 31, 25 / 31)

/** Size of the picture in its own big pixels. Shared by every material. */
export const resolution = new Vector2(480, 300)

const vertexShader = /* glsl */ `
  uniform vec2 uResolution;
  uniform float uAffine;
  uniform vec2 uFog;
  varying vec3 vUv;
  varying vec2 vUvTrue;
  varying float vLight;
  varying float vFog;

  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vec4 clip = projectionMatrix * view;

    // The console had no sub-pixel vertices, so corners jump from pixel to pixel.
    if (clip.w > 0.0) {
      vec2 grid = uResolution * 0.5;
      clip.xy = floor(clip.xy / clip.w * grid + 0.5) / grid * clip.w;
    }

    // Undoing the perspective divide per vertex gives its bent textures.
    float w = max(clip.w, 0.2);
    vUv = vec3(uv * w, w);
    vUvTrue = uv;

    vec3 n = normalize(mat3(modelMatrix) * normal);
    float key = max(dot(n, normalize(vec3(-0.45, 0.75, 0.65))), 0.0);
    float height = (modelMatrix * vec4(position, 1.0)).y;
    vLight = (0.66 + 0.44 * key) * mix(0.82, 1.0, smoothstep(0.0, 0.7, height));
    vFog = smoothstep(uFog.x, uFog.y, -view.z);
    gl_Position = clip;
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uAffine;
  uniform float uLit;
  uniform vec2 uRepeat;
  uniform vec3 uFogColor;
  varying vec3 vUv;
  varying vec2 vUvTrue;
  varying float vLight;
  varying float vFog;

  float bayer(vec2 p) {
    ivec2 i = ivec2(mod(p, 4.0));
    int index = i.x + i.y * 4;
    int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
    return (float(m[index]) + 0.5) / 16.0;
  }

  void main() {
    vec2 uv = mix(vUvTrue, vUv.xy / vUv.z, uAffine) * uRepeat;
    vec3 color = texture2D(uMap, uv, -0.6).rgb * mix(1.0, vLight, uLit);
    color = mix(color, uFogColor, vFog);
    // Five bits a channel, with the rest traded for a pattern.
    color = floor(color * 31.0 + bayer(gl_FragCoord.xy)) / 31.0;
    gl_FragColor = vec4(color, 1.0);
  }
`

export function createMaterial(
  map: Texture,
  options: { affine?: number; lit?: boolean; repeat?: number } = {},
) {
  const { affine = 1, lit = true, repeat = 1 } = options
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uMap: { value: map },
      uResolution: { value: resolution },
      uAffine: { value: affine },
      uLit: { value: lit ? 1 : 0 },
      uRepeat: { value: new Vector2(repeat, repeat) },
      uFog: { value: new Vector2(8, 17) },
      uFogColor: { value: FOG },
    },
  })
}

/** A shadow the way the hardware faked it: every other pixel dark, no blending. */
export function createShadow() {
  return new ShaderMaterial({
    vertexShader: /* glsl */ `
      void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      void main() {
        if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard;
        gl_FragColor = vec4(vec3(13.0, 13.0, 15.0) / 31.0, 1.0);
      }
    `,
  })
}
