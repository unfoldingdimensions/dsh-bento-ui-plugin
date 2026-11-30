# dsh-bento-theme

A DSH web-UI theme plugin that lays the shell out as bento cards, built one
feature at a time.

## What it is

The harness shell is a three-column grid: a session sidebar, a conversation
centre column and a right panel, all flush on one canvas. This plugin insets
each column onto its own rounded card, under a single document attribute, with
each card switchable on its own from Settings › Bento layout.

It is a **theme plugin**, not a page: it ships no panel, no route and no tool. It
restyles what the host already renders.

## Documentation

| File | Contains |
|---|---|
| [decision.md](decision.md) | Append-only decisions (D1–D91): what was chosen and why, including the rejected options |
| [architecture.md](architecture.md) | Contracts and boundaries: the plugin shape, the boot audit's failure states, DOM-reachability facts (A1–A12), module structure, profile state, the verification harness, the design-language contract (§9) |
| [flow.md](flow.md) | Runnable sequences: add a feature, the Chrome-before-the-app loop, diagnose "loaded but nothing happened", recover from a boot failure, the isolated-profile test loop, audit a convention (§8) |
| [learning.md](learning.md) | What cost time and why (L1–L122), including the mistakes |
| [docs/research/bento-language-audit.md](docs/research/bento-language-audit.md) | What the theme implements against what the bento idiom requires, measured, tiered P0/P1/P2, with sources |
| [docs/research/icon-philosophy.md](docs/research/icon-philosophy.md) | What icons do in a bento composition, the host's measured icon system, the 2026-11-17 DOM census across nine surfaces (102 glyphs defined, 45 reached, and the two weights as a hierarchy), and the rule that this theme draws none in the UI (D48) |
| [docs/research/animation-inventory.md](docs/research/animation-inventory.md) | Every place the harness animates: 14 shell `@keyframes`, 37 shell motion rules, 179 component-layer declarations across 31 packages, the two disconnected token systems, reduced-motion coverage, and what CSS can and cannot reach |
| [docs/research/reference-deltas.md](docs/research/reference-deltas.md) | The measured evidence for every value this theme adopted or refused: type scale, accent glow, spacing, dark tiles, pills, segments, tiles and switches, each quoted with its selector and tagged by which of the two saved design files it came from, plus the two findings that changed a decision (no composer exists; the weight scale is 400/500/600/700) |
| [docs/research/spacing-options.md](docs/research/spacing-options.md) | Whether gap 16, window edge 16 and a 20px card inset are jointly achievable, measured across viewports and configurations, with the appendix that records which assumption the original verdict rested on and why the shipped change differs |

Read `learning.md` before changing anything here — most of it exists because a
confident-looking change silently did nothing.

## Shape

```
src/00-prelude.js          envelope, constants, shell role names
src/14-fontdata.js         GENERATED base64 of the two bundled faces
src/15-tokens.js           design tokens (radii, gutter, surfaces, motion)
src/20-kernel.js           feature registry, shell stamping, style assembly
src/40-feature-sidebar.js  feature: sidebar card
src/45-feature-rows.js     feature: session row tiles
src/47-feature-center.js   feature: the conversation card
src/48-feature-pages.js    feature: rows of full pages in that column
src/48b-feature-detail.js  feature: the plugin detail page as a board
src/49-feature-rightbar.js feature: the right panel card
src/50-feature-settings.js feature: the Settings dialog as a bento board
src/51-feature-shadow.js   feature: opt-in card shadow
src/52-feature-composer.js feature: composer + stats strip spacing
src/53-feature-corners.js  feature: clip scrolling content to the card radius
src/54-feature-font.js     feature: the two reference typefaces
src/55-feature-composer-chips.js  feature: the control row as one toolbar
src/60-settings.js         settings rows, derived from the registry
src/61-detail-sections.js  the plugin detail page's two extra sections (slot-mounted)
src/62-sidebar-status.js   the sidebar foot's status row (slot-mounted)
src/99-footer.js           translator, apply(), exports
assets/*.woff2             Inter + JetBrains Mono, latin subset, OFL 1.1
tools/make-fontdata.mjs    assets/*.woff2 -> src/14-fontdata.js
build.mjs                  concatenates src/*.js -> client.js
verify.mjs                 43 pre-install checks
tools/reach.mjs            boots the app and reports which rules reach it (reach.json)
```

`client.js` is generated. Edit `src/*.js`, then `npm run build`. If you touched
`assets/`, run `node tools/make-fontdata.mjs` first — gates 20–22 fail on drift
between the two.

## Adding a feature

One file, one `FEATURES.push(...)`:

```js
FEATURES.push({
  id: 'composer-card',
  title: { en: 'Composer card', zh: '输入框卡片' },
  about: { en: '...', zh: '...' },
  order: 20,
  enabled: true,
  css: `html[${ROOT_ATTR}] [${PART_ATTR}="${PART.CENTER}"] { /* ... */ }`,
});
```

The settings row, the storage key, the stylesheet and the document attribute all
follow from that entry. A feature with a runtime half also supplies
`setup(ctx, api)` and returns its disposer.

