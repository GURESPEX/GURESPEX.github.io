import { Color, DoubleSide, ShaderMaterial, Texture, Vector2, Vector4 } from 'three'

/** Size of the picture in its own pixels. Shared by every material. */
export const resolution = { value: new Vector2(960, 540) }

/** How many lamps reach one thing that moves. */
export const LAMPS = 3

// The console's habits, kept mild: corners sit on whole pixels, textures bend a little
// where a face is big, light is worked out per corner, and colour has few steps.
const vertexHead = /* glsl */ `
  uniform vec2 uResolution;
  varying vec3 vUv;
  varying vec2 vUvTrue;
  varying vec4 vColor;

  void place(vec4 view, vec2 at) {
    vec4 clip = projectionMatrix * view;
    if (clip.w > 0.0) {
      vec2 grid = uResolution * 0.5;
      clip.xy = floor(clip.xy / clip.w * grid + 0.5) / grid * clip.w;
    }
    float w = max(clip.w, 0.2);
    vUv = vec3(at * w, w);
    vUvTrue = at;
    gl_Position = clip;
  }
`

const fragmentHead = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uAffine;
  varying vec3 vUv;
  varying vec2 vUvTrue;
  varying vec4 vColor;

  float bayer(vec2 p) {
    ivec2 i = ivec2(mod(p, 4.0));
    int index = i.x + i.y * 4;
    int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
    return (float(m[index]) + 0.5) / 16.0;
  }

  vec4 finish(vec3 color) {
    return vec4(floor(color * 47.0 + bayer(gl_FragCoord.xy)) / 47.0, 1.0);
  }
`

/** The hall: its light was baked into the corners, and a lit thing can be picked out. */
export function roomMaterial(map: Texture, affine = 0.35) {
  return new ShaderMaterial({
    vertexShader: /* glsl */ `
      ${vertexHead}
      attribute vec4 color;
      void main() {
        vColor = color;
        place(modelViewMatrix * vec4(position, 1.0), uv);
      }
    `,
    fragmentShader: /* glsl */ `
      ${fragmentHead}
      uniform float uPick;
      uniform float uPulse;
      void main() {
        vec2 uv = mix(vUvTrue, vUv.xy / vUv.z, uAffine);
        vec3 light = vColor.rgb * 2.0;
        light = mix(light, light * 1.15 + vec3(0.13, 0.09, 0.03), uPick * (0.75 + 0.25 * uPulse));
        gl_FragColor = finish(texture2D(uMap, uv, -0.5).rgb * light);
      }
    `,
    uniforms: {
      uMap: { value: map },
      uResolution: resolution,
      uAffine: { value: affine },
      uPick: { value: 0 },
      uPulse: { value: 0 },
    },
    side: DoubleSide,
  })
}

export type Light = { at: Array<Vector4>; color: Array<Color> }
export const noLight = (): Light => ({
  at: Array.from({ length: LAMPS }, () => new Vector4(0, 2, 0, 0)),
  color: Array.from({ length: LAMPS }, () => new Color(1, 1, 1)),
})

/** Whatever moves: lit at its corners by the nearest lamps and the evening. */
export function actorMaterial(
  map: Texture,
  light: Light,
  options: { tint?: Color; rect?: Vector4; glow?: number } = {},
) {
  return new ShaderMaterial({
    vertexShader: /* glsl */ `
      ${vertexHead}
      uniform vec4 uLamp[${LAMPS}];
      uniform vec3 uLampColor[${LAMPS}];
      uniform vec3 uTint;
      uniform float uGlow;
      #ifdef USE_TINT
        attribute vec4 color;
      #endif
      #include <common>
      #include <skinning_pars_vertex>
      void main() {
        vec3 objectNormal = normal.xyz;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        vec3 transformed = position;
        #include <skinning_vertex>
        vec4 world = modelMatrix * vec4(transformed, 1.0);
        vec3 n = normalize(mat3(modelMatrix) * objectNormal);

        // The evening from the visitor's side, the lamp light that comes back off the boards, then the lamps.
        vec3 lit = mix(vec3(0.44, 0.33, 0.34), vec3(0.56, 0.52, 0.66), 0.5 + 0.5 * n.y);
        lit += vec3(0.17, 0.15, 0.20) * max(n.z, 0.0);
        for (int i = 0; i < ${LAMPS}; i++) {
          vec3 way = uLamp[i].xyz - world.xyz;
          float d = length(way);
          float turn = max(dot(n, way / d) * 0.72 + 0.28, 0.0);
          lit += uLampColor[i] * uLamp[i].w * turn / (1.6 + d * d);
        }
        lit = lit / (1.0 + max(lit - 0.95, 0.0) * 0.55);

        vColor = vec4(mix(lit, vec3(1.08), uGlow), 1.0);
        #ifdef USE_TINT
          vColor.rgb *= mix(color.rgb, color.rgb * uTint, color.a);
        #endif
        place(viewMatrix * world, uv);
      }
    `,
    fragmentShader: /* glsl */ `
      ${fragmentHead}
      uniform vec4 uRect;
      uniform vec2 uShift;
      uniform vec3 uShine;
      void main() {
        vec2 uv = mix(vUvTrue, vUv.xy / vUv.z, uAffine);
        // A place in the atlas that can be changed or can run: eyes, labels, treads, the big screen.
        if (uRect.z > 0.0) uv = uRect.xy + fract(uv * 0.998 + 0.001 + uShift) * uRect.zw;
        vec3 color = texture2D(uMap, uv, -0.7).rgb * vColor.rgb * uShine;
        gl_FragColor = finish(color);
      }
    `,
    defines: options.tint ? { USE_TINT: '' } : {},
    uniforms: {
      uMap: { value: map },
      uResolution: resolution,
      uAffine: { value: 0.15 },
      uLamp: { value: light.at },
      uLampColor: { value: light.color },
      uTint: { value: options.tint ?? new Color(1, 1, 1) },
      uGlow: { value: options.glow ?? 0 },
      uRect: { value: options.rect ?? new Vector4(0, 0, 0, 0) },
      uShift: { value: new Vector2() },
      uShine: { value: new Color(1, 1, 1) },
    },
    side: DoubleSide,
  })
}

/** The evening sky: far away, so neither bent nor snapped. */
export function skyMaterial(map: Texture) {
  return new ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        vAt = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vAt;
      void main() { gl_FragColor = vec4(texture2D(uMap, vAt).rgb, 1.0); }
    `,
    uniforms: { uMap: { value: map } },
  })
}

/** A shadow the way the hardware faked it: pixels left out in a pattern, no blending. */
export function shadowMaterial() {
  return new ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        vAt = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        float r = length(vAt);
        vec2 p = floor(gl_FragCoord.xy);
        float even = mod(p.x + p.y, 2.0);
        if (r > 1.0 || even > 0.5 || (r > 0.72 && mod(p.x, 4.0) > 1.5)) discard;
        gl_FragColor = vec4(0.10, 0.06, 0.09, 1.0);
      }
    `,
  })
}
