---
name: Eggo
description: A monochrome, editorial catalog for a personal Lego collection.
colors:
  page-dark: "#09090b"
  surface-dark: "#18181b"
  surface-dark-raised: "#1f1f23"
  surface-dark-overlay: "#27272a"
  page-light: "#fafafa"
  surface-light: "#ffffff"
  surface-light-raised: "#f4f4f5"
  near-white: "#f4f4f5"
  near-black: "#18181b"
  text-muted-dark: "#a1a1aa"
  text-muted-light: "#52525b"
  text-faint: "#71717a"
  border-dark: "#27272a"
  border-dark-strong: "#3f3f46"
  border-light: "#e4e4e7"
  border-light-strong: "#d4d4d8"
  status-success: "#22c55e"
  status-warning: "#f59e0b"
  status-error: "#ef4444"
  status-info: "#3b82f6"
typography:
  display:
    fontFamily: "Radio Canada Big, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Radio Canada Big, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Radio Canada Big, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Radio Canada Big, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0"
  label:
    fontFamily: "Radio Canada Big, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0"
rounded:
  sm: "0.375rem"
  md: "0.5rem"
  lg: "0.75rem"
  xl: "1rem"
  "2xl": "1.25rem"
  full: "9999px"
spacing:
  "1": "0.25rem"
  "2": "0.5rem"
  "3": "0.75rem"
  "4": "1rem"
  "6": "1.5rem"
  "8": "2rem"
components:
  button-primary:
    backgroundColor: "{colors.near-white}"
    textColor: "{colors.near-black}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.surface-light}"
    textColor: "{colors.near-black}"
  button-secondary:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.near-white}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
  button-ghost:
    textColor: "{colors.near-white}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
  card:
    backgroundColor: "{colors.surface-dark}"
    rounded: "{rounded.md}"
  input:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.near-white}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    height: "40px"
  chip:
    backgroundColor: "{colors.surface-dark-raised}"
    textColor: "{colors.text-muted-dark}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  chip-selected:
    backgroundColor: "{colors.surface-dark-raised}"
    textColor: "{colors.near-white}"
    rounded: "{rounded.full}"
  header:
    backgroundColor: "{colors.surface-dark}"
    rounded: "{rounded.2xl}"
    padding: "12px 16px"
---

# Design System: Eggo

## 1. Overview

**Creative North Star: "The Display Shelf"**

Eggo is a frame around a collection. Like a well-built shelf, the interface lines the
sets up cleanly, holds them at a comfortable distance, and otherwise gets out of the
way. Nothing on screen competes with a set's own photograph; the interface stays neutral
enough that each set image reads like an object on display, with chrome, borders,
controls, and type quiet enough to disappear.

The system runs in a single canonical UI — an editorial monochrome catalog — across
both **light and dark color modes**. The user's color mode preference follows the OS
by default. Components reference the semantic aliases in `theme.css`
(`--surface-primary`, `--text-secondary`, `--interactive-primary`, etc.) so a single
component adapts cleanly across both modes.

The visual treatment: a neutral gray ramp, one typeface (Radio Canada Big) across the
whole interface, no decorative accent color. The only saturated colors are the four
functional status signals (success, warning, error, info), and they appear only on
status badges, never as decoration.

This system explicitly rejects the **generic SaaS dashboard** (no hero-metric blocks, no
gradient accents, no identical icon-card grids), the **childish toy-store** look (no
primary-color overload, no bubbly type), the **spreadsheet tool** (sets are shown as
images, never reduced to table rows), and the **cluttered marketplace** (no ad-dense,
visually noisy listings).

**Key Characteristics:**

- Monochrome neutrals; saturated color is functional only (status signals).
- One typeface, Radio Canada Big: semibold headings, regular body at 14px. Hierarchy from weight + size.
- Flat at rest; depth comes from tonal layering, with shadow reserved for hover.
- Glass only on chrome that floats over the collection (header, filter bar, menus, banner); never on content.
- Tactile, confident controls: solid fills, capsule buttons, clear hover response.
- The set image is always the loudest element on screen.