## How it reaches the shell

Two facts drive the whole design, both verified against this build:

1. **The frame's column wrappers carry hashed CSS-module class names**
   (`mP3x-q_sidebarCol`), so a stylesheet cannot name them.
2. **`single` and `keyed` slots render no `data-slot` anchor** — only list and
   chain slots get one — so there is no stable slot attribute on a column either.

So the kernel locates the frame's three columns structurally once, stamps them
with this plugin's own role names (`data-dsh-bento-part="sidebar"` and friends),
and keeps them stamped through a coalesced `MutationObserver`. Every stylesheet
rule addresses only those names plus the host's documented semantic attributes
(`data-sidebar-collapsed`, `data-composer-card`).

Card geometry is applied as `padding` on the column and `border-radius` on the
card painted in `::after` — never as a change to `grid-template-columns`. The drag
handles are absolutely positioned at the track boundaries, so insetting inside the
column leaves every handle working.

The host's own content root has to be cleared for the card to be seen at all; see
`architecture.md` A9/A10 and the Pass 2 section below. The plugin's settings rows
live in their own Settings tab, registered on the `settings.section` list slot —
see A12 and Pass 4.

## Rules this plugin holds itself to

- Selection is an accent **tint** derived with `color-mix()` from the host accent,
  never a copied hex — so light and dark each get the correct tint from one declaration
  (D55). The ink ratio is 65%, not 78%: measured, because mixing further toward the
  theme's text colour *lowers* contrast rather than raising it.
- Only `--dsw-alias-*` host tokens for colour, so light, dark and any registered
  theme follow automatically. No shade is introduced here.
- No `require` of any Harness Client package; the switch is written locally from
  tokens and matches the host control's geometry and `role="switch"` semantics.
- Every resource is owned by `ctx.effect`, so unload and HMR remove the style
  tag, the observer, the stamps and the dictionary registrations.
- A shadow resolves through `--dsh-bento-shadow`, derived from the theme ink rather
  than a literal — a hardcoded black shadow is invisible in dark mode, where a shadow must
  be darker than the surface under it (D57, gate 19).
- Reduced motion is respected through the token layer, and a literal transition
  duration is a gate failure. The token cannot be the only mechanism: the switch in
  this plugin's own Settings tab is rendered when the theme is off and the stylesheet
  does not exist, so its duration falls back to the OS preference read at render.
- Keyboard focus is never re-drawn. The host supplies the ring; this theme supplies the
  same fill on keyboard focus that it gives on hover, through `:has(:focus-visible)`
  rather than `:focus-within`, which would stick a fill on a row after a mouse click.
- No literal colour anywhere in `src/`, and no transition duration that is not the
  motion token — both are gate failures (checks 14 and 15).
- Under Windows High Contrast the theme withdraws its spacer borders rather than let
  forced-colors paint them, but keeps the card edges, which are what make the
  composition legible once the fills flatten (D46).
- No feature declares `position` on a host-owned element. Paint is ours; layout is
  the host's, and a host element may be deriving its size from the position it is given
  (D50).
- No feature adds an icon to the interface. `icon.svg` is a package icon, not a UI icon,
  and the two must not be reused for each other (D48).
- A bundled typeface is applied by redirecting **two** host tokens, not by overriding the
  31 that look like they own a family each. Those 31 are derived; measured, one token
  moves 62 of them (D59). The host's full fallback chain is reproduced after the new
  faces, because the subsets are latin-only and CJK must keep its platform face.
- A translucent host material is not a surface until it is composited. The To-dos panel
  shipped with a 58%-alpha fill, a blur and a three-layer shadow; on a white card all three
  read as nothing, because the blur and shadow tokens resolve to `none` and 58% near-white
  over white is white (D62). Resolve a translucent fill against what is behind it, then read
  the pixels before calling it fixed.
- Two surfaces of the same kind get the same treatment. The Settings navigation is a list
  of destinations exactly as the main page's sidebar is, so both are cards, inset and
  rounded the same way, sitting on the same canvas (D60). A rule that cards one and leaves
  the other bare is not a composition, it is an oversight.
- A control that sits ON a card is raised, not recessed. Raised means white + hairline +
  shadow; the tinted "panel" tone belongs to the canvas a card sits on. The composer was
  tinted for a while and read as a blue-grey slab across 861px (D61).
- The composer's surface claim costs nothing in layout: the hairline is an inset shadow, not
  a border, because a border would move a control the host has already sized (D14).
- A "weird border" that is not in the CSS is usually a gap. The queue tab was 16px narrower than
  the composer and inset 8px each side, so the card showed through as a rectangle-shaped band
  (D67). Measure the two adjacent boxes' geometry before hunting for a border.
- An inset is often applied twice — as padding *and* inside a `calc()` width. Removing the visible
  one leaves the invisible one; zero the custom property and both go.
- A reported "overlap" may be a truncation. The preset-card header was a flex row with a
  non-shrinking tag; the title ellipsised and the badge sat right after it. Measure for
  intersecting rects before looking for z-index (D66).
