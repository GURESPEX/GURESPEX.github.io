import arrowDown from 'pixelarticons/svg/arrow-down.svg?raw'
import book from 'pixelarticons/svg/book-open.svg?raw'
import box from 'pixelarticons/svg/box.svg?raw'
import briefcase from 'pixelarticons/svg/briefcase.svg?raw'
import check from 'pixelarticons/svg/check.svg?raw'
import clipboardNote from 'pixelarticons/svg/clipboard-note.svg?raw'
import code from 'pixelarticons/svg/code.svg?raw'
import copy from 'pixelarticons/svg/copy.svg?raw'
import cpu from 'pixelarticons/svg/cpu.svg?raw'
import download from 'pixelarticons/svg/download.svg?raw'
import eye from 'pixelarticons/svg/eye.svg?raw'
import gitMerge from 'pixelarticons/svg/git-merge.svg?raw'
import github from 'pixelarticons/svg/github.svg?raw'
import layout from 'pixelarticons/svg/layout.svg?raw'
import lightbulb from 'pixelarticons/svg/lightbulb.svg?raw'
import linkedin from 'pixelarticons/svg/linkedin.svg?raw'
import mail from 'pixelarticons/svg/mail.svg?raw'
import mapPin from 'pixelarticons/svg/map-pin.svg?raw'
import map from 'pixelarticons/svg/map.svg?raw'
import monitor from 'pixelarticons/svg/monitor.svg?raw'
import pause from 'pixelarticons/svg/pause.svg?raw'
import play from 'pixelarticons/svg/play.svg?raw'
import receipt from 'pixelarticons/svg/receipt.svg?raw'
import robot from 'pixelarticons/svg/robot.svg?raw'
import search from 'pixelarticons/svg/search.svg?raw'
import server from 'pixelarticons/svg/server.svg?raw'
import settingsCog from 'pixelarticons/svg/settings-cog.svg?raw'
import shoppingCart from 'pixelarticons/svg/shopping-cart.svg?raw'
import target from 'pixelarticons/svg/target.svg?raw'
import testTube from 'pixelarticons/svg/test-tube.svg?raw'
import truck from 'pixelarticons/svg/truck.svg?raw'
import user from 'pixelarticons/svg/user.svg?raw'

const files = {
  'arrow-down': arrowDown,
  book,
  box,
  briefcase,
  check,
  'clipboard-note': clipboardNote,
  code,
  copy,
  cpu,
  download,
  eye,
  'git-merge': gitMerge,
  github,
  layout,
  lightbulb,
  linkedin,
  mail,
  'map-pin': mapPin,
  map,
  monitor,
  pause,
  play,
  receipt,
  robot,
  search,
  server,
  'settings-cog': settingsCog,
  'shopping-cart': shoppingCart,
  target,
  'test-tube': testTube,
  truck,
  user,
}

export type IconName = keyof typeof files

const shapes = Object.fromEntries(
  Object.entries(files).map(([name, svg]) => [
    name,
    [...svg.matchAll(/ d="([^"]+)"/g)].map((match) => match[1]).join(''),
  ]),
) as Record<IconName, string>

/** Drawn on a 24 px grid, so sizes stay multiples of 24. Give a label only when no words stand beside it. */
export function Icon({
  name,
  size = 24,
  label,
}: {
  name: IconName
  size?: number
  label?: string
}) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      shapeRendering="crispEdges"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={shapes[name]} />
    </svg>
  )
}
