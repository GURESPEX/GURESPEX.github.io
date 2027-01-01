type Vec = [number, number, number]

type Frame = {
  eye: Vec
  look: Vec
  fov: number
  /** Moves the subject by a share of the screen: right and up are positive. */
  shift: [number, number]
  /** On tall screens: this many metres of the subject fill the open band above the words. */
  metres?: number
  /** And never less than this many from side to side. */
  across?: number
  /** Turns him to this camera, where the pose alone would show him from the side. */
  turn?: number
}

export type Pose = 'counter' | 'desk' | 'greet'

export type Shot = { pose: Pose; wide: Frame; tall: Frame }

export const POSES: Record<Pose, { at: Vec; turn: number }> = {
  counter: { at: [0, 0, 0], turn: 0 },
  desk: { at: [-3.78, 0, 1], turn: -Math.PI / 2 },
  greet: { at: [0.2, 0, 2.7], turn: 0 },
}

// Fixed cameras, one for each part of the page. The page cuts between them.
export const SHOTS = {
  hero: {
    pose: 'counter',
    wide: { eye: [-2.6, 1.75, 3.8], look: [0.2, 1.1, 0.95], fov: 47, shift: [0.27, 0] },
    tall: {
      eye: [-2.3, 1.5, 3.9],
      look: [0.3, 0.98, 0.95],
      fov: 38,
      shift: [0, 0],
      metres: 2.25,
      across: 3.0,
    },
  },
  method: {
    pose: 'counter',
    wide: { eye: [-3.0, 3.0, 8.6], look: [1.0, 0.95, 1.7], fov: 44, shift: [0, 0.14] },
    tall: { eye: [-2.6, 3.4, 7.6], look: [0.1, 0.75, 1.75], fov: 54, shift: [0, 0.22] },
  },
  // The close look while a job is read. It takes over from `method` and is never named by a section.
  review: {
    pose: 'counter',
    wide: { eye: [1.55, 1.7, 2.75], look: [0.0, 0.99, 0.35], fov: 30, shift: [0, 0] },
    tall: { eye: [1.55, 1.7, 2.75], look: [0.0, 0.99, 0.35], fov: 30, shift: [0, 0] },
  },
  // Over his shoulder, down the belt to the door.
  door: {
    pose: 'counter',
    wide: { eye: [-0.5, 1.95, 1.75], look: [4.0, 1.25, 0.65], fov: 36, shift: [0, 0] },
    tall: { eye: [-0.5, 1.95, 1.75], look: [4.0, 1.25, 0.65], fov: 36, shift: [0, 0] },
  },
  experience: {
    pose: 'desk',
    wide: { eye: [-2.1, 1.75, 2.9], look: [-3.75, 1.2, 0.95], fov: 36, shift: [-0.29, 0] },
    tall: { eye: [-2.0, 1.75, 3.1], look: [-4.05, 1.3, 0.95], fov: 50, shift: [0, 0], metres: 1.1 },
  },
  projects: {
    pose: 'counter',
    wide: { eye: [1.9, 2.0, 4.1], look: [4.3, 1.5, 0.5], fov: 44, shift: [0.27, 0] },
    tall: { eye: [1.5, 2.1, 4.6], look: [4.7, 1.75, 0.6], fov: 58, shift: [0, 0], metres: 2.4 },
  },
  skills: {
    pose: 'counter',
    wide: { eye: [-0.9, 1.35, -0.4], look: [-2.6, 1.1, -3.0], fov: 46, shift: [-0.27, 0] },
    tall: { eye: [-0.9, 1.35, -0.4], look: [-2.6, 1.3, -3.0], fov: 56, shift: [0, 0], metres: 1.5 },
  },
  agents: {
    pose: 'counter',
    wide: { eye: [1.2, 1.4, 6.6], look: [0.9, 0.9, 1.6], fov: 50, shift: [-0.28, 0] },
    tall: { eye: [1.2, 1.4, 6.6], look: [0.9, 0.9, 1.6], fov: 60, shift: [0, 0] },
  },
  contact: {
    pose: 'greet',
    wide: { eye: [2.3, 1.1, 5.9], look: [0.2, 1.05, 2.7], fov: 36, shift: [0.17, 0] },
    tall: {
      eye: [3.3, 1.3, 3.4],
      look: [0.2, 1.32, 2.7],
      fov: 44,
      shift: [0, 0],
      metres: 1.1,
      turn: 0.8,
    },
  },
} satisfies Record<string, Shot>

export type ShotName = keyof typeof SHOTS
