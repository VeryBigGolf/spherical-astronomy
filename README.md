# Celestial sphere

Interactive 3D spherical astronomy for students. It starts with a few lines and adds one idea at a time. React, TypeScript, Three.js (React Three Fiber), Tailwind CSS, KaTeX.

    npm install
    npm run dev      # local server
    npm test         # maths, quiz and derivation tests
    npm run build    # type check, then one self-contained dist/index.html

`dist/index.html` works offline: open it in a browser.

## Where things are
- `src/astro/`: pure maths, no rendering. `sphere.ts` (transforms, triangle, rise and set, singular cases), `derive.ts` (worked KaTeX steps), `quiz.ts`, `format.ts`, `stars.ts`, `page.ts` (the paper projection and its inverse), `figures.ts` (textbook figures 9.8, 9.9, 9.11 and 10.4 as live geometry).
- `src/scene/`: the sphere. `Ink.tsx` is the line shader with the depth rules; `Labels.tsx` places labels without overlap; `labelText.ts` decides what they say; `Rig.tsx` is the camera and dragging; `fold.ts` runs the fold between sphere and paper; `save.ts` writes the SVG.
- `Earth.tsx` is the view from space; `Mount.tsx` is the tilted telescope.
- `src/ui/`, `src/store.ts`: start page (`Home.tsx`), topics (`Learn.tsx`), full controls, maths, quiz, state.
- `DESIGN.md`, `design/design.json`: design decisions and tokens.

## Places
The address says where you are, so a place can be linked: `#earth/5`, `#horizon/1`, `#turning/1`, `#sun/1`, `#triangle/4`, `#mount/4`, `#figures`, `#quiz`, `#all`.

- Topics (`src/topics.ts`): six short lessons. Each step names what is drawn, which sliders are shown and one or two sentences.
- `#all` has every line and control; `#figures` has the four textbook figures; `#quiz` asks questions.

## Sphere and paper
Press P, or use the slider at the top left, to fold the sphere flat from the direction you are looking. On paper: drag X to move it, drag anywhere else to look from another corner, "View" for fixed directions and ink, "Save SVG" for a file.

## A system of your own
`src/astro/mount.ts` describes a base that leans by any amount, to any side, with its dial turned by any angle. It converts readings both ways, and finds the posture from two stars.

File names must differ by more than upper and lower case: Windows and macOS treat `labels.ts` and `Labels.tsx` as clashing modules.

## Conventions
Basis: x East, y North, z Up (right-handed), used by the maths and the scene alike. Angles are in degrees. H is positive to the west. Azimuth is north-origin internally; the south-origin form is made only for display. The horizon is geometric: no refraction, no solar radius. Only figure 10.4 deals with refraction.

## Licences
Stars: Hipparcos data from d3-celestial, see `THIRD_PARTY.md`. National Park: SIL OFL 1.1. KaTeX, React, Three.js, React Three Fiber, zustand, Tailwind CSS: MIT.