- A host grid that caps a card's width (`repeat(auto-fill, minmax(268px,1fr))`) means widening
  the window will not fix a cramped row. Check the grid before concluding a layout is reachable.
- A host scrim that fades to its own page background will not match a card the theme painted
  differently. The composer seat's sticky gradient fades to `--dsw-alias-bg-base`, which equals
  the card in light but is 23 units darker in dark — that was the dark band above the composer
  (D64). Redirect the destination, never delete the fade: it exists to hide scrolling content.
- `transparent` in a gradient is transparent BLACK, not "no colour". Fading a token toward the
  `transparent` keyword darkens on the way; mix the token with itself at 0% instead, so the ramp
  is purely in alpha.
- An accent is **two** host tokens, not one: the selection tint/ink read
  `--dsw-alias-state-business-primary` and the Send button reads
  `--dsw-alias-button-info-fill`. Overriding one gives a visibly half-applied accent (D63).
- A palette is the one place a literal colour is allowed, and it is exempted from the
  no-hardcoded-colour gate **by filename** — because a user-chosen accent is meant to be a
  fixed value, which is the opposite of what that rule enforces for surfaces. A separate gate
  recomputes each accent's derived tint and ink and fails the build if any drops below AA.
- Derived beats tabulated. A hand-written per-accent ink table measured 1.20:1 for amber in
  dark; the theme's own derivation measured 7.31:1 for the same accent. The palette therefore
  carries no ink values at all.
- A generated file is checked against its source, never trusted. `src/14-fontdata.js`
  must decode to the same bytes as `assets/*.woff2` and carry a `wOF2` header, or the
  build fails (gate 20).
- **Space between boxes and space inside one are two different numbers.** The gutter (12px) is
  the gap between two cards and is fixed by the sidebar's width budget; the cell inset (16px) is
  the padding inside a card and is capped by the widest control it must hold. One number cannot do
  both: with both at 12, every Settings label started 12px inside a card whose corner radius is
  16px — inside the arc (D68).
- **Content must not start inside the corner arc of the box it sits in.** The concentric rule is
  usually stated as "inner radius = outer minus the gap", but it has a second half that is easier
  to violate: the inset from a card's edge must be at least the card's radius, or the first glyph
  is drawn where the corner is still curving away. Compare the text's edge against the *radius*,
  a comparison across two properties that are each individually correct.
- **A region inset from a panel is not automatically compensated for it.** The Settings header's
  padding was written against the content *column*, but the card is painted 12px inside that
  column, so a 14px right padding put the close button 2px from the card edge (D68). Every box
  whose padding was authored against a parent needs the card inset added, not assumed.
- **A "cramped" report may be horizontal while every vertical measurement is fine.** Row heights
  and text-to-text gaps can all sit on the grid while the left edge is wrong. Read every edge
  before choosing an axis (L90).
- **A radius is paint, so a radius change must move nothing.** The card moved 20 → 24 (D69) with zero
  control movement, verified by measuring row heights (34), nav rows (38) and the composer (28)
  before and after. If a radius change moves something, the radius was not the only change.
- **A derived tier is derived from its own inputs, and the gate must recompute it.** The nested tier
  reads `28 − 12 = 16`, not `card − gutter`. A range check (`nested < card`) let an 18px
  "correction" pass while breaking the only relationship that token exists to express (D69).
- **Computed styles cannot see composition.** The detail-page hero passed every value assertion —
  correct radius, background, border — while holding an icon and a switch with the plugin's name
  outside the box. Containers need a *relationship* assertion (does the panel contain the title?),
  never a solo-property one (L98).
- **"Replace the margin with padding" is only equivalent on a border-box element.** The hero was
  1000px in a 960px column from a negative margin; swapping to padding made it 1002px, because the
  host's reset leaves that element content-box. Two attempts, two mechanisms, same 2px-shaped bug
  (L99).
