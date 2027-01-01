# Natthanan Thongchomphu, web CV

The one-page CV at <https://gurespex.github.io/>, drawn like a game for the first PlayStation.

![The first screen: the name on the left, a low polygon Natthanan in black sunglasses behind a review counter on the right](public/share.png)

Click the floor and a small machine picks up the job and carries it to the counter. It ships only after the figure behind the counter has read it.

## Run it

You need Node 24 or newer and pnpm.

```sh
pnpm install
pnpm exec playwright install chromium firefox webkit
pnpm dev
```

`pnpm dev` prints the address. The browser from the second command prints the PDF during a build and runs the browser tests.

| Command             | What it does                                                  |
| ------------------- | ------------------------------------------------------------- |
| `pnpm build`        | Builds the static site and the PDF into `dist/client`         |
| `pnpm preview`      | Serves that build at <http://localhost:4173>                  |
| `pnpm check`        | Format, lint and types                                        |
| `pnpm test`         | Rules of the floor, and a scan for private facts              |
| `pnpm test:browser` | The built site in a laptop and a phone size. Build first      |
| `pnpm verify`       | Visits every state of a small floor and checks what must hold |

## Change it

- **Words and facts:** `src/data/cv.ts`. The page, the PDF and the tests all read it.
- **Colors and type:** the top of `src/styles/site.css`.
- **Cameras:** `src/scene/shots.ts`, one fixed camera for each section.
- **The rules of the floor:** `src/world/jobs.ts`. Run `pnpm verify` after a change.
- **Models:** `art/models.py` builds them in Blender 5 and writes `public/world/models.glb`.
- **Textures:** `python art/textures.py <portrait.png>` paints the 256 by 256 pixel texture page. It needs Pillow. The portrait itself is not in this repository.
- **Still pictures:** after a change to the first screen, run `pnpm build && pnpm still`, then build again. Shared links, the 404 page and browsers without WebGL show them.

## Publish it

Open a pull request. The workflow in `.github/workflows/site.yml` checks, builds and tests it. A merge to `main` does the same and then puts the build on GitHub Pages.

## Limits

- The scene needs WebGL 2. Without it, or without JavaScript, the page shows a still picture and every word of the CV.
- With reduced motion turned on, the cameras jump without a transition and nothing walks.
- The phone number is left out on purpose, because public pages get scraped.

## Credits

Icons: [Pixelarticons](https://github.com/halfmage/pixelarticons), MIT. Type: [Departure Mono](https://departuremono.com) and [Archivo](https://github.com/Omnibus-Type/Archivo), both under the SIL Open Font License. The license texts are in `public/licenses` and go out with the site.
