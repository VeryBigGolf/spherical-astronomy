# Celestial sphere

Interactive 3D spherical astronomy for students. It starts with what each line means, adds one idea at a time, and proves every formula it uses. React, TypeScript, Three.js (React Three Fiber), Tailwind CSS, KaTeX.

    npm install
    npm run dev      # local server
    npm test         # maths, quiz and derivation tests
    npm run build    # type check, then one self-contained dist/index.html

`dist/index.html` works offline: open it in a browser.

## Where things are
- `src/astro/`: pure maths, no rendering. `sphere.ts` (transforms, triangle, rise and set, singular cases), `derive.ts` (worked KaTeX steps), `quiz.ts`, `format.ts`, `stars.ts`, `page.ts` (the paper projection and its inverse), `figures.ts` (textbook figures 9.8, 9.9, 9.11 and 10.4 as live geometry).
- `src/scene/`: the sphere. `Ink.tsx` is the line shader with the depth rules; `Labels.tsx` places labels without overlap; `labelText.ts` decides what they say; `Rig.tsx` is the camera and dragging; `fold.ts` runs the fold between sphere and paper; `save.ts` writes the SVG.
- `Earth.tsx` is the view from space; `Mount.tsx` is the tilted telescope.
- `src/words.ts`: the meaning of every line, point and angle. `src/formulas.ts`: all formulas, each with its drawing, its proof in steps, and a check of both sides by numbers. `src/lessons.ts`: drawings of the lessons that are not simply the sky over you. All three use the drawing type in `src/astro/drawing.ts`.
- `src/ui/`, `src/store.ts`: start page (`Home.tsx`), topics (`Learn.tsx`), meanings, formulas and proofs (`Figure.tsx` draws them in SVG), full controls, maths, quiz, state.
- `DESIGN.md`, `design/design.json`: design decisions and tokens.

## Places
The address says where you are, so a place can be linked: `#circles/1`, `#earth/5`, `#time/4`, `#systems/7`, `#triangle/4`, `#twilight/2`, `#meanings`, `#formulas`, `#formulas/cosine`, `#figures`, `#quiz`, `#all`.

- Topics (`src/topics.ts`): eleven short lessons: seven about meanings, then four that solve triangles. Each step names what is drawn, which sliders are shown and one or two sentences.
- `#all` has every line and control; `#figures` has the four textbook figures; `#quiz` asks questions. Each kind of question says what form the answer must have (`FORM` in `quiz.ts`) and how to begin (`START`).
- To add a formula, add it to `FORMULAS` after everything its proof needs. The tests then compare both sides over the whole range of its sliders, compile its maths and check its links.

## Sphere and paper
Press P, or use the two buttons at the top left, to fold the sphere flat from the direction you are looking. On paper: drag X to move it, drag anywhere else to look from another corner, "View" for fixed directions and ink, "Save SVG" for a file.

## A system of your own
`src/astro/mount.ts` describes a base that leans by any amount, to any side, with its dial turned by any angle. It converts readings both ways, and finds the posture from two stars.

File names must differ by more than upper and lower case: Windows and macOS treat `labels.ts` and `Labels.tsx` as clashing modules.

## Conventions
Basis: x East, y North, z Up (right-handed), used by the maths and the scene alike. Angles are in degrees. H is positive to the west. Azimuth is north-origin internally; the south-origin form is made only for display. The horizon is geometric: no refraction, no solar radius. Only figure 10.4 deals with refraction.

## Licences
Stars: Hipparcos data from d3-celestial, see `THIRD_PARTY.md`. National Park: SIL OFL 1.1. KaTeX, React, Three.js, React Three Fiber, zustand, Tailwind CSS: MIT.
