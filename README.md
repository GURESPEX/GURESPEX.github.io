# Natthanan Thongchomphu, web CV

The web CV at <https://gurespex.github.io/>, told as a walk through a workshop that looks like a game for the first PlayStation.

![The first screen: the name on the left, and on the right a low polygon Natthanan in his workshop at dusk, with a small robot beside him](public/share.png)

Scroll, and he walks from his newest job to the door. Every line of the CV belongs to a thing in the hall: point at one and the other lights up. In "How I work" you can send a job to five robots and sign off what they bring back. The rail at the bottom shows where you are and takes you anywhere.

## Run it

You need Node 24 or newer and pnpm.

```sh
pnpm install
pnpm exec playwright install chromium firefox webkit
pnpm dev
```

`pnpm dev` prints the address. The browser from the second command prints the PDF during a build and runs the browser tests.

| Command             | What it does                                               |
| ------------------- | ---------------------------------------------------------- |
| `pnpm build`        | Builds the static site and the PDF into `dist/client`      |
| `pnpm preview`      | Serves that build at <http://localhost:4173>               |
| `pnpm check`        | Format, lint and types                                     |
| `pnpm test`         | The walk, the line of robots, and a scan for private facts |
| `pnpm test:browser` | The built site in a laptop and a phone size. Build first   |
| `pnpm verify`       | Visits every state of the line and checks what must hold   |

## Change it

- **Words and facts:** `src/data/cv.ts`. The page, the PDF and the tests all read it.
- **Colors and type:** the top of `src/styles/site.css`.
- **The way through the hall:** `src/world/hall.json` places the stops, `src/world/tour.ts` ties each line to a thing, and `src/scene/Stage.tsx` frames them.
- **The five robots:** `src/world/line.ts`. Run `pnpm verify` after a change.
- **Still pictures:** after a change to the first screen, run `pnpm build && pnpm still`, then build again. Shared links, the 404 page and browsers without WebGL show them.

### The art

Everything in `public/world` is made by scripts, which need Blender 5 and Python with Pillow. `<work>` is any empty folder outside the repository.

```sh
python art/textures.py <work> <jersey-25.ttf>
blender -b --factory-startup --python-exit-code 1 --python art/room.py -- <work>
blender -b --factory-startup --python-exit-code 1 --python art/robot.py -- <work>
blender -b --factory-startup --python-exit-code 1 --python art/person.py -- <makehuman> <portrait.png> <work>
python art/install.py <work>
```

`<makehuman>` holds the base mesh, targets, rig and weights from [MakeHuman](https://github.com/makehumancommunity/makehuman). The portrait is not in this repository, and only a few hundred texels of it reach the model.

## Publish it

Open a pull request. The workflow in `.github/workflows/site.yml` checks, builds and tests it. A merge to `main` does the same and then puts the build on GitHub Pages.

## Limits

- The scene needs WebGL 2. Without it, or without JavaScript, the page shows a still picture and every word of the CV.
- With reduced motion turned on, nothing glides and nobody walks: each stop is a still scene.
- The phone number is left out on purpose, because public pages get scraped.

## Credits

Icons: [Pixelarticons](https://github.com/halfmage/pixelarticons), MIT. Type: [Jersey 25](https://github.com/scfried/soft-type-jersey), [Departure Mono](https://departuremono.com) and [Archivo](https://github.com/Omnibus-Type/Archivo), all under the SIL Open Font License. Body: the [MakeHuman](https://github.com/makehumancommunity/makehuman) base mesh, CC0, dressed and repainted here. Smooth scrolling: [Lenis](https://github.com/darkroomengineering/lenis), MIT. The license texts are in `public/licenses` and go out with the site.
