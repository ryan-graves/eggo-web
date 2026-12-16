# Liquid Glass (vendored)

Four files from [Liquid Glass UI](https://liquidglass.onemorethink.dev/docs)
([source](https://github.com/bilalgursen/liquid-glass), MIT, see `LICENSE`),
copied unmodified from its shadcn registry on 2026-12-16 (kit version 3.4):

| File | Role |
| --- | --- |
| `engine.ts` | The WebGL2 renderer and springs. No dependencies. |
| `dom-snapshot.ts` | Paints the DOM behind a glass surface into a canvas for the engine to refract. |
| `glass-layer.tsx` | Shared styles and the base glass layer; `glass-lens.tsx` imports from it. |
| `glass-lens.tsx` | `GlassLens`, the travelling lens of a segmented control. |

The library has no npm package; copying files in is how it is installed.

## What Eggo uses

Both are loaded lazily, so the engine stays out of the initial bundle, and both
are off for users who ask for reduced transparency or more contrast
(`src/hooks/usePrefersPlainGlass.ts`).

- `GlassLens`, in `src/components/SegmentedControl` (the Home / All Sets
  toggle and the card-size picker in Customize Home): the selected pill
  travels as a lens.
- `GlassLayer`, in `src/components/HomeSectionsSheet`: a section row becomes
  frosted glass while it is dragged to a new place.

Everything else glass-like in Eggo (header, menus, banner, toasts) is plain CSS
`backdrop-filter` from `src/styles/glass.css`. See DESIGN.md › Materials for why.

## What was left out, and why

- **The packaged components** (`GlassButton`, `GlassTabs`, `GlassSelect`,
  `GlassDialog`, and the rest) are styled with Tailwind v4 utility classes and
  most take their behaviour from `@ui-sdk/core` / `@ui-sdk/react`, which are
  beta. Eggo uses CSS Modules and has neither. `GlassLens` and `GlassLayer` are
  the library's own building blocks for bringing your own markup, and need only
  React.
- **Glass on anything pinned over scrolling content.** The engine redraws the
  DOM behind a surface in JavaScript. On the sticky header that took scrolling
  from 60 fps to about 8 fps in a software-rendered test, where the same
  measurement with CSS `backdrop-filter` held 60 fps. The lens and the dragged
  row are different: they draw only while the selection is changing or the row
  is held.

## Rules

- Don't edit these files. The library's own guidance is to copy verbatim and
  customize through props and CSS; local edits would also make updates a merge.
  They are excluded from ESLint and Prettier for that reason (`eslint.config.mjs`,
  `.prettierignore`), and they are why `tsconfig.json` targets ES2018.
- To update, re-copy the same four files from
  `https://liquidglass.onemorethink.dev/r/liquid-glass.json` (or the GitHub
  repo), then check the view toggle and the Customize Home sheet in both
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
- Before adding another file from the kit, check its imports: anything pulling
  in `@ui-sdk/*` or relying on Tailwind class names needs a dependency
  discussion first.
