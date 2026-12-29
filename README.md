# Celestial sphere

Interactive 3D spherical astronomy for students. It starts with what each line means, adds one idea at a time, folds any 3D view flat onto exam paper, and proves all 23 formulas step by step.

**[Open the live app](https://verybiggolf.github.io/spherical-astronomy/)** · [Highlights](#highlights) · [Topics](#12-guided-topics) · [Formulas](#23-formulas-with-live-proofs) · [Run locally](#run-locally) · [Architecture](#project-structure)

[![3D celestial sphere showing the PZX triangle for Arcturus](docs/screenshots/sphere.png)](https://verybiggolf.github.io/spherical-astronomy/#all)
*The full 3D sphere at [verybiggolf.github.io/spherical-astronomy/#all](https://verybiggolf.github.io/spherical-astronomy/#all) with Hipparcos stars, setting-circle sliders, and the PZX triangle for Arcturus.*

---

## Highlights

### Structured path from lines to triangles
The landing page at [verybiggolf.github.io/spherical-astronomy/](https://verybiggolf.github.io/spherical-astronomy/) starts with a simple question (*Know what each line means, and the formulas follow*) and lays out 12 illustrated topics, a practice quiz, four live textbook figures, and all 23 proofs in order. A light/dark switch toggles between a white photographic-plate look and a low-glare dark mode.

[![Landing page topic grid and formula index](docs/screenshots/home.png)](https://verybiggolf.github.io/spherical-astronomy/)

### Fold any 3D view flat onto paper
Press `P` or click **Paper** in the top-left bar to press the 3D sphere onto a flat white sheet from your exact viewing angle, using a single shared projection (`press()` in `src/astro/page.ts`). Hidden arcs turn faint and dashed, the PZX triangle shades cleanly in ink, and **Save SVG** exports the figure directly.

[![Flat Paper projection of the PZX triangle with Save SVG](docs/screenshots/paper.png)](https://verybiggolf.github.io/spherical-astronomy/#all)

### 23 worked proofs checked by numbers
Every formula page pairs step-by-step KaTeX derivations on the left with a rotatable diagram on the right. Drag the engraved setting-circle sliders below the drawing and compare the **Measured** geometry against the **By formula** calculation in real time.

[![Formula proof view for Equatorial to horizontal altitude](docs/screenshots/proof.png)](https://verybiggolf.github.io/spherical-astronomy/#formulas/altitude)

---

## Key Features

### 12 Guided Topics
Each topic opens with at most two sliders and introduces one line or angle per step, keeping the same ink color per coordinate frame across arcs, labels, sliders, and equations (horizontal in green, hour angle and declination in blue, right ascension and LST in plum, ecliptic in ochre, object X in vermilion).

| Part | # | Topic | Focus | Live Link |
| :--- | :-: | :--- | :--- | :--- |
| **Get to know the sphere** | 1 | **Circles on a ball** | Great vs. small circles, shortest paths, poles, spherical triangles | [`#circles/1`](https://verybiggolf.github.io/spherical-astronomy/#circles/1) |
| | 2 | **From space** | Why the celestial pole stands at altitude $\phi$ | [`#earth/1`](https://verybiggolf.github.io/spherical-astronomy/#earth/1) |
| | 3 | **Where you stand** | Altitude $h$ and azimuth $A$ in the horizontal system | [`#horizon/1`](https://verybiggolf.github.io/spherical-astronomy/#horizon/1) |
| | 4 | **The sky turns** | NCP, meridian, declination $\delta$, hour angle $H$, rising and setting | [`#turning/1`](https://verybiggolf.github.io/spherical-astronomy/#turning/1) |
| | 5 | **Star time** | Vernal equinox, right ascension $\alpha$, local sidereal time $\mathrm{LST}$ | [`#time/1`](https://verybiggolf.github.io/spherical-astronomy/#time/1) |
| | 6 | **The Sun's year** | Ecliptic obliquity ($\varepsilon = 23.4^\circ$), seasons, midnight Sun | [`#sun/1`](https://verybiggolf.github.io/spherical-astronomy/#sun/1) |
| | 7 | **All the systems** | Horizontal, equatorial, ecliptic, and galactic coordinates side by side | [`#systems/1`](https://verybiggolf.github.io/spherical-astronomy/#systems/1) |
| **Solve with a triangle** | 8 | **The triangle PZX** | Building and solving the fundamental astronomical triangle | [`#triangle/1`](https://verybiggolf.github.io/spherical-astronomy/#triangle/1) |
| | 9 | **Equator and ecliptic** | Converting $(\alpha, \delta)$ and $(\lambda, \beta)$ and the Sun's right triangle | [`#ecliptic/1`](https://verybiggolf.github.io/spherical-astronomy/#ecliptic/1) |
| | 10 | **Twilight** | Sunset to $6^\circ$, $12^\circ$, and $18^\circ$ depression below the horizon | [`#twilight/1`](https://verybiggolf.github.io/spherical-astronomy/#twilight/1) |
| | 11 | **Turning the axes** | One turn around a shared axis gives the formulas between any two systems, shown for equator and ecliptic and for horizon and equator | [`#axes/1`](https://verybiggolf.github.io/spherical-astronomy/#axes/1) |
| | 12 | **A tilted telescope** | Custom tilted frame and finding mount orientation from two stars | [`#mount/1`](https://verybiggolf.github.io/spherical-astronomy/#mount/1) |

### Practice, Figures & Sandbox
- **Quiz ([`#quiz`](https://verybiggolf.github.io/spherical-astronomy/#quiz))**: 9 problem types (`hourangle`, `sun`, `altitude`, `azimuth`, `upper`, `lower`, `setting`, `status`, `twilight`) with explicit answer formatting rules, starting hints, and full step-by-step solutions that pulse the answer arc on the sphere.
- **Textbook figures ([`#figures`](https://verybiggolf.github.io/spherical-astronomy/#figures))**: Live geometric reconstructions of Figures `9.8` (Sun overhead), `9.9` (Midnight Sun and polar night), `9.11` (Length of twilight), and `10.4` (Measuring refraction) with interactive $\phi$ and $\delta$ sliders.
- **Everything at once ([`#all`](https://verybiggolf.github.io/spherical-astronomy/#all))**: Full 3D sandbox with Hipparcos catalog stars, `Set H` vs. `Set α and LST` controls, shaded circumpolar and never-rises bands on the $\delta$ scale, `Focus on triangle PZX`, sidereal time playback (`15 min/s`, `1 h/s`, `3 h/s`), special cases, and a tilted telescope mount layer.
- **Meanings glossary ([`#meanings`](https://verybiggolf.github.io/spherical-astronomy/#meanings))**: Single-page reference explaining every point, circle, and angle used on the sphere.

### 23 Formulas with Live Proofs
Browse all proofs at [`#formulas`](https://verybiggolf.github.io/spherical-astronomy/#formulas), grouped into three sections:

| Section | Included Formulas |
| :--- | :--- |
| **From the meanings** | Altitude of the pole (`#formulas/pole`), Sidereal time / $H$ / $\alpha$ (`#formulas/lst`), Highest and lowest culmination (`#formulas/culmination`), Circumpolar and never-rises limits (`#formulas/limits`), Length along a small circle (`#formulas/small`) |
| **Any spherical triangle** | Cosine rule (`#formulas/cosine`), Sine rule (`#formulas/sine`), Four-part formula (`#formulas/four`), Turning the axes (`#formulas/axes`), Five-part rule (`#formulas/five`), Cosine rule for angles (`#formulas/angles`), Right-angled spherical triangle (`#formulas/right`), Angle sum and area (`#formulas/area`) |
| **On the sky** | Equatorial to horizontal altitude & azimuth, Parallactic angle $q$, Rising/setting & day length, Length of twilight, Equatorial to ecliptic, Sun on the ecliptic, Equatorial to galactic, Angle between two stars, Your own tilted system (`#formulas/other`) |

---

## Keyboard Shortcuts

Available in the 3D sphere and sandbox views:

| Key | Action |
| :-: | :--- |
| `P` | Fold the sphere flat onto paper (and back) |
| `Space` | Play or pause sidereal time |
| `R` | Reset camera orientation |
| `1` – `5` | Switch preset camera views |
| `M` | Open or close the maths drawer |
| `C` | Hide or show the left control panel |
| `T` | Toggle focus on triangle PZX |

---

## Run Locally

Built with React, TypeScript, Three.js (React Three Fiber), Tailwind CSS, Zustand, and KaTeX.

```bash
npm install
npm run dev      # local development server
npm test         # maths, quiz, and derivation tests (Vitest)
npm run build    # TypeScript check + single-file dist/index.html bundle
```

`dist/index.html` is self-contained and works offline when opened directly in a browser.

---

## Project Structure

- `src/astro/`: Pure maths with no rendering. `sphere.ts` (transforms, spherical triangle, rise/set, singular cases), `derive.ts` (worked KaTeX steps), `quiz.ts`, `format.ts`, `stars.ts`, `page.ts` (the paper projection and its inverse), `figures.ts` (textbook figures `9.8`, `9.9`, `9.11`, and `10.4` as live geometry), `mount.ts` and `mountMath.ts` (tilted base conversions and two-star alignment).
- `src/scene/`: 3D WebGL scene. `Ink.tsx` (depth-aware line shader), `Labels.tsx` and `labelText.ts` (overlap-free label placement), `Rig.tsx` (camera and dragging), `fold.ts` (1.7 s sphere-to-paper fold), `save.ts` (SVG export), `Earth.tsx` (view from space), `Mount.tsx` (tilted telescope).
- `src/words.ts`, `src/formulas.ts`, `src/lessons.ts`: Definitions, all 23 proofs with numerical checks, and lesson drawings built from `src/astro/drawing.ts`.
- `src/turn.ts`: The turned axes, one drawing for the lesson, the proof and both real pairs of systems.
- `src/topics.ts`: The 12 guided topics and `showOf()` visibility rules per step.
- `src/ui/`, `src/store.ts`: Start page (`Home.tsx`), topic walkthrough (`Learn.tsx`), meanings, formulas and proofs (`Figure.tsx`), controls (`Controls.tsx`), quiz (`Quiz.tsx`), and state.
- `DESIGN.md`, `design/design.json`: Design decisions, typography, and color tokens (`src/tokens.css`).

> **Note for contributors:** File names must differ by more than upper and lower case; Windows and macOS treat `labels.ts` and `Labels.tsx` as clashing modules.

## Conventions

- **Basis:** $x$ East, $y$ North, $z$ Up (right-handed), shared by both the maths and the 3D scene.
- **Angles:** Measured in degrees. Hour angle $H$ is positive to the west.
- **Azimuth:** North-origin internally; the south-origin form is produced only for display.
- **Horizon:** Geometric by default (no refraction, no solar radius); only Figure `10.4` models refraction.

---

## Licences

- Star catalog: Hipparcos data from `d3-celestial` (BSD-3-Clause; see [THIRD_PARTY.md](THIRD_PARTY.md)).
- Typeface: National Park (SIL OFL 1.1).
- Libraries: KaTeX, React, Three.js, React Three Fiber, Zustand, Tailwind CSS (MIT).
