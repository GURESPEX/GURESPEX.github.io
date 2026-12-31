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

/** Points `view` at the section that has crossed the middle of the screen. */
export function readScroll() {
  const line = window.innerHeight * 0.55
  for (const section of document.querySelectorAll<HTMLElement>('[data-shot]')) {
    const box = section.getBoundingClientRect()
    if (box.top > line) break
    view.shot = section.dataset.shot as ShotName
    view.progress = Math.min(Math.max((line - box.top) / box.height, 0), 1)
  }
}
