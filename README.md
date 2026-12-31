# gurespex.github.io

The portfolio of Natthanan Thongchomphu, full stack developer, working AI-native.

One capsule travels through a glass pneumatic tube as you scroll, from the first job to the inbox. On the way you can spin it, stamp the work of an AI agent, turn a table of projects, flick through a drawer of skills and pull the lever that sends it back up.

Live: https://gurespex.github.io/

## Run it

You need Node.js 24 or newer. Nothing has to be installed globally.

```sh
npm install
npm run dev        # http://localhost:5173, or the address it prints
```

| Command           | What it does                                                   |
| ----------------- | -------------------------------------------------------------- |
| `npm run dev`     | Development server                                             |
| `npm run build`   | Writes the static site to `dist/client`                        |
| `npm run preview` | Serves the build on port 4173, the way GitHub Pages serves it  |
| `npm run check`   | Format, lint and types                                         |
| `npm test`        | Unit tests                                                     |
| `npm run verify`  | Checks the rules of the approval desk in every reachable state |
| `npm run e2e`     | Browser tests against the build. Run `npm run build` first     |

The browser tests use the Chrome on your machine. There are no settings and no keys.

## Change it

- **Text, jobs, projects, skills, links:** `src/content.ts`. The page, the scene and the tests read it from there.
- **A new project** needs an object for the turntable in `src/scene/models.tsx`. TypeScript tells you when one is missing.
- **Colors and type:** `src/styles.css` for the page, `src/scene/materials.ts` for the scene.
- **The route of the tube and the camera:** `src/scene/track.ts` and `src/scene/Rig.tsx`.
- **The share picture:** `public/share.png`, 1200 by 630.

## How it is built

React 19, TanStack Start (prerendered to plain files), TypeScript, Vite+ and React Three Fiber. Everything in the scene is geometry made in code. There are no downloaded models or images.

The words are HTML and come first. The 3D code loads after them, and the page keeps working when the browser has no WebGL or no JavaScript. A computer without a graphics card gets the words alone. Add `?light` to the address to see the scene there anyway, without shadows and less sharp. The tests on GitHub use that. With reduced motion the camera jumps between the stops and nothing moves by itself.

## Release it

Work happens on a branch, with a pull request into `main` (GitHub Flow). The workflow in `.github/workflows/site.yml` checks, builds and tests every pull request. A merge into `main` runs the same steps and then deploys the files that were tested. GitHub Pages has to be set to **Source: GitHub Actions** in the repository settings.
