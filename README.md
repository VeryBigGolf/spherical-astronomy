# PZX sphere

Interactive 3D spherical astronomy for IOAA students. React, TypeScript, Three.js (React Three Fiber), Tailwind CSS, KaTeX.

    npm install
    npm run dev      # local server
    npm test         # maths, quiz and derivation tests
    npm run build    # type check, then one self-contained dist/index.html

`dist/index.html` works offline: open it in a browser.

## Where things are
- `src/astro/`: pure maths, no rendering. `sphere.ts` (transforms, triangle, rise and set, singular cases), `derive.ts` (worked KaTeX steps), `quiz.ts`, `format.ts`, `stars.ts`, `page.ts` (the paper projection and its inverse), `figures.ts` (textbook figures 9.8, 9.9, 9.11 and 10.4 as live geometry).
- `src/scene/`: the sphere. `Ink.tsx` is the line shader with the depth rules; `Labels.tsx` places labels without overlap; `labelText.ts` decides what they say; `Rig.tsx` is the camera and dragging; `fold.ts` runs the fold between sphere and paper; `save.ts` writes the SVG.
- `src/ui/`, `src/store.ts`: controls, maths drawer, quiz, presets, state.
- `DESIGN.md`, `design/design.json`: design decisions and tokens.

## Sphere and paper
Press P, or use the slider at the top left, to fold the sphere into the flat drawing. On paper: drag X to move it, drag the sheet to tilt it, "Turn over" for the other half of the sky, "Save SVG" for a file. The Figures tab opens the four textbook figures.

File names must differ by more than upper and lower case: Windows and macOS treat `labels.ts` and `Labels.tsx` as clashing modules.

## Conventions
Basis: x East, y North, z Up (right-handed), used by the maths and the scene alike. Angles are in degrees. H is positive to the west. Azimuth is north-origin internally; the south-origin form is made only for display. The horizon is geometric: no refraction, no solar radius. Only figure 10.4 deals with refraction.

## Licences
Stars: Hipparcos data from d3-celestial, see `THIRD_PARTY.md`. National Park: SIL OFL 1.1. KaTeX, React, Three.js, React Three Fiber, zustand, Tailwind CSS: MIT.