- **Read the platform's own contract catalog before reverse-engineering the contract.** The client
  runner ships 111 machine-readable slot entries — kind, scope, prose doc, register options, and a
  working example each. That catalog stated the obligation ("renders null for a subject it has
  nothing for") that call-site inference had missed, and it shaped the whole implementation (L102).
- **A slot-mounted component must be null-safe and separately guarded.** `plugins.detail.section`
  renders inside the host's page: a component that throws on an unexpected subject takes the host's
  detail page down, and a mount that is not in its own try/catch takes the theme's stylesheet with
  it. The mount runs last, in its own guard, and every component returns null for a subject it does
  not understand (D70, gate 29).
- **Refusing a feature needs the same evidence as building one.** The reference's Update tile is not
  built because the subject omits `pkg.installTarget` and `pkg.source` — exactly the fields the
  host's own `updateAvailable()` reads. A button labelled "Check for updates" with no update data
  behind it would render, look right and lie (D70, L103).
- **`display: contents` is invisible to `:scope >` and to child counts.** The slot's mount point is
  a contents wrapper, so a child walk reported our two sections as absent while they laid out
  correctly as grid items. Expand contents wrappers before counting children — this is the third
  place the trap has appeared (L104).
- **Each host slot gets its own guard, even when two slots ship in one feature.** The detail sections
  and the sidebar row are both slot mounts, but they fail independently; one `try` would let a broken
  plugin-detail slot silently remove the sidebar row (D71, gate 30).
- **A row that shows a number must compute it.** The sidebar status row counts the kernel's own
  switch features, so it cannot claim a feature that is switched off — verified by toggling two:
  12 of 13 became 10 of 13. It carries no usage figure, because none is obtainable; gate 30 fails the
  build if one reappears (D71, L107).
- **A planted defect must be verified as planted.** Two of four plants silently failed to modify the
  file, and the gate looked weak when the proof was wrong. Assert the file contains the broken text
  before running the gate, or "did not fire" has two indistinguishable causes (L105).

## The spacing rules

The rules above are the ones the code enforces. This is the same set stated as values, because
that is what a layout question actually needs. All of them are measured on the shipped build, both
themes.

| Property | Value | Why that value |
|---|---|---|
| Canvas gutter (outside a card) | 12px | Widest the sidebar survives — 14px overflows all 13 session rows (D18) |
| Gap between two cards | 24px | Two gutters, one from each card (gap ÷ radius = 1.5, inside bento's 0.5–1× band) |
| Card padding / cell inset | 16px | Capped by the 556px Appearance control: 18px wraps a tile (D68) |
| Card radius | 24px | Bento tray value (Apple/Arc ~24); the first time this theme overrides the host's top scale (D69) |
| Nested card radius | 16px | 28px **host panel** − 12px gutter, so the two curves stay concentric (D54). Deliberately NOT derived from our own card |
| Control radius inside a card | 12px | Host's own `--dsw-radius-md`; every row it draws already uses it (D45) |
| Pill (chips, badges, counts) | 999px | A tier, not a literal — a bare `999px` at a call site fails the build (D69) |
| Row block padding | 16px | 4px rhythm; gives 32–39px between a description and the next label |
| Label → description | 4px | The host's own gap, kept |
| Section → section | same as row → row | The rules separate with space, not extra margins |
| Motion | 160ms, `cubic-bezier(0.2, 0, 0, 1)` | One duration and one curve for every feature |
| Card paint order | `z-index: -1` in an isolated column | The card is a positioned `::after`, so without this it paints over the column text. Lifting descendants by depth broke when the host added a wrapper (D73) |
| Card ownership | The element's own box | A card drawn on a pseudo inside a scroller travels with the rows and cuts them (D74). Paint order is decided by a stacking context, not by luck (D75) |
| Card distances | Three tokens, three jobs | Gap = 2 x card pad; window edge = frame pad + card pad; the gutter inside a card is its own number (D78). One token cannot produce two distances |
| Selection tint | Mixed against the surface the row sits on | The canvas mix was correct only while the rows were on the canvas. On a card it reads 4.3 RGB units off and costs contrast (D76) |
| Selected weight | 600, on the label | Colour alone does not name the chosen row, and a positional `span` selector bolds the icon slot instead of the text (D77) |
| Elevation | Hairline plus fill step, never a feature token | The composer and dock were carrying the opt-in card-shadow token while that feature was off (D40/D79) |
| Type scale | Tokens, not call sites | Title 26/700/-0.025em, section 15/600, eyebrow 11/600/+0.06em/uppercase (D80). A scale written at call sites is the same number typed twice |
| Pointer state | Fill for navigation, tile for contents | A hover edge on a nav row looks momentarily selected in a column where selection is a filled tint (D83) |
| Host chrome tone | Repaint the pseudo, not the box | The sticky page bar paints on its own `::before` at the host base tone, which bands the card in dark mode (D85) |
| Host chrome owner | Never a shorthand on another layer's box | `padding:` resets all four longhands, and the host reserves the Windows caption with one of them. Re-state the host's value where its condition holds (D87) |

Two rules are worth stating in words because a table cannot carry them:

1. **Outer margin ≥ inner gap is a bento rule the theme does not follow, deliberately.** Bento
   guidance puts the space outside a card above the gap between cards. This theme keeps the
   app's outer 12px and a 24px gap, because widening the frame's padding would compress
   host-solved columns and move every drag handle (D41). Recorded, not silently broken.
2. **The innermost inset is always at least the innermost radius.** 16px inset against a 16px
   radius is the equality case, and equality is enough — the glyph clears the arc.

## Install

Two ways, both real - the second is the one verified end to end on a clean profile.

**1. From the command line, into the profile you boot.** This adds the bundle *and* registers it,
so the theme is live after a reload:

```
dsh plugin --profile <your-profile> add git+https://github.com/unfoldingdimensions/dsh-bento-ui-plugin.git
```

**2. From the GUI: Plugins > Add plugin.** Paste the same GitHub address and press Install.
Then **switch it on** in the Installed list - the GUI install adds the package but leaves the
bundle row disabled, so the theme does nothing until that switch is flipped. This is the host's
behaviour for every third-party bundle, not specific to this one (verified against another
published plugin, which lands in the same state). The switch writes the bundle row, and the theme
is live immediately without a restart.

**What you get after enabling:** the shell's three columns become rounded cards, Settings gains a
**Bento layout** tab, and each of the 16 features plus the two colour choices can be switched off
on its own there. Nothing is destroyed - turning the top-level row off restores the host's own look.

**Requirements and what was actually tested.** DSH 0.2.x. Verified on the running 0.2.0-rc.2 CLI
against the 0.2.1-rc.5 runtime, installed from the public URL into a profile with nothing else in
it, at six viewport widths (1100px to 1920px) in both themes and in Chinese. The package is
self-contained: the two typefaces are inlined as base64, so it makes no network requests at all.

**Two things worth knowing before you install.**

- **A version gate cannot save you.** `engines.dsh` and `dsh.compatibility.dsh` were both tested
  with an impossible requirement (`>=99.0.0`) and the plugin installed and activated anyway, so no
  manifest field can refuse an incompatible runtime. A future DSH build that renames a slot or
  changes the sidebar footer props could break the two slot-mounted sections (the package facts and
  the status row); the CSS would survive.
- **If you run another theme, the font may not be this one's.** `dsh-claude-style` sets the font
  token at higher specificity, so it wins. Everything else - the cards, the radii, the spacing -
  still applies. Switch off **UI font** in Settings > Bento layout if you would rather not have the
  two compete.

## The pass plan

The reference-inspired redesign ships in four passes, one mechanism each, each
verified in Chrome before the next begins.

| Pass | What it changes | Mechanism | State |
|---|---|---|---|
| 1 | canvas, gutter, radii | token values only | **shipped** |
| 2 | reveal the sidebar card | paint order inside one column | **shipped** |
| 3 | card the conversation column, recess the composer | paint order in a second column + a nested surface | **shipped** |
| 4 | move the plugin's rows to their own Settings tab | the `settings.section` slot tree — not CSS | **shipped** |

Sequenced by mechanism rather than by visual size, so a failure is attributable.
See `decision.md` D23–D25 and `flow.md` §7.

## Status

Thirteen features and two colour choices ship:

| id | title | default | what it does |
|---|---|---|---|
| `sidebar-card` | Sidebar card | on | insets the sidebar column onto its own rounded card |
| `row-tiles` | Sidebar tiles | on | rounds sidebar rows (sessions and nav destinations), adds spacing, a hover edge and the accent edge on keyboard focus; turns the session age into a pill (D69) |
| `center-card` | Conversation card | on | insets the conversation column onto its own card and raises the composer onto it as a white, edged, softly shadowed surface |
| `page-rows` | Page rows | on | gives the rows of full pages mounted in that column (Plugins, MCP) the same tile treatment |
| `detail-board` | Plugin detail board | on | lays the plugin detail page out as a board: a raised hero panel with an accent hairline, a pill breadcrumb, and section cells on a two-track grid with the list section spanning both; also mounts two sections into `plugins.detail.section` — real package facts, and which of this theme's mechanisms are in effect (D69, D70) |
| `rightbar-card` | Right panel card | on | insets the docked right panel onto its own card |
| `sidebar-status` | Sidebar status row | on | a quiet row at the sidebar foot showing the active accent and how many pieces of the layout are on; hidden in the collapsed rail. States a real count, never a fabricated usage figure (D71) |
| `settings-bento` | Settings board | on | lays the Settings dialog out as two sibling cards on one canvas — navigation and content — with the row rules removed |
| `card-shadow` | Card shadow | **off** | lifts the four card surfaces with a soft two-layer shadow; off keeps the flat board |
| `card-corners` | Card corners | on | clips scrolling content to the card's rounded corners, so the bottom edge stays curved once a conversation fills it |
| `composer-spacing` | Composer spacing | on | gives the composer and its statistics strip one spacing scale so the numbers group instead of crowding, and an edge to the To-dos panel above it, which the host paints as frosted material that composites invisibly on a white card |
| `ui-font` | Reference typeface | on | sets Inter for interface text and JetBrains Mono for code, both bundled — the host loads no webfont of its own |
| `composer-chips` | Composer controls | on | gives the model and access selectors one shared fill and radius so the row reads as one toolbar, and lifts the reasoning-effort suffix from 1.83:1 to 5.36:1 |
| `new-session-pill` | New Session pill | on | draws the sidebar primary action the way the reference does: an accent-tinted pill with an accent hairline, 44px tall and weight 600, instead of the host's neutral 38px button |
| `type-scale` | Type scale | on | gives the page title, section titles and group labels the reference's sizes and weights (26/700, 15/600, 11/600 uppercase eyebrow) instead of the host's flat 20/14/14 |
| `accent-switches` | Accent switches | on | colours a checked switch with the theme accent, as the reference does, instead of the host's near-black track (D86, superseding D47's colour clause) |

Two of those are **choices rather than switches** — they have a value, not an on/off state:

| id | title | default | what it does |
|---|---|---|---|
| `accent` | Accent | Blue | picks the colour used for selection, the Send button and links, from eight. Two host tokens, not one (D63) |
| `label colour` (in `accent`) | Label colour | Auto | follows the accent by default; can be overridden per theme, because a colour that reads on a light tint usually does not on a dark one |

`ui-font` is the one feature that changes the page beyond its own surfaces: a UI
face governs every text run in the application, including plugins this theme does
not own. It is a row like the others, so it can be switched off. It adds 128 KB to
`client.js`, because the two faces travel inside the bundle — there is no route
that serves a plugin's non-JS files (D59).

### Pass 4 (own Settings tab) — shipped

The plugin's toggles now live in their own **Bento layout** tab. Settings ›
General keeps none of them.

```js
ctx.slots.inject('settings.section', () =>
  ctx.slots.register(
    { name: 'settings.section', id: 'bento-theme', order: 30, label: () => 'Bento layout' },
    Panel,
  ),
)
```

Verified in headless Chromium against a running instance:

| Check | Result |
|---|---|
| nav tabs | General, Models, Built-in plugins, Agent presets, **Bento layout**, Remote Access |
| rows in the new tab | **4** — `sidebar-card`, `row-tiles`, `center-card`, `settings-bento` |
| rows left in General | **0** (the old registration is removed, not shadowed) |
| toggling a switch | `aria-checked` flips, writes `dsh-bento-theme:enabled:<id>` to localStorage |
| saved choices | keys unchanged from earlier versions, so they carry over |
| console errors | 0 |

**The nav icon is the settings gear**, not a bespoke glyph. The host picks the
glyph from a hard-coded map keyed on section id and ignores the registration's
`icon` member for a third-party id (A12). Getting a different icon would mean
injecting an element into the host's nav list, which is not exposed.

**The panel supplies its own top offset.** The options area the host renders
sections into is `padding: 0 24px 24px` — no top padding — because every host
section opens with a title block. A plugin section opening straight into rows has
nothing to supply the offset, so its first row landed flush against the card edge
(D31).

**One boot failure during this pass, fixed.** `ROW_ATTR` was declared in
`60-settings.js` but read at module scope by `50-feature-settings.js`, which runs
first — the plugin failed to import and the app would not boot:
`Cannot access 'ROW_ATTR' before initialization`. The constant moved to the
prelude, and `verify.mjs` now checks fragment ordering statically so the next
occurrence is caught before an install (D29).

### Pass 3 (conversation card + recessed composer) — shipped

The conversation column is now a card on the same canvas, and the composer is
recessed into it.

```css
/* The column stops painting and becomes the card's containing block */
[part="center"] { padding: var(--dsh-bento-gutter); position: relative; background: transparent; }
[part="center"]::after { content:""; position:absolute; inset: var(--dsh-bento-gutter);
  border-radius: var(--dsh-bento-radius); background: var(--dsh-bento-card);
  border: 1px solid var(--dsh-bento-edge); pointer-events:none; }

/* The root: anchors carry data-slot, the root does not, so :not() skips an anchor
   at ANY depth — the centre has two anchors where the sidebar has one. */
[part="center"] > * > *:not([data-slot]),
[part="center"] > * > * > *:not([data-slot]) {
  background: transparent; max-width: 100%; box-sizing: border-box;
  position: relative; z-index: 1;
}

/* The composer: canvas tone + hairline as an INSET SHADOW, never a border */
[part="center"] [data-composer-card] {
  background: var(--dsh-bento-canvas);
  box-shadow: inset 0 0 0 1px var(--dsh-bento-edge);
}
```

Verified in headless Chromium, both themes, including with a **live session open**:

| Check | Light | Dark |
|---|---|---|
| canvas : card | 1.164 | 1.235 |
| **composer : card** | **1.164** (was 1.0 — invisible) | **1.235** |
| card radius | 20px | 20px |
| card painted width | 1134px in a 1160px column | same |
| composer box | 759×114, **border-width 0** | same |
| elements spilling past the card | **0** | **0** |
| horizontal scroll | none (1160/1160) | none |
| console errors | 0 | 0 |

Pixel scan across the middle of the card, light mode:

```
x  270..291  rgb(235,238,242)   canvas gutter 22px
x  293..1426 rgb(255,255,255)   OUR CARD 1134px
x 1428..1439 rgb(235,238,242)   canvas gutter 12px
```

And vertically through the composer, showing it reads as a recessed panel:

```
y  380..442  rgb(255,255,255)   card
y  444..555  rgb(235,238,242)   composer — canvas tone, inset into the card
y  557..619  rgb(255,255,255)   card
```

The card's rounded corner was confirmed by pixel map with a session open (header
and tab row at the top edge do not square it off).

