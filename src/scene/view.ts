import type { ShotName } from './shots'

// What the page is showing, for the render loop to read. Not React state:
// it changes on every scroll event and nothing outside the scene needs it.
export const view = {
  shot: 'hero' as ShotName,
  progress: 0,
  pointerX: 0,
  pointerY: 0,
  pointed: false,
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
