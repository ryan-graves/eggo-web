# Liquid Glass (vendored)

Files from [Liquid Glass UI](https://liquidglass.onemorethink.dev/docs)
([source](https://github.com/bilalgursen/liquid-glass), MIT, see `LICENSE`),
copied unmodified from its shadcn registry on 2026-12-16 (kit version 3.4).
From the `liquid-glass` item:

| File | Role |
| --- | --- |
| `engine.ts` | The WebGL2 renderer and springs. No dependencies. |
| `dom-snapshot.ts` | Paints the DOM behind a glass surface into a canvas for the engine to refract. |
| `glass-layer.tsx` | Shared styles and the base glass layer; `glass-lens.tsx` imports from it. |
| `glass-lens.tsx` | `GlassLens`, the travelling lens of a segmented control. |

From the `switch` item, kept at the path the kit gives them (`controls/glass/`),
because `runtime.ts` imports `../../engine`:

| File | Role |
| --- | --- |
| `controls/glass/runtime.ts` | A second, smaller WebGL2 renderer for the kit's canvas controls: one lens over two painted layers. |
| `controls/glass/useGlassCanvas.ts` | The hook that registers a canvas with it; loads the runtime lazily. |
| `controls/glass/physics.ts` | Springs and the knob-to-lens morph. |
| `controls/glass/draw.ts` | Canvas helpers for the track beneath the lens. |
| `controls/glass/tokens.ts` | The kit's own colors. Eggo passes its own instead. |

From the `sweep` item (copied 2026-12-18; it imports the same `engine.ts` and
`dom-snapshot.ts`, which were byte-identical to the copies above):

| File | Role |
| --- | --- |
| `glass-sweep.ts` | `sweepPage`, `sweepFrom`, `warmSweep`: a page that turns behind a wave of colour. A function, not a component; a view transition plus WebGL2. |
| `glass-gather.ts` | The lean: the page drawn a little towards where the wave leaves from. |
| `glass-wave-model.ts` | The wave's shape and timing. |
| `glass-wave-renderer.ts` | The WebGL2 renderer the wave is drawn with. |

The kit's `Switch.tsx` and `shared.ts` were not copied: see below.

The library has no npm package; copying files in is how it is installed.

## What Eggo uses

All are loaded lazily, so the engine stays out of the initial bundle, and all
are off for users who ask for reduced transparency or more contrast
(`src/hooks/usePrefersPlainGlass.ts`).

- `GlassLens`, in `src/components/SegmentedControl` (the Home / All Sets
  toggle and the card-size picker in Customize Home): the selected pill
  travels as a lens.
- `GlassLayer`, in `src/components/HomeSectionsSheet`: a section row becomes
  frosted glass while it is dragged to a new place.
- `GlassLayer` with `material="tinted"`, in `src/components/ButtonGlass`: the
  body of every primary button. It is what the kit's `GlassButton` is made of.
- The `controls/glass` renderer, in `src/components/Switch` (`SwitchGlass`):
  the knob that swells into a lens. The geometry, springs, drag and flick
  follow the kit's `Switch.tsx`; the button, its ARIA, its colors and its
  "saving" state are Eggo's.

- `sweepPage`, through `src/lib/pageSweep.ts`: the turn of the page when the
  color mode changes in Settings and when the Home / All Sets toggle is used,
  opening as a ring from the control with the kit's own palette. The kit's
  guidance is that a sweep is for a step that changes everything on the
  screen, not for every link and tab; Eggo keeps it to those two controls and
  skips it on software-drawn WebGL.

Everything else glass-like in Eggo (header, menus, banner, toasts) is plain CSS
`backdrop-filter` from `src/styles/glass.css`. See DESIGN.md › Materials for why.

## What was left out, and why

- **The packaged components** (`GlassButton`, `GlassTabs`, `GlassSelect`,
  `GlassDialog`, and the rest) are styled with Tailwind v4 utility classes and
  most take their behaviour from `@ui-sdk/core` / `@ui-sdk/react`, which are
  beta. Eggo uses CSS Modules and has neither. `GlassLens` and `GlassLayer` are
  the library's own building blocks for bringing your own markup, and need only
  React. That includes the kit's `Switch.tsx`: it takes its role, keyboard
  handling and form input from `@ui-sdk/react/switch` and its layout from
  Tailwind classes, so Eggo's `Switch` is its own native `role="switch"` button
  around the same canvas code.
- **Glass on anything pinned over scrolling content.** The engine redraws the
  DOM behind a surface in JavaScript. On the sticky header that took scrolling
  from 60 fps to about 8 fps in a software-rendered test, where the same
  measurement with CSS `backdrop-filter` held 60 fps. The lens and the dragged
  row are different: they draw only while the selection is changing or the row
  is held. Tinted buttons and the switch never picture the page at all: they
  paint only themselves.

## Rules

- Don't edit these files. The library's own guidance is to copy verbatim and
  customize through props and CSS; local edits would also make updates a merge.
  They are excluded from ESLint and Prettier for that reason (`eslint.config.mjs`,
  `.prettierignore`), and they are why `tsconfig.json` targets ES2018.
- To update, re-copy the same files from
  `https://liquidglass.onemorethink.dev/r/liquid-glass.json`,
  `https://liquidglass.onemorethink.dev/r/switch.json` and
  `https://liquidglass.onemorethink.dev/r/sweep.json` (or the GitHub repo;
  the engine in all three must be the same version), then change the color
  mode in Settings each way, switch between Home and All Sets, and check a
  primary button (hover, press, hold and drag, a disabled one) and the switch
  in Collection
  Settings (click, drag, flick, Space, a click on its label) in both color
  modes. Then check the view toggle and the Customize Home sheet in both
  color modes: click, press and hold, drag, arrow keys, and with reduced
  motion on. After each, the lens should land exactly on the real pill, with
  nothing shifting when it hands back. In the sheet, also drag a row by its
  handle and with the keyboard (Space, arrows, Space): it should stay under
  the pointer, lift as frosted glass, and settle back into a flat row.
- The lens's container (`data-glass-host`) must have no border. The lens
  measures the options from the container's border edge but its canvas is
  positioned from the padding edge, so a 1px border draws the landed lens 1px
  down and right of the real highlight, which then snaps back when the lens
  hands over. Draw a rim on a pseudo-element instead, and keep the highlight
  itself a flat fill (no border or shadow): the lens lands as a flat pill, and
  anything extra pops in at the handover.
- The lens takes the color it sits on from the nearest ancestor that paints a
  background, and ignores its alpha. That ancestor must be opaque: over a
  translucent fill (`rgb(0 0 0 / 4%)`) the travelling lens is solid black.
- `GlassLayer` scales its host as it swells (the CSS `scale` property). Don't
  put it on an element a drag library measures: dnd-kit shifts a sortable item
  that changes size mid-drag. In the sheet the `li` is the slot that moves and
  the row inside it is the glass host.
- `GlassLayer` swells on a press, and only hears presses on its host. Glass
  that is switched on after the press began (a drag that starts on a handle,
  or from the keyboard) is told with a non-bubbling `pointerdown` on the host,
  and a `pointerup` when it ends.
- A dragged row's glass is frosted (`blur`) and tinted with the row's own
  fill: clear glass over other rows makes its text unreadable, and a tint in
  the row's color hands back to the flat row without a jump.
- A glass host must not contain text. `GlassLayer` scales its host every frame
  of a swell, and the browser re-snaps scaled text to the pixel grid each time,
  so a label inside the host jitters up and down a pixel. `ButtonGlass` gives
  the glass a host of its own behind the label (`.btn-glass` in `button.css`)
  and points `trigger` at the button, so hover and press on the whole button
  still drive it. The engine asks the host, not the trigger, whether it is
  disabled, so `ButtonGlass` mirrors the button's state onto it as
  `aria-disabled`.
- Tinted glass reads its color from the host's CSS background when it first
  draws and when the host changes, not on hover. Keep that background constant
  (no `:hover` color on `.btn-glass`). The light of a press brightens that
  color and keeps pure black black and pure white white, so it shows well on
  the light theme's near-black buttons and barely on the dark theme's
  near-white ones.
- The `controls/glass` runtime takes the knob's colors as hex and reads what is
  behind the control from `--glass-surface` on the canvas, which must also be a
  hex. `SwitchGlass` resolves Eggo's tokens for it and composites the
  backgrounds behind the switch; it reads them again when the theme changes.
  The switch must not have a CSS border (its rim is a `::before`), for the same
  reason as the lens's container above.
- Before adding another file from the kit, check its imports: anything pulling
  in `@ui-sdk/*` or relying on Tailwind class names needs a dependency
  discussion first.