**The selector is not shared with the sidebar, on purpose.** The sidebar has one
`display: contents` anchor before its root; the centre has two. Copying the
sidebar's `> * > *` matched a 0×0 anchor and silently did nothing — see D26/A11.

**One pre-existing failure, not ours.** Opening a session in the test instance
shows *"Failed to load history: ... event type 'job/registered' ... unknown to
this harness"*. That is a session-log version mismatch between harness builds,
reproduces without this plugin, and renders in the host's own error styling. Noted
so it is not mistaken for a regression (D28, L26).

### Pass 2 (sidebar card revealed) — shipped

The sidebar card is now actually visible. Before this pass it was painted but
**covered** by the host's own content root — an opaque `#f9fafb` rectangle,
280px wide with `border-radius: 0`, sitting on top of it. Only the gutter ring
had ever been visible, which is why it read as a contrast problem for two sessions.

```css
/* The column's DOM child is the display:contents anchor (no box), so the child of
   that anchor is exactly the host's content root. Pure structure, no class name. */
html[data-dsh-bento] [data-dsh-bento-part="sidebar"] > * > * {
  background: transparent;
  max-width: 100%;      /* the root is wider than the column's padding box */
  box-sizing: border-box;
  position: relative;
  z-index: 1;           /* above the painted card */
}
```

