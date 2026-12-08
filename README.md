# Interactive Christmas Tree

A 3D interactive Christmas tree built with React, React Three Fiber and Three.js. It includes a GPU particle intro, glowing foliage, twinkling lights, falling snow, instant-photo frames, a star topper, a click-triggered heart burst and optional camera hand-gesture control.

Inspired by [moleculemmeng020425/christmas-tree](https://github.com/moleculemmeng020425/christmas-tree), which is distributed under the MIT License. This repository is an independent implementation with a different structure and configurable parameters.

## Privacy and demo assets

This public repository contains no personal photos, no personal names, no local machine paths, no workspace memory and no generated media. UI text and recipient fields are neutral placeholders. Every image in `public/photos/` is the same neutral placeholder. Replace those files with your own images when customizing the tree.

The MediaPipe WASM runtime and hand-landmarker model under `public/mediapipe/` are included so the gesture demo works without a runtime CDN. See `THIRD_PARTY_NOTICES.md` and `public/mediapipe/LICENSE-APACHE-2.0.txt` for third-party licensing.

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the URL printed by Vite, normally `http://127.0.0.1:5173/`.

On Windows, `start.bat` starts the dev server and opens the browser. Do not open `index.html` directly with `file://`; ES modules and WASM require a local server.

Build and preview:

```bash
npm run build
npm run preview
```

The production build uses relative asset paths, so `dist/` can be served from a subdirectory.

## Customize

Edit `src/config.ts`:

- `text`: heading, subtitle and letter popup
- `photos.count`: number of numbered instant photos
- `counts.foliage`, `counts.lights`, `counts.snow`: particle density
- `tree.height`, `tree.radius`: tree dimensions
- `colors`: foliage, star, gold and background colors
- `intro`: screen-outside particle entrance, orbit timing and photo fade-in
- `scatter`: the independent star-dust shape used by the open-hand gesture

Replace `public/photos/top.jpg` for the round topper image and `public/photos/1.jpg` through `12.jpg` for the tree photos. If you add more photos, increase `photos.count` and extend `PHOTO_CAPTIONS`.

## Interaction

| Action | Result |
| --- | --- |
| Drag / scroll | Orbit and zoom the camera |
| Click an instant photo or topper image | Open the photo viewer; use arrows, thumbnails or Left/Right keys |
| Click the tree body | Heart burst followed by a note |
| Enable gesture control | Left hand controls tree spread and rotation; right-hand pinch grabs and releases a random photo |

Pinch-drawn photos are picked from a shuffle bag: each round shows all photos exactly once before any of them can appear again, and the first photo of a new round never repeats the last one shown.

Camera access starts only after an explicit button click and requires browser permission. For a non-local deployment, HTTPS is required. The small camera panel includes a mirror toggle because camera drivers may report mirrored frames differently.

## Intro animation

Particles start outside the camera viewport, enter from the screen edges and corners, orbit 2 or 4 times with alternating directions, then converge into the tree. During the intro, position, orbit, drift and appearance are calculated in a GPU vertex shader; the CPU only updates uniforms. After the intro, hand-gesture spread uses the existing CPU interpolation. Photos and the star fade in near the end of the animation.

Set `intro.enabled` to `false` to show the finished tree immediately.

## Project structure

```text
src/
├── config.ts              # all editable parameters
├── App.tsx                # page UI, photo viewer and letter popup
├── styles.css             # styles
├── types.ts               # gesture state types
├── hooks/
│   └── useHandGesture.ts  # camera and MediaPipe hand tracking
└── scene/
    ├── Scene.tsx          # Canvas, camera, lights, stars, Bloom
    ├── intro.ts           # intro progress and easing
    ├── Tree.tsx           # assembles the tree and gesture transitions
    ├── treeData.ts        # generates tree and star-dust coordinates
    ├── GlowPoints.tsx     # custom shader glow points and GPU intro
    ├── Photos.tsx         # instant-photo textures and layout
    ├── Star.tsx           # star topper, glow and round image
    ├── Snow.tsx           # falling snow
    └── HeartBurst.tsx     # click-triggered heart particles
```

## License

MIT. See `LICENSE`.

The original inspiration project is credited above. Third-party package licenses apply to their respective packages. See `THIRD_PARTY_NOTICES.md` for the bundled MediaPipe assets and their Apache-2.0 license.
