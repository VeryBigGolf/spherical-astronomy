# Design: PZX sphere

Read this before changing a screen. Numbers live in `design/design.json`; `src/tokens.css` is generated from it.

## Subject
A 3D celestial sphere for olympiad astronomy students. One job: tie every visible arc to the term it stands for in the spherical-triangle equations. Used at a desk, for long problem sessions, day and night; also on a phone.

## The subject's world
Glass photographic plates (silver-grey, stars printed black, notes in coloured ink), engraved setting circles, armillary spheres, textbook figures with P, Z and X. Kept: Z up, dashed lines for hidden arcs. Refused: navy with glow, starfield wallpaper, purple.

## Decisions
| Decision | Choice | Reason |
| --- | --- | --- |
| Ground | silver-grey, low chroma; near-black in dark mode | a photographic plate and its positive print |
| Colour key | horizontal = green, hour angle and δ = blue, α and LST = plum, ecliptic = ochre, X (path, triangle, q) = vermilion, φ and meridian = ink | one ink per coordinate frame, the same in arcs, labels, sliders and equations |
| δ | blue in both equatorial frames | it is one quantity shared by both |
| Buttons and chrome | ink only | a colour always names a frame |
| Typeface | National Park (OFL) | drawn from router-cut lettering, the same process that engraves instrument scales |
| Symbols | KaTeX | the symbol on the sphere is the symbol in the equation |
| Sliders | flat setting circles with ticks and an index needle; δ shades the circumpolar and never-rises limits, H shades the time above the horizon | the scale itself teaches the threshold |
| Depth | solid above the horizon, dashed below, dimmed behind; computed per fragment | it can never disagree with the geometry |
| Shape | 3px radius, hairlines, no shadows | an instrument panel |
| Paper | one near-white sheet in the meridian plane; black ink by default, frame colours on request; hidden half in faint dashes, left out in the textbook figures | the page a student draws on in an exam |
| Page projection | the rim is the meridian, true to scale; the horizon and the equator bow into half ellipses that touch the rim | it is how the textbook draws it, and it has an exact inverse, so X can be dragged on the page |
| Letters on paper | P Z Q N S W in KaTeX italic, slender filled arrowheads, caption under the drawing | the conventions of the printed figures |
| Motion | the fold takes 1.7 s and can be scrubbed: depth is pressed out while the eye turns square to the page; camera snaps 0.6 s; the pointed-at arc pulses; both still under reduced motion | motion explains, nothing decorates |

## Signature
Light mode is a plate negative: real Hipparcos stars in black, with the coordinate frames inked over them. The plate folds: the same arcs are pressed into the textbook drawing and back, without a cut.

## Refusals
1. No glow or lighting on the sphere: it would hide whether an arc is above or below the horizon.
2. No arc or plane without a symbol in the equations.
3. No frame colour on buttons.

## Directions considered
Weighed on paper, not drawn, because the brief fixed the tone: a brass armillary sphere (heavy, hides the far side) and a dark planetarium (expected, and poor for reading equations). Dark mode keeps the useful part of the second.

## Decision log
- 2026-12-28: P is always a named pole. The formulas hold for the NCP at every latitude, so it is the default; a switch gives the SCP triangle and rewrites the sides, angles and azimuth rule.
- 2026-12-28: Reveal in the quiz pulses the answer's arc and unhides every number at once.
- 2026-12-28: The page is a projection, not a second drawing. Lines, labels, dragging and the SVG all use `press()` in `src/astro/page.ts`, so the two views cannot disagree.
- 2026-12-28: The page shows the west half, like the book. If X is in the east when the fold starts, the east half is used, and "Turn over" changes sides.
- 2026-12-28: Refraction in figure 10.4 is drawn with k = 3°, about 190 times too large, and the caption says so. The numbers use the real 58.2″.
- 2026-12-28: Within 18° of a pole the page leaves out the values of the angles at P and Z: there is no room to place them honestly. The strip still shows them.