Verified in headless Chromium, both themes, by reading the render's own pixels:

| Scan at y=450 | Light | Dark |
|---|---|---|
| canvas (left gutter) | `rgb(235,238,242)` ×12px | `rgb(27,27,28)` ×12px |
| **card (ours)** | **`rgb(255,255,255)` ×254px** | **`rgb(44,44,46)` ×254px** |
| canvas (right gutter) | `rgb(235,238,242)` ×12px | `rgb(27,27,28)` ×12px |

Before the fix that middle run was the host's `#f9fafb` / `#1b1b1c`, not ours.

Also verified:

- **Root clamped to the card**: 256px, equal to the column's 12px-padded box.
  Previously 280px in a 264px box, spilling 16px past the card's edge.
- **Rounded corners visible**: a pixel map of the card's top-left corner shows
  the diagonal canvas→card transition of a 20px radius.
- **0 of 13** session rows overflow the column.
- **Collapsed rail intact**: 56px column, 4px gutter, 10px radius, root 48px.
- **Settings dialog intact** and now sits on the cool canvas (`#ebeef2`); card
  white, radius 14px, **0 of 14** rows drawing a rule.
- **Row hover intact**: hovering one row adds the theme edge to *that* row only
  (`rgba(0,0,0,0.1)`); the host's selected row keeps its own tint.