## 2. Colors

A neutral gray ramp carries the entire interface; the palette has no accent hue.

### Primary

There is no chromatic primary. The "primary" interactive color is a **tonal inversion**:
a near-white surface (`#f4f4f5`) on dark mode, a near-black surface (`#18181b`) on light
mode. Primary actions earn attention through contrast against the monochrome field, not
through hue.

- **Near-White** (`#f4f4f5`): Fill for primary buttons in dark mode; brightest text.
- **Near-Black** (`#18181b`): Fill for primary buttons in light mode; primary text in
  light mode; raised surfaces in dark mode.

### Neutral

The gray ramp does all structural work, backgrounds, surfaces, text, borders.

- **Page Dark** (`#09090b`): The dark-mode page background, the unlit wall.
- **Surface Dark** (`#18181b`) / **Raised** (`#1f1f23`) / **Overlay** (`#27272a`):
  Stepped dark surfaces. Depth is read from these tonal steps, not from shadow.
- **Page Light** (`#fafafa`) / **Surface Light** (`#ffffff`) / **Raised** (`#f4f4f5`):
  The light-mode equivalents.
- **Text Muted** (`#a1a1aa` dark / `#52525b` light): Secondary text, labels.
- **Text Faint** (`#71717a`): Tertiary text, set numbers, timestamps, placeholders.
- **Borders** (`#27272a`/`#3f3f46` dark, `#e4e4e7`/`#d4d4d8` light): Hairline 1px
  dividers and container edges. Borders are always 1px.

### Status (functional only)

- **Success** (`#22c55e`), **Warning** (`#f59e0b`), **Error** (`#ef4444`),
  **Info** (`#3b82f6`): Reserved for status badges and validation feedback. Each is
  paired with a low-opacity tinted background. Never used decoratively.

### Named Rules

**The Monochrome Rule.** The interface has no accent hue. If a color other than the gray
ramp appears, it is a status signal carrying specific meaning, or it is a bug. The legacy
orange (`#f97316`) is not the brand and must not be reintroduced as decoration.

**The Image-Is-The-Color Rule.** Color on screen comes from the set photographs. The UI
stays neutral so those photographs are never out-shouted.

## 3. Typography

**Typeface (everything):** Radio Canada Big (with system-ui, sans-serif fallback)

**Character:** A single, well-tuned humanist sans carries the whole interface. Radio
Canada Big is a variable font (wght 400–700) with an open, even color and a generous
x-height; it stays calm and legible at a compact 14px body, and gains presence at the
larger heading sizes. With one family doing all the work, hierarchy comes from **weight
and size**, not from a serif/sans contrast: headings run at semibold (600) against the
regular (400) body, so a title reads as a title even at a close size. The result still
feels editorial and considered, just quieter and more contemporary than a serif.

### Hierarchy

- **Display** (Radio Canada Big, 600, 1.75rem / 28px, line-height 1.2): Page titles,
  collection names. The largest type on any screen.
- **Headline** (Radio Canada Big, 600, 1.25rem / 20px, line-height 1.3): Section headings.
- **Title** (Radio Canada Big, 600, 1.125rem / 18px, line-height 1.4): Subsection and
  card-group headings.
- **Body** (Radio Canada Big, 400, 0.875rem / 14px, line-height 1.5): Default UI and
  reading text. Cap measured prose at 65–75ch.
- **Label** (Radio Canada Big, 500, 0.8125rem / 13px): Form labels, metadata, button
  text. Medium weight; never uppercased.

Marketing display (the landing hero) pushes the same family to a fluid `clamp()` size
at semibold with tighter tracking; it is the one place type is allowed to get loud.

### How heading typography is actually applied

The canonical heading rules live in `src/styles/theme.css` as plain element selectors
on `h1`–`h6`. They set `font-family: var(--font-heading)` (Radio Canada Big — the same
family as the body), `font-weight: 600`, and a per-level `font-size` and `line-height`.
A plain class selector in any CSS Module (e.g. `.title`) wins on specificity over the
element selector and applies whatever font properties it declares.

