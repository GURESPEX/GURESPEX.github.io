const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const STEP_MS = 26

/**
 * Keeps the last picture of the old camera on top of the new one and takes it
 * away in the sixteen steps of the dither pattern.
 */
export function createDissolve(source: HTMLCanvasElement) {
  const cover = document.createElement('canvas')
  cover.className = 'cover'
  cover.hidden = true
  source.parentElement!.append(cover)
  const context = cover.getContext('2d')!
  let timer = 0

  function clearStep(level: number) {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 4
    const dots = tile.getContext('2d')!
    const at = BAYER.indexOf(level)
    dots.fillRect(at % 4, Math.floor(at / 4), 1, 1)
    context.globalCompositeOperation = 'destination-out'
    context.fillStyle = context.createPattern(tile, 'repeat')!
    context.fillRect(0, 0, cover.width, cover.height)
  }

  return {
    start(picture: HTMLCanvasElement) {
      window.clearInterval(timer)
      cover.width = picture.width
      cover.height = picture.height
      // The scene is see-through where the fog is; the old picture must not be.
      context.fillStyle = getComputedStyle(document.body).backgroundColor
      context.fillRect(0, 0, cover.width, cover.height)
      context.drawImage(picture, 0, 0)
      cover.hidden = false
      let level = 0
      timer = window.setInterval(() => {
        clearStep(level)
        level += 1
        if (level === 16) {
          window.clearInterval(timer)
          cover.hidden = true
        }
      }, STEP_MS)
    },
    remove() {
      window.clearInterval(timer)
      cover.remove()
    },
  }
}