- Zero console errors, zero page errors.

**Not a regression, though it looks like one.** Session rows are
`role="treeitem"` divs with no `tabindex`, so the host never made them
focusable and this theme's `:focus-visible` rule cannot fire. That is a
pre-existing property of the host's markup (L22).

**Scoped on purpose.** The centre column is still a flat white panel — carding it
is pass 3. The asymmetry is expected mid-sequence.

### Pass 1 (canvas, gutter, radii) — shipped

| Change | Before | After |
|---|---|---|
| canvas (light) | `#f9fafb` | **`#ebeef2`** cool blue-grey |
| canvas (dark) | `#1b1b1c` | `#1b1b1c` (different token, same value) |
| canvas : card contrast | 1.045 | **1.164** light / 1.235 dark |
| gutter | 8px | **12px** |
| card radius | 14px | **20px** |
| inner radius | 10px | **14px** |

Verified in headless Chromium against an isolated `web` profile, both themes:

- Tokens applied and read back from the live page: `--dsh-bento-canvas` resolves
  to `#ebeef2` light and `#1b1b1c` dark.
- Frame background paints the canvas; the sidebar column inherits it.
- Gutters and radii applied: sidebar card 20px radius at a 12px inset.
- Session rows picked up the 14px inner radius (`YDXeBa_sessionRow`); the host's
  own `projectRow` (12px) and `sessionOverflowButton` (8px) are untouched, as
  intended.
- **0 of 13** session rows overflow the column at 12px. At 14px all 13 do — that
  measurement is why the gutter is 12 and not the reference's 16.
- Zero console errors, zero page errors, in both themes.

**What pass 1 deliberately did not do.** The canvas is currently visible only as
the 12px ring around each column, because the host's own content roots still paint
opaque rectangles over the cards (see `architecture.md` A9). Pass 1 is a palette
and geometry change; the composition change is pass 2.

### Earlier status (pre-pass-1)

Features at that time: `sidebar-card`, `row-tiles`, `settings-bento` (no conversation card yet).

**Verified in a real browser** (headless Chromium against an isolated `web`
profile, not the desktop profile):

- The plugin activates with **zero console errors** and no boot audit failure.
- All four shell roles are stamped: `frame`, `sidebar`, `center`, `rightbar`.
- The stylesheet is injected with the token layer and all three feature blocks.
- **Settings › General showed all three rows** at that time — "Sidebar card", "Session tiles"
  and "Settings board", each with a working `role="switch"` toggle. They moved to their
  own **Bento layout** tab in pass 4.

**The Settings board, measured in light and dark across all five sections:**

| Check | Light | Dark |
|---|---|---|
| panel canvas | `#f9fafb` | `#1b1b1c` |
| content card | `#fff` | `#2c2c2e` |
| card is *lighter* than canvas | yes (1.045) | yes (1.235) |
| card inset / radius / edge | 8px / 10px / 1px 10% | same |
| active nav tile | `#fff` + 1px inset edge | `#2c2c2e` + 1px inset edge |
| rows still drawing a rule (General) | 0 of 14 | 0 of 14 |
| Appearance control across one line | yes (3 cubes, 183px each) | yes |
| content column width | 612px (unchanged) | 612px |
| console errors | 0 | 0 |

