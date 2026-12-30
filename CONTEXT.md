# Portfolio

The personal site at **oscar-hunaut.dev** — a single-page, bilingual portfolio
for Oscar Hunaut, a Data & AI engineering student looking for a Data / ML
internship. There is one audience (a recruiter or engineer reading top to
bottom) and one goal (get them to the Contact section).

The site exists in two forms that carry the same content: the **Room** (a 3D
desk at `/`) and the **plain version** (the scrolling site). Most of the
Appearance terms below — Backdrop, Field, Deck, Rail, Figure — belong to the
plain version; the Room has its own section at the end.

This file is the shared vocabulary only. For how anything is built or
deployed, see [README.md](./README.md).

## Content

**Locale**:
One of the two languages the whole site exists in, `en` or `fr`. Every visible
string exists in both; a string that exists in only one is a bug.
_Avoid_: translation, language pack

**Dictionary**:
The complete set of strings for one Locale. The two Dictionaries always share
the same shape, so a component reads the active one without knowing which.
_Avoid_: locale file, strings, copy

**Section**:
One of the six vertical bands the page is made of: Hero, About, Skills,
Projects, Experience, Contact. Sections are ordered and numbered; that order is
the argument the site makes.
_Avoid_: page, block, panel (a Panel is a visual concept — see below)

**Label**:
The small monospace tag that opens a Section (`// 03 — SELECTED WORK`). It
carries the Section's number and name.
_Avoid_: eyebrow, kicker, tag (a Tag is something else — see below)

**Tag**:
A short credential chip in the About Section (`Ex-SPI International`), one icon
plus one line. Not a skill and not a link.
_Avoid_: badge, pill (a Pill is a visual concept — see below)

**Group**:
A named cluster of skills in the Skills Section (`Machine Learning & AI`), with
an icon, a Tone, and a flat list of items. Skills are never ranked or scored.
_Avoid_: category, skill set

**Project**:
One finished piece of work shown in the Projects Section. A Project always has
a category and a tech list; it may have a Highlight and a repository link. The
bar for inclusion is that it was actually finished.
_Avoid_: work item, portfolio piece

**Highlight**:
The one sentence of a Project pulled out for emphasis — what Oscar personally
owned, not what the team delivered.
_Avoid_: callout, quote

**Entry**:
One row of the Experience Section — an internship or a degree. Exactly one
Entry is marked active, meaning "most recent / current".
_Avoid_: job, item, position

**Visitor**:
Whoever is reading the site. Never authenticated, never known, and never able
to change anything they see — the site is read-only by design.
_Avoid_: user, client

## Appearance

**Token**:
A named colour or surface value that the whole theme is defined in terms of
(`--acc`, `--fg1`, `--nav-bg`). Retheming the site means changing Tokens, never
component styles.
_Avoid_: variable, theme value, palette entry

