import type { ShotName } from './shots'

// What the page is showing, for the render loop to read. Not React state:
// it changes on every scroll event and nothing outside the scene needs it.
export const view = {
  shot: 'hero' as ShotName,
  progress: 0,
  pointerX: 0,
  pointerY: 0,
  pointed: false,
  /** On tall screens, the band above the first words: its middle and height as shares of the screen. */
  band: { middle: 0.25, height: 0.37 },
  /** The open floor between the plates, in the same shares. It moves with the scroll. */
  floor: { middle: 0.4, height: 0.6 },
  /** The whole height of that open floor, which does not change with the scroll. */
  room: 0.6,
  /** The open gap above the plate of the current section, in the same shares. */
  gap: { middle: 0.4, height: 0.36 },
  /** How far down the current section starts, as a share of the screen: the plate above still covers that much. */
  cover: 0,
}

/** Measures the band the figure has to fit in, wherever the words end up. */
export function readLayout() {
  const text = document.querySelector<HTMLElement>('.hero-text')
  const bar = document.querySelector<HTMLElement>('.bar')
  if (!text || !bar) return
  const top = bar.offsetHeight
  const bottom = Math.max(text.getBoundingClientRect().top + window.scrollY, top + 80)
  view.band = {
    middle: (top + bottom) / 2 / window.innerHeight,
    height: (bottom - top) / window.innerHeight,
  }
}

function readFloor() {
  const open = document.querySelector('.window')
  const controls = document.querySelector('.floor')
  if (!open || !controls) return
  const bar = document.querySelector<HTMLElement>('.bar')?.offsetHeight ?? 0
  // On tall screens the heading is above his head, not beside it.
  const tall = window.innerWidth / window.innerHeight < 0.9
  const box = (tall ? open.querySelector('h2')! : open).getBoundingClientRect()
  const top = Math.max(tall ? box.bottom : box.top, bar)
  const end = controls.getBoundingClientRect().top
  const bottom = Math.min(end, window.innerHeight)
  view.room = Math.max(end - (tall ? box.bottom : box.top), 60) / window.innerHeight
  view.floor = {
    middle: (top + bottom) / 2 / window.innerHeight,
    height: Math.max((bottom - top) / window.innerHeight, 0.3),
  }
}

/** Points `view` at the section that has crossed the middle of the screen. */
export function readScroll() {
  readFloor()
  const tall = window.innerWidth / window.innerHeight < 0.9
  const bar = document.querySelector<HTMLElement>('.bar')?.offsetHeight ?? 0
  const floor = document.querySelector('.window')?.getBoundingClientRect().bottom ?? 0
  const floorGone = floor <= bar + window.innerHeight * 0.15
  for (const section of document.querySelectorAll<HTMLElement>('[data-shot]')) {
    const box = section.getBoundingClientRect()
    // On tall screens the plates cover the scene, so each gap has its own picture from the start.
    const gap = tall && section.matches('.side')
    // On wide ones the figure steps out for Contact, so it waits until the plate above has gone,
    // and Experience takes over as soon as the floor is nearly out of sight.
    const early = section.id === 'experience' ? Number(floorGone) : 0.55
    const line = window.innerHeight * (gap ? 1 : section.id === 'contact' ? 0.25 : early)
    if (box.top > line) break
    if (gap) {
      const plate = section.querySelector('.plate')!.getBoundingClientRect().top
      // The page ends at Contact, so there he keeps to what is open below the header.
      const top = section.id === 'contact' ? Math.max(box.top, bar) : box.top
      view.gap = {
        middle: (top + plate) / 2 / window.innerHeight,
        height: Math.max(plate - top, 60) / window.innerHeight,
      }
    }
    view.cover = Math.max(box.top, 0) / window.innerHeight
    view.shot = section.dataset.shot as ShotName
    view.progress = Math.min(Math.max((line - box.top) / box.height, 0), 1)
  }
}