Hover verified: exactly one row fills (`rgba(38,49,72,0.06)`), and the row's
labels do not move (`titleX`/`titleY` identical before and after).

**Known limits, stated plainly:**

- Settings rows and cards are uniform in GEOMETRY and TYPE across all four
  content sections, but their internal controls are still the host's: a card's
  own padding, footer, badges and switches keep the host's values. Measured
  2026-11-30, before D89: every row and card already carried the 16px radius and
  the same hover fill; what differed was the type (16/500 and 18/600 headings,
  14/400 and 15/600 row titles), which D89 normalised. Coherence, not uniformity:
  the four sections keep their own layouts, and that is deliberate.
- Not verified: the desktop app itself. The bundle the desktop profile resolves is
  the current one, but a running page keeps the module generation it booted with,
  so the user must reload before the change is visible.

## Root cause of the earlier failures (2026-11-03)

Three separate defects, all found by running it rather than reasoning about it:

1. **`apply` mutated `ctx`.** `ctx.bentoTranslate = ...` writes an ad-hoc property
   onto a framework-owned Cordis context. That throw happened *before* the
   try/catch and before the settings row registered, so the plugin reported
   `failed` and nothing appeared. The translator is now a local variable passed
   down explicitly. `apply` also no longer lets anything escape.
2. **The stylesheet referenced host tokens from the wrong element.** A custom
   property is substituted on the element that declares it and does not inherit
   *upward*. The host defines `--dsw-alias-*` on `<body>`, so declaring
   `--dsh-bento-card: var(--dsw-alias-bg-layer-1)` on `html` resolved against
   nothing and silently painted transparent. All surface tokens now live on
   `body`.
3. **The tag observer watched an anchor that did not exist yet.** The client half
   activates before the shell renders, so `querySelector('[data-slot="root"]')`
   was null at that moment and the observer was never attached — leaving every
   feature permanently unstyled. It now observes `document.body`.

A fourth, caught by `node --check` before it could ship: a backtick inside a CSS
comment terminated the template literal early.

## Incident: boot failure (2026-11-03)

Installing version 0.1.0 broke application startup with:

```
Error: web boot: 1 entry did not activate
dsh-bento-theme: loading
```

`loading` is the specific signal: the entry's import promise never settled, so
the host half never reached `active` and the web boot audit aborted the whole
startup. The desktop recovery dialog then ran "disable third-party plugins",
which removed this bundle **and** rewrote the profile's `cordis.patch.yml` from
5278 to 1345 bytes, dropping 13 configuration rows (`ui-settings-general`,
`agent-default-model`, nine `llm-pi-ai` models, `web-ui-*` rows, the
`dsh-claude-style` config, `plugin-market`).

Recovery performed:

- Restored `cordis.patch.yml` from the automatic backup, verified byte-identical
  (5278 bytes, 18 rows, both providers, all 9 models).
- Re-enabled the bundles the recovery had disabled.
- Left this bundle **disabled**.

### Corrections made to the bundle

Two manifest divergences from every working third-party theme on this machine
(`dsh-skin`, `dsh-claude-style`, `dsh-cost-meter`):

| Field | Before | After |
|---|---|---|
| `main` | missing | `index.js` |
| `./package.json` export | missing | declared |
| host export | `export function apply` | `export default { apply }` |

Whether `main` is the actual cause is **not proven** — the boot log records the
audit result, not the loader's internal reason, and the entry never reported an
import error. What is established: the fixes remove the divergences, the host
half now imports and exports exactly as the working themes do, and
`verify.mjs` gates installation from here on.

### Regression guard

`node verify.mjs` runs 43 checks before any install and exits non-zero on
failure. Both original failure modes were proved by planting them: a missing
`main` is reported, and a host half that throws on import is reported cleanly
instead of crashing the checker itself.

Three of the twenty-two guard the bundled typefaces, and all three were proved red
before they were trusted: a corrupted base64 blob (gate 20), a dropped code-family
token (gate 21, which would otherwise ship the pairing half-applied), and a declared
face that no token applies (gate 22, 88 KB of payload with nothing rendered).

Two further checks cover the backtick-in-a-CSS-comment hazard. They are proved the
same way — by planting a violation and watching them name the cause. The second
of them reads the *built* `client.js` and asserts every `*_CSS` literal has
balanced braces, because a stray backtick often leaves the bundle as valid
JavaScript while silently truncating the stylesheet. See D16 and L14.

Check 14 (`source: no transition hardcodes a duration`) prevents the reduced-motion
defect from returning. It was proved red against three plants — the original `160ms`
literal, a `0.16s` variant, and a literal inside a CSS template literal in a different
fragment — because a check seen only green is indistinguishable from one that cannot
go red. See D43 and L42.

## Verifying a UI change

The rule is D12, the sequence is `flow.md` §2: probe the DOM, prove the selectors,
render in headless Chrome against the isolated `web` profile, measure every claim
as a number, and only then install. `architecture.md` §8 lists the scripts.

The isolated profile is torn down after every run and restored byte-identical, so
a stale junction or patch row cannot change what a later session is testing.