**Backdrop**:
The full-screen animated layer sitting behind every Section. It takes no
Visitor input at all: it animates on its own, and it carries no meaning — no
Visitor could read any state off it, and it never indicates which Section is
active. It is decorative, and the site must stay fully readable when it fails
to render or the Visitor prefers reduced motion.
_Avoid_: background (ambiguous with a Panel's own background), hero background

**Field**:
What the Backdrop depicts: a slowly moving, softly lit form whose colour
drifts across the whole viewport. The Field is where colour is allowed to be
lavish, which is what lets the content layer stay austere — the Figure is the
one other place — and it is the only place the retired accents may reappear,
because its colours are not Tokens. It runs at full strength and is never
dimmed to make the content readable; text that sits on it carries its own
halo instead. The Field comes from a third-party preset, so it is configured,
not written: its colours are props.
_Avoid_: particles, shader

**Panel**:
A content container within a Section. Each Panel picks one transparency
level — solid, glass, or subtle glass — and that choice belongs to the Section,
not to the component inside it.
_Avoid_: card, box, container

**Glass**:
The frame around a Panel — border and depth only. Glass never decides how
transparent a Panel is; the Panel does.
_Avoid_: blur, frost

**Pill**:
A button or nav item that imitates glass in flat CSS — blur, a border, a
sheen. The navigation bar is a Pill, and so is every button on the site.
Nothing on the site refracts: the Backdrop is a third-party surface that
cannot be sampled, so "make the nav refract what is behind it" is a proposal
to replace the Backdrop, not a styling change. See
[ADR 0003](./docs/adr/0003-shadergradient-backdrop.md).
_Avoid_: chip, glass button, liquid glass

**Image slot**:
A fixed-size picture frame that shows a shipped image, or a designed cover tile
when that image is absent. The fallback is a designed state, not an error
state.
_Avoid_: image placeholder, thumbnail

**Deck**:
How the Projects Section presents its Projects on a desktop: side by side on a
track that slides horizontally, one Project in view and its neighbours showing
at either edge, out of focus and fading away. A Project is the size the site
chose for it rather than a slice of the window, so the same Project is the same
object from one machine to the next; it gives up height only on a window too
short to show it together with the Section's heading and the Rail. The Deck is
desktop-only: a phone is given the plain stack instead, every Project present
at its own height and nothing moving.
The page moves vertically and the Deck horizontally, so the two never compete
for a gesture and the Deck is never somewhere a Visitor can be stuck. The Deck
always rests on a whole Project and never between two.
The Deck is not unavoidable: a Visitor who scrolls straight past sees the first
Project and the edge of the second. Nothing is hidden from them — a neighbour
is visibly there, and the Rail says how many Projects there are and reaches any
of them in one press — but the Deck does not promise that every Project is
reached by scrolling down. See
[ADR 0007](./docs/adr/0007-deck-slides-horizontally.md).
_Avoid_: carousel, slider, stack

**Rail**:
The row of controls under the Deck: one dot per Project, a step either side of
them, and the count. The dots read as position and not as progress — one dot
active and the others alike, saying "one before, one after" rather than how far
through a track the Visitor is — and every dot is also a control that brings
its Project into view. For a Visitor with a mouse and no trackpad the Rail is
the way along the Deck rather than a shortcut for it, so it is always visible.
_Avoid_: dots, ticks, indicator, scrollbar, pagination

**Figure**:
The character-art Pac-Man behind the Projects Section, chomping in place while
pellets travel into its mouth and three ghosts flee ahead of it. It stands
behind the Panel in view and shows over its top-right corner, so part of it is
covered on purpose. It is decoration and nothing else: it takes no Visitor
input, carries no string, and means nothing — no Visitor could read any state
off it. It is the one thing on the content layer allowed colours outside the
cold scale and the Signal, and those colours are its alone.
_Avoid_: mascot, sprite, animation, easter egg

**Signal**:
The one acid accent, reserved for the few things the site actually wants
pressed or read: the Hero calls to action (the Room's Start button is one),
the active nav item, and a Project's Highlight. One hue at one value, used both as text and as a filled
surface. Its scarcity is the whole point — a second Signal, or a decorative
use of the first, spends it. Focus rings, the selection colour and the
typewriter caret are states or decoration, so none of them is ever the Signal.
Neither is the Rail — not because it is decoration, since it is a control, but
because the Signal is scarce: the Rail sits under a Project's Highlight, and a
viewport holding two acid things holds no Signal at all. The Figure's yellow is
not the Signal either: it is a different hue, and it is never on anything a
Visitor can press or is meant to read.
_Avoid_: accent, highlight (a Highlight is something else — see above), CTA
colour

**Tone**:
The step on the cold scale assigned to a Group or an Image slot so related
things read as related. Tones differ by depth and intensity, never by hue, and
a Tone is never the Signal. A Tone is decorative grouping, never status or
severity.
_Avoid_: colour, variant, status

**Zoom moment**:
One of the small number of places where the site deliberately changes scale as
the Visitor scrolls. They are counted and chosen, not a rule applied to every
Section — so "zoom this in too" is a proposal to spend one, and should be
challenged.
_Avoid_: scale animation, parallax, transition

## The Room

**Room**:
The 3D evening desk the site opens on, alone in the dark: a standing desk, a
monitor, a keyboard, a mouse, a computer, a chair, the objects on the desk, a
rug, a laundry basket, and a sleeping dog in his bed. There are no walls
around it. It is modelled in code, and like the Backdrop it carries no
meaning — nothing in it is a control except the monitor. See
[ADR 0008](./docs/adr/0008-the-site-opens-on-a-room.md) and
[ADR 0009](./docs/adr/0009-the-room-drops-its-walls.md).
_Avoid_: scene, 3D background, world

**Loader**:
What the Visitor reads while the Room is being put together: firmware-style
lines, one per part of the Room as it is built. It is the only thing between
opening the site and the Room, and it always offers the Plain version to a
Visitor who would rather not wait. It ends in the Start card.
_Avoid_: charging, loading screen, splash, progress bar

**Start card**:
The card that takes the Loader's place once the Room is ready: who this is,
how to use the Room, a warning that it plays sound, and two presses — Start,
which unlocks sound and sends the camera in, and the Plain version. Start is
one of the places the Signal is spent.
_Avoid_: splash, intro, welcome screen

**Viewpoint**:
One of the five places the Room's camera can be: loading, idle, desk,
monitor, dog. A move between two always starts from where the camera is and
lands on where the destination is now. A sixth Viewpoint is a design
decision, not an implementation detail.
_Avoid_: keyframe, camera position, shot

**Screen**:
The desktop that runs on the Room's monitor: a real web page dressed as a
dark Windows 11 desktop, booted when the Visitor starts, with icons, windows,
a taskbar and a start menu. It is the only part of the Room a Visitor can use.
_Avoid_: OS, iframe, monitor (the monitor is the object; the Screen is what
it shows)

**Portfolio window**:
The Screen's main window, open from boot: the site itself in a browser window,
one Section per page, with a sidebar of Sections. Its active Section is a nav item, so it is
one of the places the Signal is spent.
_Avoid_: showcase, app, browser

**Plain version**:
The scrolling site, kept whole. Phones, browsers without WebGL and anyone who
asks for it get it instead of the Room.
_Avoid_: fallback, classic, mobile site