The implication for new code:

- **The default expectation is that headings inherit from theme.css.** Don't restate
  the heading font on every CSS Module class — leave `font-family`, `font-weight`,
  `letter-spacing`, and the per-level `font-size` off the class and let the theme
  rule paint them.
- **Only declare a font property on a class when you actually want to deviate** from
  the system scale: an oversized marketing display (the landing `.tagline` /
  `.featureHeading` pattern), or a size override for a cramped container (the
  Header's `.title` declares only `font-size: lg` because Display-scale 28px
  doesn't fit in the header bar — it still inherits the semibold heading weight from `h1`).

### Named Rules

**The Weight-Contrast Rule.** In a one-family system, headings earn their hierarchy from
weight: semibold (600) headings against the regular (400) body. Don't flatten a heading
to regular weight (it loses its rank), and don't reach past semibold for emphasis — size
plus the 600/400 step is the whole ladder.

**The Capped-Measure Rule.** Body copy never runs wider than 75ch. Eggo's content is
short by nature, so a stray full-width paragraph reads as a mistake.

## 4. Elevation

Eggo is **flat at rest**. Depth is communicated almost entirely through tonal layering:
a raised surface is a lighter step on the gray ramp, not a shadowed one. Shadows exist
but are an interaction response, not a resting style.

### Shadow Vocabulary

- **Card hover** (`box-shadow: 0 4px 6px -1px rgb(0 0 0 / 30%), 0 2px 4px -2px rgb(0 0 0 / 30%)`):
  Appears on a set card only on hover, and only on hover-capable devices.
- **Dropdown** (`box-shadow: 0 10px 15px -3px rgb(0 0 0 / 40%), 0 4px 6px -4px rgb(0 0 0 / 40%)`):
  For menus and popovers that genuinely float above the page.
- **Glass** (`--shadow-glass`): A faint top highlight plus a soft, tight drop shadow,
  carried by every glass surface (see Materials below).

### Named Rules

**The Flat-At-Rest Rule.** Surfaces carry no shadow at rest. A shadow is feedback, it
answers a hover or marks something that truly floats (menu, banner). A resting card with
a drop shadow is wrong; raise it with a lighter tonal step instead.

### Materials (Glass)

Eggo has two layers. The **content layer** is the collection: cards, plates, carousels,
detail pages, forms. The **functional layer** is the small amount of chrome that floats
above it: the header, the menus that drop from it, the All Sets filter bar, the public
banner, the action bar on form pages, toasts.
Glass is the material of the functional layer, and only of that layer. It lets set
photographs show through the chrome as soft color instead of being cut off by it, which
is the Display Shelf idea applied to the one place the interface used to cover the sets.

The rules follow Apple's Human Interface Guidelines for Liquid Glass, adapted to the web.

**Where glass goes**

- **Header** — regular glass. Content scrolls beneath it; a scroll-edge fade above the bar
  softens content as it leaves the top of the viewport.
- **Filter bar (All Sets)** — regular glass, pinned under the header so search, filters,
  and sort stay in reach while the list scrolls beneath. Its controls are `--glass-fill`
  capsules; a picker with a filter applied inverts (the primary fill) so it reads at a
  glance. Each picker (`PickerMenu`) opens a thick-glass menu rather than the browser's
  own list, with the keyboard behavior of a native select, type-to-find included. Below 900px the row of pickers collapses to search plus a Filters button that
  opens the sheet, so the pinned bar never wraps to a second line.
- **Menus** (collection selector, status picker, filter bar pickers) and **toasts** — thick glass. These are
  text-heavy, and the HIG asks for a more opaque material where there is a lot of text.
- **Public banner** — regular glass, a floating bar that mirrors the header at the bottom,
  with the header's control height. It stacks below sheets, so an open sheet covers it.
- **Action bar** (edit set, add set, Brickset import) — regular glass. The page's actions
  (Cancel / Save, Back / Import) stay pinned near the bottom while a long form or list
  scrolls beneath, and come to rest under the last field at the end of the page, so the
  bar never covers content. One shared class, `.action-bar` (`src/styles/action-bar.css`),
  used as `<footer class="action-bar glass-regular">`; secondary buttons on it take
  `--glass-fill`, and toasts and Tab-focused fields stop above it.
- **Segmented controls** (the Home / All Sets toggle, a section's card size in Customize
  Home) — a flat pill at rest. While the selection is changing, the pill travels as a clear
  glass lens. This is the HIG's exception for content-layer controls: a segmented control
  may take on glass while it is being operated. Pressing and holding opens the lens under
  the pointer, and it can be dragged to another option. One component, `SegmentedControl`.
- **A row being dragged** (reordering sections in Customize Home) — while it is held, the
  row lifts off the list as frosted glass, and settles back into a flat row when dropped.
  A dragged row is the one thing in a sheet that floats over content. It is frosted and
  tinted with the row's own fill rather than clear, because its text has to stay readable
  over the rows passing beneath it.
- **Primary buttons** — tinted glass: the button's own near-black or near-white fill with a
  lit rim and a soft drop shadow, swelling slightly under the pointer and lighting up where
  it is pressed. This is the HIG's tinted, prominent button, the one control that may be
  glass anywhere, including on a glass bar. Only the body is glass; the label never scales.
- **The switch** — a flat track and knob at rest. While it is pressed, dragged, or crossing
  the track, the knob swells into a clear lens, then settles back into a flat pill. Like
  the segmented control, it is glass only while it is being operated.

**Where glass never goes**

- **The content layer.** Set cards, plates, carousels, detail pages, forms, badges, and
  chips are never blurred glass. Glass there competes with the photographs.
- **On glass.** A control sitting on a glass surface uses a flat translucent fill
  (`--glass-fill`), never a second blurred layer.
- **Sheets and drawers.** They sit over a dimmed page and hold forms; glass adds nothing
  there and costs legibility. (A row lifted out of a sheet's list while it is dragged is
  the exception above.)
- **Clear glass as a resting surface.** The HIG reserves the clear variant for media-rich
  backgrounds with a dimming layer. Eggo has no full-bleed media, so clear glass appears
  only in the moving lens.

**Controls in the content layer.** Buttons, fields, and pickers that sit in content share
glass's shape language without its blur, because nothing scrolls behind them: a
translucent fill (`--control-fill`, `--control-fill-hover`), a hairline rim
(`--control-rim`), and a lit top edge (`--shadow-control`). The same control therefore
looks at home on the page, on a card, and in a sheet. A selected segment on a
control-fill track (a segmented control's pill) takes `--control-raised`,
an opaque step lighter than the track in both modes, so the selection reads as raised. `prefers-contrast: more` swaps the
fill for an opaque surface with a full-strength border.

**Color.** Glass is untinted. The Monochrome Rule holds: the only color in a glass surface
is what the set photographs put there.

**Legibility and accessibility**

- Text placed directly on regular glass uses `--text-primary`. Secondary and tertiary text
  belongs on thick glass or on a `--glass-fill` control.
- In dark mode the backdrop is dimmed as well as blurred, so a white set photo behind the
  header can't wash out light text.
- With `prefers-reduced-transparency: reduce`, `prefers-contrast: more`, or no
  `backdrop-filter` support, every glass token collapses to the plain opaque surface and
  the lens and the dragged row's glass are turned off (the row lifts with a shadow
  instead). `prefers-reduced-motion` makes the lens jump instead of travel.

**Implementation.** The material is a set of themed tokens (`--glass-regular`,
`--glass-thick`, `--glass-rim`, `--glass-fill`, `--glass-backdrop`, `--shadow-glass` in
`theme.css`) applied through three utility classes in `src/styles/glass.css`:
`.glass-regular`, `.glass-thick`, and `.glass-host` (for a surface that has another glass
element hanging off it, like the header and its menu). It is CSS `backdrop-filter`, which
the browser composites off the main thread. The travelling lens, a dragged row, primary
buttons, and the switch use the vendored Liquid Glass engine (`src/components/liquid-glass`,
WebGL2). None of them pictures the page behind it while the page scrolls (the lens and the
row draw only while they move, and tinted buttons and the switch paint only themselves);
that is what makes the engine too costly for anything pinned over scrolling content. Before adding glass to a new surface, check it
against the lists above; if it isn't floating chrome, it isn't glass.

## 5. Components

Components are **tactile and confident**: solid fills, honest borders, and a clear
response to hover and focus. They feel clickable without resorting to decoration.

### Buttons

- **Shape:** Capsule. Every button is fully pill-shaped
  (`border-radius: 9999px`). This is the system's most distinctive component signature.
- **Size:** Default buttons are 40px tall, the same as fields and pickers, so a field and
  the button beside it line up; small buttons are 32px. On phones a default button is 44px.
- **Primary:** Tonal-inversion fill, near-white on dark, near-black on light, with
  inverse text. Padding `8px 16px` (default) or `8px 12px` (small). Its body is tinted
  glass: `<ButtonGlass />` goes in as the button's first child (see Materials). A press
  lights the glass where it lands, which reads strongly on the near-black fill and only
  faintly on the near-white one, where there is little left to brighten. Without the glass
  (reduced transparency, more contrast, no WebGL2) it is the same flat fill, darkening on
  hover and dimming on press.
- **Secondary:** Translucent control fill with a hairline rim, a lit top edge, and primary
  text (`--control-*` tokens; see Materials).
- **Ghost:** Transparent; on hover it takes the control fill.
- **Danger:** Tinted error background with error-colored text; on hover the fill becomes
  solid error and the text flips to inverse.
- **Hover / Focus:** Fast (150ms) color transition. Focus shows a 2px outline in the
  focus-border tone, offset 2px. `:active` drops opacity to 0.7 for instant touch feedback.

### Chips

- **Style:** Pill-shaped (`radius full`), neutral raised-surface background, muted text.
- **State:** Selected chips brighten the text to primary and gain a subtle border. Used
  for status and owner filters.

### Cards (Set Card)

- **Corner Style:** Gently rounded (`radius md`, 8px).
- **Background:** Neutral surface (`surface-primary`) with a 1px primary border.
- **Shadow Strategy:** None at rest. On hover (hover-capable devices only) the border
  brightens one step and the card hover shadow fades in.
- **Hover and press:** On hover the set photo also grows slightly inside its well
  (`--scale-hover`); the card itself never moves, so a grid of cards stays still under
  the pointer. Pressed, the whole card dips (`--scale-press`). Under
  `prefers-reduced-motion` neither scales.
- **Picture:** A photo that isn't loaded yet fades in; one that is already cached shows
  at once. A set with no photo shows the brick mark (`--icon-brick`), never the words
  "No Image" in a card.
- **Structure:** A square (1:1) image well with `12px` inset padding so the set photo
  floats, then a content block: **name** (rendered as `<h3>`, so it picks up the
  Title scale — Radio Canada Big at 18px, semibold, 2-line clamp), set number,
  and a metadata row of status badge and owner tag pushed to the bottom.
- **Internal Padding:** `8px 12px 12px` on the content block.

### Inputs / Fields

- **Style:** A lighter well than the buttons beside it: a bright fill (`--field-fill`), a
  hairline rim, and a soft shadow (`--shadow-field`). Single-line fields, selects, and
  date inputs are capsules, `40px` tall with `16px` side padding; a textarea is a rounded
  rectangle (`radius xl`, 16px). In the page typeface. On mobile, font-size is forced to
  16px to prevent iOS zoom.
- **Selects:** In forms and sheets, a native `<select>` with the system arrow replaced by
  a themed chevron (`.form-select-wrap`); the open list stays the platform's own picker,
  which is the right control on a phone. On floating chrome, use `PickerMenu` instead so
  the open list is glass too.
- **Search (filter bar):** A capsule with a leading magnifier.
- **Focus:** The app's 2px focus ring (`--border-focus`), drawn over the rim, and the fill
  brightens (`--field-fill-focus`). Never a 1px rim that only changes color: on 1x and
  fractionally scaled displays the browser snaps a 1px border's straight edges to whole
  pixels but not its curves, so a high-contrast hairline looks thicker at the corners.
- **Error:** Error-colored helper text on a tinted error background block.
- **Checkboxes and radios:** Drawn from the control tokens, never the native
  `accent-color` (it leaks the OS hue). Unchecked is a control-fill box with a hairline
  rim; checked inverts to the primary fill with an inverse check or dot. They sit in a
  `.form-check-row` label that highlights on hover and is 44px tall on phones.
- **Switch:** the `Switch` component, a `role="switch"` button with a 55 × 24 track and a
  pill knob. Off is a control-fill track with a light knob that stays visible in dark mode;
  on inverts the track to the primary fill. It can be pressed, dragged, or flicked, and the
  knob crosses as a glass lens (see Materials). While a change is being saved (`busy`) it
  holds the position just chosen, breathes, and ignores presses; if the save fails it drops
  back. Without the glass it is a plain CSS switch with the same boxes.

### Menus

- Every menu that drops from a control (filter pickers, the header's collection menu, the
  status menu) is the same object: a thick-glass panel (`radius xl`) that scales in from
  its trigger, holding rounded-rectangle rows (`radius lg`), not capsules.
- Hover and keyboard focus share one highlight (`--glass-fill`). The current choice is
  marked by medium weight and a trailing check, never by the highlight, so the two can't
  be confused.
- A trigger's chevron turns over while its menu is open, and clicking the trigger again
  closes it.
- Shared classes: `.menu-panel`, `.menu-item`, `.menu-check`, `.menu-separator` in
  `src/styles/menu.css`.

### Loading

- A page with nothing to show yet uses the shared spinner in a centered block
  (`.page-loading`, `.spinner`), never bare "Loading…" text. The spinner is a comet: an
  arc that fades out behind a rounded head, on a faint track, turning with a little give.
  Under `prefers-reduced-motion` it breathes instead of turning.
- Where the layout is known ahead of the data (browse views, the public collection page),
  use skeletons that match the loaded layout box for box, so nothing shifts when content
  arrives. Blocks (`.skeleton-block`) are still fills. The motion is one soft, slanted band
  of light that crosses the whole loading region in a single sweep (`.skeleton-sheen` on
  the region), then rests before the next: light passing over the page, not each block
  flickering on its own. It holds still under `prefers-reduced-motion`.
- Loading hands over to content with a dissolve, never a cut and never a blink through an
  empty page: the two are mixed in place, so the header and anything else they share stays
  solid while each placeholder turns into the thing it stood for. A piece that still isn't
  there keeps its placeholder: a card's picture block stays until that picture has loaded,
  then the two trade places with a fade. Nothing moves, and nothing arrives in a stagger.
- A page that reopens scrolled down (a reload, a tab the phone put away) loads as a
  skeleton of the page where it was left, with the filter bar already pinned, and the
  content replaces it there. It never loads at the top and jumps down.

### Page States

- A page that has only a message (not found, something went wrong) uses `.page-message`:
  the Eggo mark, a title, one sentence, and at most two buttons, centered. The primary
  button is the way forward ("Go to Eggo", "Try again").
- Never leave a framework default page in place; it is the one screen guaranteed to be
  off-system.

### Page Transitions

- Moving between pages is a quick fade-through: the old page fades out as the new one
  fades in, with no slide. Pinned glass (the header, the filter bar, a form's action bar)
  does not fade with the page: it holds steady, blur and all, while its contents
  cross-fade, and a bar the next page doesn't have fades away as one piece. Glass must
  never go clear or lose its blur mid-transition.
- Nothing travels between pages. Opening a set does not fly its photo or name from the
  card to the set page: several things moving on different paths over a cross-fade reads
  as noise. The set page simply fades in with the photo already showing (the one the
  card had loaded), which is what makes the two feel connected.
- Switching between Home and All Sets is a change of view, not of page, so it dissolves:
  one view turns into the other in place while the header and toolbar stay solid, and the
  toggle's lens travels as usual. No skeleton flashes in between; one appears only if the
  other view is slow to arrive.
- Changing the color mode is never a cut, and it is one of the two changes in Eggo that
  get a flourish, because it changes everything on the screen. The control
  answers first (its lens travels to the new choice), then the page leans in towards it
  and a ring of color opens from under it across the screen, bending the page as it
  passes, with the other theme behind it. It lasts about a second and a half and gives way
  to any press, scroll or key. Where that can't play, the two themes cross-fade. Nothing
  on the page animates its own colors meanwhile.
- Adding a set is the other. When the set is saved, the same ring opens from the Add Set
  button and the collection is behind it with the new set in place: the one moment in
  Eggo that is worth a small celebration. Where it can't play, the page goes back with
  the ordinary fade. No other navigation gets it; ordinary navigation just navigates.
- A transition never makes a navigation wait: if the next page isn't ready in a moment,
  it swaps without one. `prefers-reduced-motion` swaps without one always.

### Navigation (Header)

- A floating, fully-contained bar: it sticks a small margin below the viewport top,
  is made of regular glass with a 1px rim (see Materials), and is heavily rounded
  (`radius 2xl`, 20px) so it reads as a discrete object, not an edge-to-edge chrome strip.
- The "Eggo" wordmark and page title both render in Radio Canada Big at the semibold
  heading weight (the system default). The page title is sized one step down from
  Display scale to fit the header bar, and truncates with an ellipsis when too long.
- The back button and right-side actions are 40px neutral icon buttons with a flat
  translucent fill; controls on glass are never glass themselves.

### Modals (Drawer)

- All modals and sheets are Vaul drawers sharing one set of `modal-*` classes. They
  slide in with the `cubic-bezier(0.32, 0.72, 0, 1)` "vaul" easing and carry a drag
  handle. They stay mounted, hidden by an `open` prop, rather than unmounting on close.

## 6. Do's and Don'ts

### Do:

- **Do** keep the system monochrome. Structure with the gray ramp; let set photographs
  supply the only real color.
- **Do** set every heading in Radio Canada Big at semibold (600); let the body stay at
  regular (400) so the weight step does the ranking.
- **Do** keep surfaces flat at rest and convey depth with a lighter tonal step.
- **Do** use glass for chrome that floats over the collection, so the sets show through it.
- **Do** make buttons fully capsule-shaped (`border-radius: 9999px`).
- **Do** keep all borders at 1px hairlines.
- **Do** reserve the four status colors for status badges and validation only.

### Don't:

- **Don't** introduce a decorative accent hue. Saturated color is reserved for the
  four functional status signals; everything else is the gray ramp.
- **Don't** build a **generic SaaS dashboard**: no hero-metric blocks, no gradient text
  or gradient accents, no identical icon-card grids.
- **Don't** make it a **childish toy-store**: no primary-color overload, no bubbly or
  rounded display fonts, no cartoon styling.
- **Don't** turn the collection into a **spreadsheet**: sets are shown as images in
  cards, never collapsed into cold table rows.
- **Don't** let a screen become a **cluttered marketplace**: no dense, noisy, ad-style
  listings competing for attention.
- **Don't** put a drop shadow on a resting surface. A shadow is hover feedback or it
  marks something that truly floats.
- **Don't** put glass in the content layer, stack glass on glass, or tint it. Glass is for
  floating chrome, and its only color is the collection showing through.
- **Don't** use a colored side-stripe (`border-left`/`border-right` > 1px) on cards,
  list items, or alerts.
- **Don't** flatten headings to regular weight or reach past semibold for emphasis. The
  600/400 weight step plus size is the whole hierarchy; a third weight muddies it.
- **Don't** reintroduce a second typeface (no serif display, no separate body sans). One
  family, Radio Canada Big, carries the entire interface.
