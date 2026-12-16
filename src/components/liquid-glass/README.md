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

Only `GlassLens`, in `src/components/ViewToggle`, loaded lazily so the engine
stays out of the initial bundle. Everything else glass-like in Eggo (header,
menus, banner, toasts) is plain CSS `backdrop-filter` from `src/styles/glass.css`.
See DESIGN.md › Materials for why.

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
  measurement with CSS `backdrop-filter` held 60 fps. The lens is different: it
  scrolls with the page and draws only while the selection is changing.

## Rules

- Don't edit these files. The library's own guidance is to copy verbatim and
  customize through props and CSS; local edits would also make updates a merge.
  They are excluded from ESLint and Prettier for that reason (`eslint.config.mjs`,
  `.prettierignore`), and they are why `tsconfig.json` targets ES2018.
- To update, re-copy the same four files from
  `https://liquidglass.onemorethink.dev/r/liquid-glass.json` (or the GitHub
  repo), then check the view toggle in both color modes: a quick click, a slow
  click (press, wait, release), arrow keys, and with reduced motion on.
- `GlassLens` also opens glass under a held press and lets the lens be dragged.
  `ViewToggle` turns that off by ending the press as it starts (a `pointerup`
  on `window`, which is where the lens listens for the release). If an update
  changes how the lens tracks a press, a slow click will start growing glass
  out of the pointer again instead of travelling.
- The lens's container (`data-glass-host`) must have no border. The lens
  measures the options from the container's border edge but its canvas is
  positioned from the padding edge, so a 1px border draws the landed lens 1px
  down and right of the real highlight, which then snaps back when the lens
  hands over. Draw a rim on a pseudo-element instead, and keep the highlight
  itself a flat fill (no border or shadow): the lens lands as a flat pill, and
  anything extra pops in at the handover.
- Before adding another file from the kit, check its imports: anything pulling
  in `@ui-sdk/*` or relying on Tailwind class names needs a dependency
  discussion first.
