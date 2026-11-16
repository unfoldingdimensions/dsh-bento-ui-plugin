# Icon philosophy for bento UI

Written for `dsh-bento-theme`, but the reasoning is general: what icons do in a bento
composition, and what this theme may and may not do about them.

Every number below was measured in the running app or the reference corpus on
2026-11-03. Nothing here is asserted from taste.

---

## 1. The single sentence

**Icons in a bento composition are punctuation, not content.**

A bento cell is a unit of meaning built from a heading, a body and a surface. The icon
does not add a fourth idea — it marks *which* idea this cell holds, so the eye can locate
a cell before reading it. That is why the reference corpus is overwhelmingly
text-and-data, and why icon-heavy bento grids (the "icon soup" pattern) read as
placeholder content: when every cell leads with a glyph, the glyphs stop distinguishing
anything and become texture.

The corollary is a budget: **if two cells would carry the same glyph, neither icon is
doing work.** That is not a style rule; it is the definition of a discriminator.

---

## 2. What the reference corpus actually does

The extracted bento pages were counted for `<svg>` elements (14 files, which is what the
corpus actually contains — earlier notes said 12):

| Pages | SVGs | Note |
|---|---|---|
| 7 of 14 | **0** | no icons at all |
| 6 of 14 | 1–2 | a logo, a chevron, one mark |
| 1 of 14 | 13 | a different product embedded, 18px / 24-viewBox / 2px |
| **Total** | **21** | ≈1.5 per page across 470 KB pages |

The pages carrying real bento cards — KPI tiles, charts, stat cells, tables — are the
ones with **zero** icons. The one page with a full icon set is not a bento page; it is a
different surface with a different system (18px box, 24px viewBox, 2px stroke).

**So: the bento look is largely an icon-free look.** Density, weight and alignment carry
it. This is the most useful finding here because it inverts the assumption behind most
"bento icon" requests: people picture a grid of glyph tiles, and the reference picture is
a grid of numbers.

---

## 3. What the host's icon system is

The theme inherits every icon it does not draw, so the host system is the floor. Measured
across 49 icons (home screen plus Settings open), both themes:

| Property | Value | Consistency |
|---|---|---|
| **size** | 16×16 dominant (24), 14×14 next (14), 15 / 18 / 12 rare | 2 main sizes |
| **viewBox** | `0 0 16 16` for all but two | one grid |
| **stroke** | **1px** dominant, **1.3px** second — two weights | **two weights** |
| **linecap** | `butt` (48), `round` (2) | one, near-universal |
| **linejoin** | `miter` (46), `round` (3) | one, near-universal |
| **colour** | `currentColor` | **65 of 65** |
| **style** | outline, with 1–3 filled accents per glyph | outline-first |

Two things to note, because both are easy to get wrong from memory:

**It is not the Material model.** The dominant public guidance is a 24px grid with a 2px
stroke ([design-system skill](https://github.com/jpoindexter/design-and-ai-skills/blob/main/design-system-skills/iconography-and-imagery/SKILL.md),
[Adobe](https://adobe.design/ideas/how-to-design-effective-icons-part-2)). This host runs a
**16px grid at 1px** — half the stroke at two-thirds the box. Adopting 24/2 here would
make every new icon 2× too heavy next to its neighbours.

**The two stroke weights split by region, not randomly:**

| Region | 1px | 1.3px | icons |
|---|---|---|---|
| sidebar | 11 | 2 | 16 |
| centre | 8 | 1 | 12 |
| Settings dialog | 8 | **9** | 17 |
| elsewhere | 3 | 0 | 4 |

The Settings dialog is the one place 1.3px is common (9 of its 17 icons against 1 in
the centre column). **Why** is not measured — a shorter viewing distance inside a modal is
the plausible reason, but it is an inference, not a finding. What *is* measured is the
split, so the rule it supports is narrow and safe: 1px is the default, and 1.3px is
permitted only inside the Settings dialog. Both screens together: 30 icons at 1px, 12 at
1.3px.

---

## 4. The rules this implies for a theme plugin

### 4.1 Draw as few icons as possible

The reference is icon-sparse and the host already draws every chrome icon. A theme's icon
budget is therefore **near zero**: a theme is a surface treatment, and a surface
treatment that adds glyphs is adding content it does not own.

The only icons a theme legitimately owns are ones that identify *the theme itself*.

### 4.2 Never restyle a host icon

Icons are `currentColor` throughout, which means they already follow text colour, which
means they already follow the theme's surfaces. Restyling them would mean overriding
`color` on host glyphs — the same class of mistake as restyling host typography (D35).
The theme's job is to give icons the right *background*, not the right *ink*.

### 4.3 When you must draw one, match the measured system

Not the published one. Concretely, for this host:

```
viewBox     0 0 16 16          (not 24)
render      16 px              (14 acceptable in dense rows)
stroke      1 px               (1.3 inside the Settings dialog only)
caps/joins  round / round      (see §8.6 - the earlier butt/miter reading was wrong)
colour      currentColor       (never a literal — gate 15)
style       outline            filled only as an accent inside the outline
size        ~1.0–1.15× adjacent text size (measured median 1.14, drift 0px)
```

That last line is the alignment rule and it is measured, not guessed: across 20
icon/text pairs the icon width ran **0.92× to 1.31× the adjacent font size, median
1.14×**, with a median vertical offset of **0** px. So an icon sits at roughly `1.1em`
and is centred on the text box, not the cap height.

One honest caveat: the *maximum* vertical offset in that sample was **53px**, which is
not a misalignment — it is the pairing heuristic latching onto a text node in a different
row (a label above a control whose icon sits below it). The median of 0 over 20 pairs is
the usable number; the maximum is the heuristic failing, and is recorded here rather than
quietly dropped.

### 4.4 One glyph per idea, and the "budget" test

Before adding an icon, answer: *what other icon in this interface could this be confused
with?* If the answer is "anything", the icon is decoration. If the answer is "nothing",
it is a discriminator and it earns its place.

The reference's own contrast is instructive: its best cells have no icon and its worst
have one that repeats.

---

## 5. What this theme currently does, and why it fails

Three measurements, three problems.

### 5.1 The product icon did not match the system — FIXED

`icon.svg` **was** `0 0 32 32`, solid, four shapes at three opacities, filled with the
literal `#4C7DF0`. It is now a **36×36 package icon** in the host's own gradient.

The comparison that matters is not the in-UI glyph grid (16px / 1px) but the **package
slot**, which is a different artefact: every package icon on the Plugins page is
`width=36 height=36 viewBox="0 0 36 36" fill="none"`, glyph ~19×18 inside ~8.5px padding,
drawn in a cyan→blue gradient. Measured across the live set:

| Property | theme's icon (before) | package slot convention |
|---|---|---|
| box | `0 0 32 32` | `0 0 36 36` |
| style | solid, 4 shapes, 3 opacities | single-weight outline, 1–2 shapes |
| paint | flat `#4C7DF0` | linear gradient `#54ECE7 → #658EFF` |
| semantics | `role="img"` + English label | `role="presentation"`, wrapped `aria-hidden` |

The chosen mark is a rounded tray divided into one large compartment and two stacked
cells, in the set's own gradient. It was picked against three alternatives rendered
beside the live host icons: four equal cells read as *generic grid*, three columns read
as *columns*, and a card-with-inset read as *card*. Only the tray says "bento".

**Why a fixed gradient in a theme that bans literal colour.** Gate 15 forbids literal
colour in `src/*.js` because UI chrome must follow the registered theme. A package icon
is **artwork**, and the host's own package icons were measured across both themes: their
gradients are **identical in light and dark** (verified — same stop colours, same
gradient ids). Matching that is correct, and the gate already scopes to `src/`, so no
exemption was needed.

**Why it is decorative.** The host wraps every package icon in `<span aria-hidden="true">`;
the row title carries the name. So the mark is `role="presentation"` with
`aria-hidden="true"` and `focusable="false"`. An earlier draft had `role="img"` and an
English `aria-label`, which claimed standalone semantics the icon never has — and could
not be localised in a static file.

**The remaining rule.** A package icon and an in-UI glyph are still different artefacts.
If this theme ever draws inside the chrome, that is a separate 16×16 outline asset; the
package mark must not be pressed into that role.

### 5.2 The Settings tab shows a gear, shared with two other tabs

Measured on the six Settings tabs: **4 distinct glyphs for 6 tabs**, with
`General + Bento layout + Remote Access` drawing the **identical** gear. Confirmed by
byte-identical path data and by pixel crops at 4×.

This is the host's fallback: the nav glyph comes from a hard-coded map keyed by section
id, and an id the map does not know gets the gear. It is host behaviour and the theme
cannot currently override it.

**But it is still the theme's problem to state.** The tab that exists to configure this
theme is visually indistinguishable from the tab that configures everything else, which
is the exact failure mode §4.4 forbids. Recorded as a known limitation (D49). If the host
ever exposes a glyph hook, this is where an in-UI 16×16 outline mark would go.

### 5.3 The nav rows are icon-led, correctly

Every sidebar row — nav destinations, sessions, workspaces — leads with a host glyph at
16px, `currentColor`, 1px. This is the one place the interface *is* icon-led, and it is
right: those glyphs are genuine discriminators (a plug for plugins, a folder for a
workspace, a session mark for a session). The theme adds no icons there and must not.

---

## 6. The rules as a checklist

Before adding an icon to this theme:

1. **Does the host already draw it?** If yes, do not draw a second one. (Always yes for
   chrome.)
2. **Is it a discriminator or decoration?** If another icon in the interface could be
   confused with it, it is decoration.
3. **Is it a package icon or a UI icon?** They are different artefacts. Never reuse.
4. **Does it match 16×16 / 1px / butt / miter / outline / `currentColor`?** Not 24/2,
   not filled, not a literal colour.
5. **Is it ~1.1× the adjacent text size and vertically centred on the text box?**
6. **Does its contrast clear 3:1 on every surface it can land on, in both themes?** If it
   is `currentColor` this is automatic, which is the argument for `currentColor`.
7. **Would removing it lose information?** If not, remove it.

---

## 7. What to change, ranked

**DONE — the package icon was rebuilt.** `icon.svg` is now a 36×36 outline tray in the
host''s own gradient, matching the package slot''s measured convention (D49). It was the
one UI artefact this theme owns.

**OPEN — the Settings tab glyph is still the shared gear.** Not fixable in CSS
(host-owned map), so the remaining fix is a host feature request. It is the only
*visible* icon problem in the theme.

**P2 — the reference is icon-sparse; keep it that way.** No feature should gain icons.
If a future surface needs one, §6 is the gate.

**No action - the host's icons.** Already correct: `currentColor`, one grid, one dominant
stroke, round caps and joins. The theme inherits a better system than it could draw, and
the right move is to stay out of its way. The 2026-11-17 census (§8) confirms the system
and adds one rule the earlier pass missed: the two weights are a *hierarchy*, so they must
not be flattened.

---

## 8. The census, 2026-11-17

§3 measured the system from a screen. This section counts it from the DOM, because the
question "should we draw custom icons?" turns on how many glyphs the shell actually
reaches - and that number was never measured.

**Method.** A throwaway profile copied from the shipped `web` template
(`--from-default-profile`), DSH 0.2.2-rc.3, headless Chrome 157 over CDP at 1600x1000,
stock bundle with **no theme loaded** - verified first that the theme references no
`data-icon` attribute and no `svg` selector at all (0 matches in `src/*.js`), so the
counts do not depend on it. Nine surfaces: Home (new session), Plugins, Automation tasks,
the five Settings tabs, and one session detail page. "Mounted" below means a `[data-icon]`
node in the document, including the ones laid out at 0x0 inside collapsed containers.

**The sprite is one indirection, not 200 nodes.** 204 `<symbol>` elements equal 102 icon
names x 2 weights, held in a single `<svg>` appended directly to `<body>` - outside the
app root. Each use is `<svg data-icon="dsw-icon-<name>-<weight>" width=16 height=16
aria-hidden="true"><use href="#..."/></svg>`, and every symbol carries
`viewBox="0 0 16 16" fill="none" stroke-linecap="round" stroke-linejoin="round"`. The
weight is a stroke-width on the symbol: **1** for `-regular`, **1.3** for `-medium`
(100 and 100; the two filled marks carry neither).

| Surface | Mounted | Distinct | 1px | 1.3px |
|---|---|---|---|---|
| Home (new session) | 56 | 20 | 53 | 3 |
| Plugins | 52 | 21 | 50 | 2 |
| Automation tasks | 50 | 18 | 48 | 2 |
| Settings - Account | 64 | 24 | 55 | 9 |
| Settings - General | 75 | 27 | 64 | 11 |
| Settings - Models | 63 | 23 | 55 | 8 |
| Settings - Built-in plugins | 95 | 23 | 87 | 8 |
| Settings - Agent presets | 67 | 24 | 59 | 8 |
| Session detail | 474 | 34 | 471 | 3 |

**8.1 Most mounted icons are not painted.** On the three surfaces where geometry was
captured: Home mounts 56 and paints 25 (31 sit at 0x0), Plugins 20 of 52, Automation 18 of
50. Geometry was not captured for the Settings tabs or the detail page, so their painted
subset is unmeasured - the table above is mounted counts throughout.

**8.2 The shell's icon surface is ~50 glyphs; a conversation is unbounded.** The detail
page mounts 474, of which 46 are in the sidebar and 424 are in the transcript - one per
tool-call row, code chip and copy button. Chrome does not scale with content; the
transcript does. Any icon budget should be stated against the ~50, not the 474.

**8.3 45 of the 102 names render somewhere; 57 do not.** The 57 (`chevron-left`,
`trash`, `warning`, `play`, `pause`, `skill`, `goal`, `upload`, ...) need a context this
pass did not open - a menu, a hover state, the terminal, another page. Defined is not
reachable, and unreachable is not unused; nothing here justifies treating those 57 as dead.

**8.4 The two weights are a hierarchy, and flattening them would delete it.** Every
instance of `new-chat` (the primary action), `user` (the account entry) and `plus` (the
compose affordance) is 1.3px, on every surface where it appears; so is the whole Settings
tab set (`settings`, `data`, `personalization`, `agent-preset`) and the three theme radios
(`light`, `dark`, `followsystem`). Everything else is 1px. So the heavier weight is the
host's existing emphasis signal, already aligned with the accent work in D84 and D77.
**A global bump to 1.3, which was on the table when this census was commissioned, is
refuted by it: the whole value of 1.3 is that it is rare.**

**8.5 The sprite survives navigation, and a full reload rebuilds it.** All 204 symbols
were tagged with a JS property and a `data-probe-id` attribute, then two client-side
navigations were performed: 204 of 204 kept both tags and the same ids. So the sprite is
built once outside the app root and route changes do not touch it, while a hard reload
re-creates it. That makes a glyph swap technically a single write per symbol rather than a
per-instance rewrite - and still DOM surgery on host output, which §4.2 forbids unless the
host exposes a hook.

**8.6 Correction: the caps and joins are `round`, not `butt`/`miter`.** §3 and §7 said
butt/miter. The symbol markup declares `stroke-linecap="round" stroke-linejoin="round"`,
and it is in the 0.2.2-rc.3 bundle source as well as the live DOM. The earlier reading was
almost certainly taken from the referencing `<svg data-icon>`, which declares no caps at
all - measuring the element that points at the glyph instead of the glyph, the same class
of error as L113. Recorded as D88.

**8.7 What a set would cost, if it were ever drawn.** 45 drawings cover everything seen
(weight is free - the same geometry at another stroke-width), about 23,500 characters of
path data, a median of 2 shapes and 18 path commands per glyph, on one 16-unit grid, with
2 masked symbols and no gradients to re-author. That is small. It is also irrelevant: the
reason to refuse was never cost, it was that the reference is icon-sparse (§2) and that the
host already draws a better system than a theme would (§3, §4.2).

**What this changes.** Nothing shipped. D48 stands, §4.2 stands, the Settings gear defect
in §5.2 is unchanged. The census narrows the open question to one sentence: *the theme
should not draw, and should not restyle; if it ever restyles, it is by making the
*background* of an icon do hierarchy work (§4.2), not by touching its stroke.*

---

## Sources

- [A complete guide to iconography](https://designsystems.com/iconography-guide) — one grid, one stroke, one style; optical padding equal to stroke
- [design-and-ai-skills: iconography](https://github.com/jpoindexter/design-and-ai-skills/blob/main/design-system-skills/iconography-and-imagery/SKILL.md) — 24/2 as the *public default*, keylines, optical alignment, `currentColor`
- [Adobe: designing effective icons](https://adobe.design/ideas/how-to-design-effective-icons-part-2) — stroke weight follows size; test in context
- [Website feature-section patterns (bento)](https://saglitz.com/design/web-feature-sections) — icon-led index vs bento; "icon soup" named as a failure
- [Practical guide to icon design](https://uxplanet.org/practical-guide-to-icon-design-794baf5624c8) — 8px grid, live area, consistent stroke
