# Design: Celestial sphere

Read this before changing a screen. Numbers live in `design/design.json`; `src/tokens.css` is generated from it.

## Subject
A 3D celestial sphere for olympiad astronomy students, beginners first. One job: tie every visible arc to the term it stands for in the spherical-triangle equations. Used at a desk, for long problem sessions, day and night; also on a phone.

## The subject's world
Glass photographic plates (silver-grey, stars printed black, notes in coloured ink), engraved setting circles, armillary spheres, textbook figures with P, Z and X. Kept: Z up, dashed lines for hidden arcs. Refused: navy with glow, starfield wallpaper, purple.

## Decisions
| Decision | Choice | Reason |
| --- | --- | --- |
| Ground | white by default; near-black with the switch | the owner asked for white: a plate on a light table, and paper |
| Amount | a topic opens with at most two sliders and adds one idea per step; everything at once is one link away | the full sphere scared new students |
| Colour key | horizontal = green, hour angle and δ = blue, α and LST = plum, ecliptic and a system of your own = ochre (never drawn together in a topic), X (path, triangle, q) = vermilion, ϕ and meridian = ink | one ink per coordinate frame, the same in arcs, labels, sliders and equations |
| δ | blue in both equatorial frames | it is one quantity shared by both |
| Buttons and chrome | ink only | a colour always names a frame |
| Typeface | National Park (OFL) | drawn from router-cut lettering, the same process that engraves instrument scales |
| Symbols | KaTeX | the symbol on the sphere is the symbol in the equation |
| Sliders | flat setting circles with ticks and an index needle; δ shades the circumpolar and never-rises limits, H shades the time above the horizon | the scale itself teaches the threshold |
| Depth | solid above the horizon, dashed below, dimmed behind; computed per fragment | it can never disagree with the geometry |
| Shape | 3px radius, hairlines, no shadows | an instrument panel |
| Paper | one white sheet, always square to the eye; black ink by default, frame colours on request; hidden half in faint dashes, left out in the textbook figures | the page a student draws on in an exam |
| Page projection | straight on from any direction; seen exactly from the side, where the horizon and equator would be lines, they bow into half ellipses that touch the rim | from the side it is the textbook drawing, and it has an exact inverse everywhere, so X can be dragged on the page |
| Letters on paper | P Z Q N S W in KaTeX italic, slender filled arrowheads, caption under the drawing | the conventions of the printed figures |
| Order | meanings, then triangles, then practice, then proofs; a formula always links to its proof | a student who knows the definition can rebuild the formula |
| Proof pages | text at the left, one drawing that follows the step being read, sliders and both sides in numbers below it | every line of a proof can be seen, and tried |
| Greek letters in text | the maths italic, through a font with a limited range | β in the text face looks like ß, and a letter should look the same everywhere |
| Motion | the fold takes 1.7 s: depth is pressed out while the eye turns square to the page; camera snaps 0.6 s; the pointed-at arc pulses; both still under reduced motion | motion explains, nothing decorates |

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
- 2026-12-28: Refraction in figure 10.4 is drawn with k = 3°, about 190 times too large, and the caption says so. The numbers use the real 58.2″.
- 2026-12-28: Within 18° of a pole the page leaves out the values of the angles at P and Z: there is no room to place them honestly. The strip still shows them.
- 2026-12-28: The page can be seen from any corner. The first version showed only the west or east half; the owner rightly objected that a new system can point anywhere.
- 2026-12-28: The product name was removed from the screen. The start page asks a question instead.
- 2026-12-28: Topics always count azimuth from the north and use the NCP. The other conventions stay in "Everything at once".
- 2026-12-29: The slider between sphere and paper was removed. It is one or the other; the fold only plays in between.
- 2026-12-29: The quiz states the form of the answer. Computed angles take 2 digits after the point and count as correct within 0.05°; sums along the meridian take whole degrees; times take hours and minutes or whole minutes.
- 2026-12-29: Side S₁S₂ of the twilight drawing is marked as a small circle, because the sine and cosine rules do not hold for it.
- 2026-12-28: The view from space draws the Earth at 0.56 of the sky's radius. It is not to scale: the sky is so far away that the direction to the pole is the same from everywhere on Earth, which step 4 says.
- 2026-12-29: Turning the axes is one drawing with changing names (`src/turn.ts`). The star opens at the same place in the general and in the ecliptic step, so that a student sees that only the names change.
