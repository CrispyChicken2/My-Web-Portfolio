# 0009 — The Room drops its walls

**Status:** accepted · 2026-12-30
**Amends:** [ADR 0008](./0008-the-site-opens-on-a-room.md), for what the Room contains

## Context

On a first visit, nothing cached, the Start card took 31–38 s to appear on an
Intel Iris Xe laptop (production build, Chrome on Windows). Integrated graphics
like that are what a recruiter's office laptop most likely has, and a recruiter
usually opens the site once.

Nearly all of that time was shaders being compiled. On Windows, Chrome
translates every shader for Direct3D, and the cost grows with the lights each
shader has to handle; the Room's rectangular area lights cost the most. Twenty
seconds of it were the same shaders compiled twice, which was a bug and was
fixed on its own, with nothing on screen changing (see `build()` in
`src/room/Experience.js`). After that fix the Start card took 11–15 s. The owner
set the target at 10 s, on that laptop, on a first visit.

Measured options, first visit, on top of the fix:

- remove the five area lights and let everything else stay: ~7 s, but the
  whole Room's light changes;
- remove the room around the desk: ~8–9 s, and the desk, its objects and how
  they are lit stay as they were;
- compile the shaders while the Room is still being built: unproven.

The owner chose the second: fewer things, not worse things.

## Decision

The Room is an island in the dark. What stays: the desk and everything on it,
the PC, the chair, the rug, the dog's corner, the laundry basket and the
slippers, on an oak floor that fades into the night at its edges so that no
edge shows. What goes: the back and left walls and their skirting, the window
and its night view, the floating shelf with its books and speaker, the framed
print, the right-hand wall with its books and football trophies, the painted
glow on the wall behind the monitor, and the two area lights that only lit
walls (the window's glow and the bias light behind the desk). The moon keeps
its place and its shadows.

The idle Viewpoint moves 1.3× further out, so the whole island is in view
when the opening move lands.

## Consequences

- **First visit: 6.5–8.7 s to the Start card** on the same laptop, from 31–38 s
  before the fix and 11–15 s after it alone. A later visit, with the shaders
  cached, takes ~5.5 s.
- **The Room is darker.** The ice-cyan glow on the wall behind the monitor was
  much of its mood, and it has nothing to land on now.
- **One area light is left**, the Screen's glow. Adding a rectangular area
  light back costs seconds on every first visit on Windows: measure a first
  visit, nothing cached, before and after.
- **ADR 0008's list of the setup no longer holds** for the right-hand wall of
  books and football trophies. The rest of ADR 0008 does.
- **Reversible.** The walls, the shelves and the print are in git history:
  `src/room/world/rightwall.js` and `src/room/world/room.js` before this change.
