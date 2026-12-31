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
  const top = Math.max(open.getBoundingClientRect().top, bar)
  const bottom = Math.min(controls.getBoundingClientRect().top, window.innerHeight)
  view.floor = {
    middle: (top + bottom) / 2 / window.innerHeight,
    height: Math.max((bottom - top) / window.innerHeight, 0.3),
  }
}

/** Points `view` at the section that has crossed the middle of the screen. */
export function readScroll() {
  readFloor()
  for (const section of document.querySelectorAll<HTMLElement>('[data-shot]')) {
    const box = section.getBoundingClientRect()
    // The figure steps out for Contact, so it waits until the plate above has gone.
    const line = window.innerHeight * (section.id === 'contact' ? 0.25 : 0.55)
    if (box.top > line) break
    view.shot = section.dataset.shot as ShotName
    view.progress = Math.min(Math.max((line - box.top) / box.height, 0), 1)
  }
}
