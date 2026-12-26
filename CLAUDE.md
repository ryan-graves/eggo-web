# Eggo - Lego Inventory Management

## Project Overview

Eggo is a web application for tracking Lego set collections. Built with Next.js and Supabase, it supports real-time sync and will eventually have an iOS companion app.

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript (strict mode)
- **UI Library**: React 19
- **Styling**: CSS Modules + CSS Custom Properties (no Tailwind)
- **Animations**: View Transitions API (native; page-to-page transitions and the add-set form, see [Page transitions](#page-transitions))
- **Notifications**: Sonner (toast notifications)
- **Analytics**: PostHog (`posthog-js`, production deploy only — see [Analytics](#analytics-posthog))
- **Database**: Supabase Postgres (with RLS)
- **Authentication**: Supabase Auth (Google OAuth, PKCE flow)
- **Storage**: Supabase Storage (processed set images)
- **Testing**: Jest (unit), Playwright (E2E)
- **Components**: Storybook for isolated development
- **Deployment**: Netlify

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── (auth)/            # Auth routes (login)
│   ├── (app)/             # Protected app routes
│   ├── api/               # API routes (Brickset proxy + collection import, background removal)
│   ├── share/             # Public collection sharing routes
│   ├── layout.tsx
│   └── globals.css
├── components/            # React components
│   └── [Component]/
│       ├── Component.tsx
│       ├── Component.module.css
│       ├── Component.test.tsx
│       └── Component.stories.tsx
│   └── liquid-glass/      # Vendored Liquid Glass engine (segmented-control lens, dragged-row glass, primary buttons, the switch) — don't edit; see its README
├── hooks/                 # Custom React hooks
├── lib/
│   ├── supabase/          # Supabase client, auth, data access, admin
│   ├── image/             # Image processing (background removal)
│   ├── import/            # Bulk import flows (Brickset collection import)
│   └── providers/         # External data providers (Brickset/Rebrickable)
├── styles/
│   ├── tokens.css         # Design tokens — Layer 1 primitives + Layer 2 aliases
│   ├── theme.css          # Themed semantic variables (Layer 2)
│   ├── glass.css          # Glass material utilities for floating chrome
│   ├── menu.css           # Shared menu panel and rows
│   ├── action-bar.css     # Pinned glass action bar for form pages
│   └── loading.css        # Spinner, skeletons, page-loading block, and full-page messages (404, errors)
└── types/                 # TypeScript type definitions

supabase/
└── migrations/            # SQL migrations (schema, RLS, realtime, storage)

scripts/                       # Top-level scripts (sibling of src/)
├── code-review.sh             # Code review helper script
├── lib/trim-transparent.mjs   # Script-side mirror of src/lib/image/trimTransparent.ts
├── recrop-processed-images.mjs # Re-crop existing cutouts in Storage (no rembg calls)
├── refresh-all-images.mjs     # Batch re-fetch metadata + re-process images
└── verify-supabase-schema.mjs # Sanity-check tables, RLS, helpers
```

## Development Commands

```bash
npm run dev          # Start dev server
npm run build        # Production build
npm run lint         # Run ESLint
npm run lint:css     # Run stylelint (token discipline + CSS conventions)
npm run format       # Format with Prettier
npm run typecheck    # TypeScript type checking
npm run test         # Run Jest tests
npm run test:watch   # Jest in watch mode
npm run e2e          # Run Playwright tests
npm run storybook    # Start Storybook
```

## Local Dev Login (UI verification without Google OAuth)

The app's auth is client-side (Supabase session in `localStorage`, guarded by
`ProtectedRoute`), so every real view is behind Google sign-in. For local
verification (design reviews, screenshots, browser automation) there is a
localhost-only backdoor that signs in as a disposable **test account** which
mirrors a real one.

Setup (one time):

1. Apply migration `supabase/migrations/0008_add_seed_flag_to_collections.sql`
   (adds `collections.is_seed_data`).
2. Set the dev-login vars in `.env.local` (see `.env.local.example`):
   `DEV_LOGIN_ENABLED`, `NEXT_PUBLIC_DEV_LOGIN_ENABLED`, `DEV_LOGIN_SOURCE_EMAIL`
   (account to clone from), `DEV_LOGIN_EMAIL` / `DEV_LOGIN_PASSWORD` (the test
   account).
3. `node scripts/seed-test-account.mjs` — creates the test user (flagged
   `app_metadata.seed = true`) and clones the source account's collections + sets
   into it (flagged `is_seed_data = true`; idempotent, re-run to reset to a clean
   mirror). Set rows reference public Storage image URLs, so no files are copied.
4. Visit `http://localhost:3000/dev-login` — mints a session for the test
   account and redirects to `/home`. Browser automation can hit this URL to
   become authenticated in one navigation.

The test account is fully independent: add/edit/delete sets and tweak
collection/sharing settings there without touching the real account. Remove it
entirely with `node scripts/teardown-test-account.mjs`.

**Safety:** the seed/teardown scripts and `/api/dev/login` all require the
`app_metadata.seed` flag and only delete `is_seed_data` collections, so a
misconfigured `DEV_LOGIN_EMAIL` pointing at a real account can't be
password-reset, wiped, or impersonated.

**Never set the `DEV_LOGIN_*` vars in Netlify/production.** `/dev-login` and
`/api/dev/login` are hard-gated to `NODE_ENV !== 'production'` + localhost and
are permanently 404 in prod, but keeping the flags out of prod env is the first
line of defense.

## Code Style Guidelines

### TypeScript

- Use strict mode (`strict: true` in tsconfig)
- Prefer `interface` over `type` for object shapes
- Export types from dedicated type files, not inline
- Use explicit return types for functions

### CSS & Design System

- Use CSS Modules for component styles
- Use semantic CSS variables from `theme.css` (e.g., `var(--text-primary)`)
- Never use hard-coded colors - always reference tokens or semantic variables
- Keep specificity low - prefer class selectors
- Use design tokens from `tokens.css` (Layer 1 primitives) and `theme.css` (Layer 2 semantic aliases). Token discipline is enforced by stylelint (`npm run lint:css`) and runs automatically on pre-commit.
- **Three-layer token architecture:**
  - Layer 1 (primitives): Raw values in `tokens.css` (e.g., `--color-gray-500`, `--space-4`)
  - Layer 2 (semantic aliases): Project-level references in `tokens.css` and `theme.css` (e.g., `--text-primary`, `--surface-background`)
  - Layer 3 (components): CSS Modules that consume Layer 2 aliases for themed values. Scale tokens (`--space-*`, `--font-size-*`, `--radius-*`, etc.) may be used directly since they don't change with theme.
- **Token rules — no hardcoded raw values in components:**
  - Colors: use Layer 2 semantic tokens (`--text-*`, `--surface-*`, `--border-*`, `--interactive-*`, `--status-*`) — never use hex/rgb directly
  - Spacing: use `--space-*` scale tokens for padding, margin, gap
  - Typography: use `--font-size-*`, `--font-weight-*`, `--line-height-*`, `--letter-spacing-*` scale tokens
  - Border radius: use `--radius-*` scale tokens
  - Shadows: use `--shadow-*` tokens
  - Z-index: use `--z-*` tokens
  - Opacity: use `--opacity-*` tokens
  - Motion: use `--duration-*`, `--transition-*`, `--ease-*` tokens
  - Sizing: use `--size-*`, `--layout-*`, `--max-width-*`, `--min-width-*` tokens
- **Stylelint**: `npm run lint:css` enforces the token rules above plus CSS error-checking (duplicate properties, empty blocks, etc.). Config in `.stylelintrc.json`. Token-definition files (`tokens.css`, `theme.css`) are exempted from token-discipline rules. Use `/* stylelint-disable-next-line <rule> -- reason */` for legitimate exceptions.
- **Glass**: the header, the menus that drop from it, the All Sets filter bar, the public banner, the form pages' action bar (`<footer class="action-bar glass-regular">`, `src/styles/action-bar.css`: sticky to the bottom, resting under the last field at the end of the page), and toasts are glass (`.glass-host`, `.glass-thick`, `.glass-regular` in `src/styles/glass.css`, themed by the `--glass-*` tokens in `theme.css`). It is for chrome that floats over content only: never cards, forms, or anything else in the content layer, never glass on glass (controls on a glass surface use `--glass-fill`), and text directly on regular glass uses `--text-primary`. The tokens fall back to opaque surfaces for `prefers-reduced-transparency`, `prefers-contrast: more`, and browsers without `backdrop-filter`, so components don't add their own fallbacks. An element with `backdrop-filter` stops its descendants from blurring the page behind it, which is why the header uses `.glass-host` (material on a pseudo-element) and its menu can still blur. Full rules: DESIGN.md › Materials.
- **Controls**: buttons, fields, and pickers in the content layer use the `--control-fill`, `--control-fill-hover`, `--control-rim`, and `--shadow-control` tokens (`theme.css`): glass's translucent fill and lit edge without the blur. `--control-raised` is the opaque, lighter step for a selected segment on a control-fill track (`--control-raised-on-fill` when that track itself sits on a filled row), and `--control-knob` the switch knob. Text fields are the exception to the fill: they use `--field-fill`, `--field-fill-focus`, and `--shadow-field` (a brighter well with a hairline rim), and show focus as the 2px `--border-focus` outline at `outline-offset: -1px`, never as a 1px border colour change (it renders unevenly around corners on 1x and fractionally scaled screens). Use the shared classes before writing a bespoke control: `button.css` (`.btn-*`), `form.css` (fields, chips, `.form-check-row` with `.form-check` / `.form-radio`), the `Switch` component for an on/off setting, `menu.css` (`.menu-panel`, `.menu-item`, `.menu-check` for any menu that drops from a control; pair the panel with `.glass-thick`), and `loading.css` (`.page-loading`, `.spinner` (a comet arc; one on a filled control sets `--spinner-color` and `--spinner-track`), the skeleton classes below, and `.page-message` for a full-page message such as `not-found.tsx` and `error.tsx`; `global-error.tsx` replaces the root layout, so it imports `globals.css` itself and uses the plain classes with no providers or `ButtonGlass`). A native `<select>` goes in a `.form-select-wrap` to get the themed chevron. A `<button>` menu row is a rounded rectangle because `.menu-item` opts out of the global capsule rule. Icons drawn in CSS use the `--icon-*` mask tokens in `tokens.css` with a themed `background-color`.
- **Skeletons**: a placeholder is a `.skeleton-block` (a still fill; `loading.css`), and the motion is `.skeleton-sheen` on the region the blocks sit in: one slanted band of light, the region's `::after`, moved with a transform and blended with `overlay`. Blocks never animate on their own: the old per-block shimmer repainted every block on every frame (about 480 paints in four seconds on Home) and never lined up between blocks. The band also lights the surface the region paints (the page background by default, `--skeleton-surface` otherwise), so put the class either on a run that spans the content column and touches its neighbours (the browse skeletons; `ToolbarSkeleton` reaches over the toolbar's margin for this) or on a block that stands alone (`SetHeroImage`, the add-set lookup). A region in the middle of bare page shows up as a lit rectangle. Regions that share a left edge sweep in step. Still under `prefers-reduced-motion`. A skeleton hands over to its content with a dissolve, not a cut (`useSkeletonHandoff`, see [Page transitions](#page-transitions)), which only reads as one thing settling if the skeleton has the page's real shape: the first Home skeleton of a visit is drawn before the collection is known, so `CollectionHome` remembers the sections it drew and how many sets each held (`src/lib/homeSkeletonMemory.ts`, localStorage, display styles and counts only) and the browse layout's skeleton mirrors that. `SetImage` keeps the skeleton's picture block under a picture until it has loaded, so each card's placeholder lasts exactly as long as its picture is missing. A page that reopens scrolled down (a reload, a discarded tab) gets a skeleton of the page at that position, not of its top: the saved position is known before the content is (`useSavedScrollPosition`), so `BrowseSkeleton` takes it as `scrollTop`, scrolls itself there before it is painted (`useSkeletonScroll`), and the content replaces it in place. For that the All Sets skeleton pins its filter bar like the real one and draws only the rows around the screen, placed from what `SetList` measured when the page was left (`src/lib/gridRowMemory.ts`, sessionStorage, written on `pagehide` and when the tab is hidden): a row is a text line shorter when none of its names wrap, so rows can't be placed by counting from the top. `.skeleton-sheen` clips with `overflow: clip` so a pinned bar inside it still sticks to the page, and a scrolled region starts its band at the top of the screen (`--skeleton-sheen-top`).
- **Liquid Glass (vendored)**: `src/components/liquid-glass/` holds unmodified files from [Liquid Glass UI](https://liquidglass.onemorethink.dev/docs): the engine with `GlassLens` and `GlassLayer`, in `controls/glass/` the canvas renderer its switch draws with, and the Sweep (`glass-sweep.ts` and the three files it draws with), which turns the page when the color mode changes and when a set has been added (see [Page transitions](#page-transitions)). Four controls use the engine, all lazy-loaded, WebGL2, and off for `prefers-reduced-transparency` / `prefers-contrast: more` (`usePrefersPlainGlass`): the travelling lens in `SegmentedControl` (`GlassLens`; `ViewToggle` and the card-size picker in Customize Home are both `SegmentedControl`s, falling back to a plain pill), the frosted glass a Customize Home row becomes while it is dragged (`GlassLayer`, falling back to a shadow), primary buttons (`ButtonGlass`, a tinted `GlassLayer`: every `.btn-primary` takes `<ButtonGlass />` as its first child, falling back to the flat fill), and `Switch` (our own `role="switch"` button with the kit's knob-and-lens canvas over it, falling back to a CSS switch with the same boxes). Rules the engine imposes: (1) the control's track must not have a CSS border (its rim is a `::after`) and the pill must stay a flat fill, because the lens is positioned from the track's padding edge and lands as a flat pill, so a border on either shows up as a jump at the handover; (2) the nearest ancestor with a background must be opaque, because the lens takes the color it sits on from it and ignores alpha (a translucent `--control-fill` row turns the lens solid black or white; the sheet's rows use `--surface-secondary`), and a control on such a filled row sets `--segmented-pill: var(--control-raised-on-fill)` so the pill stays lighter than its track in dark mode; (3) `GlassLayer` scales its host as it swells, so its host must not be the element a drag library measures (the sortable `li` is a slot and the row inside it is the glass host), and since it only hears presses on its host, the row dispatches a non-bubbling `pointerdown`/`pointerup` to it when a drag starts and ends; (4) for the same reason a glass host must not contain text that should stay sharp: text scaled frame by frame is re-snapped to the pixel grid and jitters, so `ButtonGlass` renders its own host (`.btn-glass`, behind the label, with `trigger=".btn-primary"`) and the label never scales; (5) the switch's canvas takes colors as resolved values and the surface behind it as a hex, so `SwitchGlass` reads them from custom properties on the button and composites the ancestors' backgrounds, and the switch's rim is a `::before` rather than a border for the same reason as (1). (6) the lens keeps the colors it read when it last came to rest, so `SegmentedControl` keys it on `useAppliedTheme()` (the `data-theme` on `<html>`) and it starts over when the theme changes; without that it drew the old theme's label color on the new theme's pill until it next stopped. Jest replaces `ButtonGlass` and `SwitchGlass` with nothing (`jest.setup.ts`), so tests exercise the plain controls. The folder is excluded from ESLint and Prettier. Don't use the engine for surfaces pinned over scrolling content (it redraws the DOM in JS and wrecks scroll performance), and don't pull in the kit's packaged components without discussion: they need Tailwind v4 and the beta `@ui-sdk/*` packages.
- **Stylelint blind spot — string-encoded values**: stylelint parses CSS declarations and can't see colors embedded inside string-encoded data URIs (e.g., `stroke='%23737373'` inside `background-image: url("data:image/svg+xml,...")`). For SVG icons that need to follow theme, use `mask-image` plus `background-color: var(--text-*)` so the color comes from a theme-aware token instead of being baked into the SVG.

### Components

- One component per file
- Co-locate styles, tests, and stories with the component
- Use named exports (not default)
- Props interfaces should be named `[Component]Props`

### Testing

- Unit tests go next to the component: `Component.test.tsx`
- E2E tests go in `/e2e` directory
- Write tests for business logic and user interactions
- Don't test implementation details

## Versioning

Version is managed automatically. A GitHub Action bumps `package.json` version on every merge to `main` based on commit message prefixes:

- `feat:` → **minor** bump (0.11.2 → 0.12.0)
- `fix:` → **patch** bump (0.11.2 → 0.11.3)
- any `<type>!:` (e.g., `feat!:`, `fix!:`, `refactor!:`) or `BREAKING CHANGE` → **major** bump (0.11.2 → 1.0.0)
- Anything else (`chore:`, `docs:`, `refactor:`, `deps:`) → no bump

Major version bumps should only happen for changes that break backwards compatibility — e.g., a completely new data model, removing/renaming public API routes, or changes that would break the iOS companion app. Most work on this project will be `feat:` or `fix:`.

The version is injected at build time via `next.config.ts` and displayed in Settings > About. Never update the version in `package.json` manually.

### Commit message format

Use [Conventional Commits](https://www.conventionalcommits.org/) prefixes:

```
feat: add new lego set search        # new feature → minor bump
fix: correct sort order for themes   # bug fix → patch bump
feat!: redesign data model           # breaking change → major bump
chore: update dependencies           # maintenance → no bump
docs: update API documentation       # documentation → no bump
refactor: simplify auth flow         # refactoring → no bump
```

## AI Development Guidelines

`AGENTS.md` is written by Next.js: `next dev` creates its marked blocks and rewrites them when the installed version changes their text, so it is committed as generated and never edited by hand (anything outside the markers is left alone). It is imported here so its guidance applies alongside this file:

@AGENTS.md

### DO

- Always run `npm run typecheck` after making changes
- Run `npm run lint` before committing
- Use conventional commit prefixes (`feat:`, `fix:`, `chore:`, etc.) — version bumps depend on this
- Write tests for new functionality
- Use existing patterns from the codebase
- Keep changes focused and minimal
- Check for and remove any debug code before committing

### DON'T

- Don't leave placeholder code (TODO, FIXME, "implement later")
- Don't add features beyond what was requested
- Don't introduce new dependencies without discussion
- Don't skip error handling
- Don't create overly abstract code for simple problems
- Don't add comments that just restate the code

### Common Pitfalls to Avoid

1. **Over-engineering**: Don't create utilities/helpers for one-time operations
2. **Incomplete implementations**: Every function should be fully working
3. **Magic strings**: Use constants or enums for repeated string values
4. **Missing error states**: Handle loading, error, and empty states in UI
5. **Hardcoded values**: Use environment variables for configuration

## Data Model

### Collections

Groups of Lego sets (e.g., "The Graves Collection")

- `owners`: Simple string tags like "Ryan", "Alyssa"
- `memberUserIds`: Supabase auth user IDs (UUIDs) — modeled as a `collection_members` join table; `is_collection_member()` SECURITY DEFINER helper resolves membership for RLS without recursion
- `isPublic`: (optional) Whether collection is publicly viewable via share link
- `publicShareToken`: (optional) Unique 12-character token for public share URL
- `publicViewSettings`: (optional) Object controlling which fields are visible publicly:
  - `showOwner`: Show owner names
  - `showDateReceived`: Show date received
  - `showOccasion`: Show occasion
  - `showNotes`: Show notes
  - `showStatus`: Show set status (the shared list and the public set page both honor it)

**Multiple collections.** A user can belong to any number of collections.

- The header `CollectionSelector` is always a dropdown (menu-button pattern: focus moves into the menu on open, Escape/Tab return it). Its "New collection" item opens `/collections/new`, which reuses `CreateCollection` in its `compact` variant; the new collection becomes active.
- The active collection is remembered per user in localStorage (`eggo_active_collection:<userId>`, helpers in `src/lib/activeCollection.ts`). The remembered one wins on load; if it's gone, the newest collection is used.
- A set is moved from the edit page's Collection field (shown with two or more collections). The set keeps its owners: any owner tag the destination lacks is appended to the destination's `owners` first (`updateCollection`), then one `updateSet` call writes `collection_id` with the other edits, and the app switches the active collection to the destination.
- RLS requires membership of both collections for a move (`USING` on the old row, `WITH CHECK` on the new). `updateSet` throws when no row comes back, so an RLS-hidden update can't fail silently.
- The source collection's realtime channel does not fire for a move (the `collection_id=eq.X` filter is evaluated against the new row), so a move made on another device shows in the source list on the next switch to it. A move made in this browser leaves the source list at once (see [Schema, RLS, and Realtime](#schema-rls-and-realtime)).
- The remembered Brickset account is per user, so "Sync from Brickset" imports into whichever collection is active.

### Sets

Individual Lego sets with:

- Core data: `setNumber`, `name`, `pieceCount`, `year`
- Theme hierarchy: `theme`, `subtheme` (from Brickset/Rebrickable)
- User data: `status`, `owner`, `occasion`, `dateReceived`
- Status values: `unopened`, `in_progress`, `rebuild_in_progress`, `assembled`, `disassembled`
- Prices (US dollars, all optional): `retailPrice` (LEGO's original US price), `marketValueNew` / `marketValueUsed` (BrickLink averages, sealed and opened), `marketValuesUpdatedAt`. The add-set form and the Brickset import fill `retailPrice` from Brickset's `LEGOCom.US.retailPrice` (0 means unpriced and is stored as nothing). Brickset's API has no market values, so those come from a snapshot. `src/lib/pricing.ts` values a set at its new price while unopened and its used price otherwise, falling back to retail; the `/all` stats line totals the visible sets that way, labeled "est. market value" (`SetList` `showValue`, members only), and the set detail page shows the market value and original retail. Public share pages never show prices, though the columns are readable there through RLS like the rest of a public set row.

### Browse views (`/home`, `/all`)

- The `/all` filter bar (`SetList`) is a glass toolbar pinned under the header (`--layout-filter-bar-top`). From 901px up it shows search, the Status/Owner/Theme pickers, and sort in one row; below that it shows search plus a Filters button that opens `FilterSheet`. Both blocks are always in the DOM and CSS picks one, so tests see two search inputs. The bar's pickers are `PickerMenu` (a select-only combobox with a glass menu: focus stays on the capsule, the highlighted option is `aria-activedescendant`); the sheet keeps native selects so phones get the system picker. The bar uses `.glass-host` so those menus can blur the page.
- Every `/all` filter and sort lives in the URL (`status`, `owner`, `theme`, `q`, `sort`, `dir`; defaults omitted), written with `history.replaceState` so typing in search doesn't trigger a navigation. The last `/all` query is also kept in sessionStorage (`ALL_SETS_QUERY_KEY`): a bare `/all` (the Home/All Sets toggle) restores it, while a URL that carries any filter (home "View All" deep links, shared links) wins over it. `owner` and `theme` are validated against the active collection when read, and `SetList` is keyed per collection on `/all` so a switch re-reads them (sort and search carry over).
- `useScrollMemory` (used by the browse layout and the public share page) saves each view's scroll position on every scroll event (`SCROLL_POSITION_PREFIX`) and restores it once per mount (in a layout effect, so the position is in place before a page transition pictures the page), so returning from a set detail page (card click, header back, or browser back) lands where the user left off. It sets `history.scrollRestoration` to `manual` for the entries it is mounted on: otherwise iOS Safari re-applies the position it recorded on the entry's first departure after ours. The Home/All Sets toggle starts at the top: it records the destination as top and saving pauses while the switch is pending. The share page keeps its Home/All Sets view in sessionStorage per token and keys scroll memory per view, since both views share one URL.
- A home section's "View All" is its `viewAllFilter` in `sectionRegistry.ts`: a query in the `/all` format (`src/components/SetList/setListFilters.ts`) that must list the section exactly, in the section's order. A sort section names its sort outright (`sortQuery`), even the default one, because a bare `/all` restores the remembered query. Sections `/all` can't express (release year, In Progress) have none and show "+N more" when cut short; Discover is `isSample` and shows nothing. On phones a carousel mounts at most `CAROUSEL_MAX_CARDS` (12) and ends in a "See all N" or "+N more" tile. The share page has no `/all` URL, so there View All is a button that switches to All Sets and hands the query to `SetList` as `initialQuery` (read once on mount, ignored with `syncFiltersToUrl`); the toggle clears it.
- Random home sections (Discover) order their pool by a hash of set id and a shuffle seed, so the picks are a consistent random order rather than a reshuffle: a set leaving the pool (status change) moves only itself. The seed (`getSessionShuffleSeed`) lives for the loaded app, so navigating into a set and back keeps the same picks; a reload or new tab draws new ones.
- `AuthProvider` keeps the same `user` object across Supabase auth events for the same account (token refresh, another tab recovering the session via BroadcastChannel, tab regaining focus), and `CollectionProvider` keys its subscriptions on the user id. A fresh object per event used to reset `isInitializing`, remounting the browse views and wiping their filters and scroll, e.g. on middle-clicking a set into a new tab.

### Page transitions

Navigations inside the app run through `src/lib/viewTransitions.ts` (native View Transitions API; no experimental Next.js flag, and React's `<ViewTransition>` is not used because stable React doesn't export it).

- `useNavigation()` gives `navigateTo` (forward), `navigateBack` (back to a known target, or history), and `historyBack` (plain history back, for form pages). Use them instead of `router.push` / `router.back` so the page fades through; `navigateWithTransition(kind, navigate, href)` is the same thing for code that has its own router call (the share set page). A plain `<Link>` still works, it just swaps without a transition.
- The transition's update callback waits for the new route to render: `NavigationLoadingProvider` calls `notifyRouteCommitted()` in a layout effect on `pathname`. Without that wait both snapshots are the old page. If the route hasn't arrived within 300ms the transition is skipped (`skipTransition()`) rather than playing a fade from the old page to itself, so prefetch any route reached this way (the browse layout and set page do). The set routes are rendered per request and `router.prefetch(href)` only fetches a route's shell, so a click on a card would still wait on the server: set cards call `router.prefetch(href, { kind: 'full' })` when a pointer or focus reaches them, and the browse layout does the same for every set when idle. A full prefetch is reused for five minutes.
- The fade is the whole animation, on purpose. An earlier version carried a set's picture and name from its card to the set page; with the page cross-fading under them it read as several unrelated movements at once and was removed. Don't give content a `view-transition-name` for route changes (the add-set form's step transitions are a separate, self-contained case; pinned glass and the view toggle are named, below). The root animates opacity only (no slide), so pinned chrome appears to stay put.
- A change that stays on the page dissolves instead of fading through: `dissolveInPlace(update)` (kind `dissolve`) pictures the page, applies `update` synchronously (`flushSync`), and mixes the two snapshots with `plus-lighter` so what they share (the header, a card sitting where its placeholder did) never dims. The CSS sets that blend mode itself: the browser applies it through its default animation, which the custom one replaces, and without it everything dips mid-fade. `useSkeletonHandoff(isLoading)` is how a page uses it: it returns whether the loading state should still be drawn and holds it for one more render when loading ends, so the swap happens inside the transition. Every page that draws a skeleton or `.page-loading` gates on it rather than on its loading flag, and anything that waits for the content (`useScrollMemory`'s `ready`) follows the hook too. It returns false and leaves the change to the caller when there is no API, under reduced motion, or while a route transition or a sweep (`isSweeping()`, below) is playing: a second view transition would end the first.
- The Home/All Sets toggle is a `switch`: the same dissolve, run by `navigateWithTransition('switch', …)` in the app (two routes, inside a React transition so the current view stays up until the other is ready; `BrowseSkeleton` appears only if that takes longer than `SLOW_SWITCH_MS`) and by `dissolveInPlace(change, 'switch')` on the share page (one URL, a state change). `ViewToggle` (class `vt-view-toggle`) is named `view-toggle` while `html[data-vt-nav='switch']` is set, and globals.css shows the live control in place of its picture, because its lens is mid-travel and frozen into the old snapshot it left a ghost of the pill fading where it started.
- Pinned glass is pictured on its own. The picture of the page does not carry the blur behind its glass on every browser (the header and filter bar went clear for the length of a transition and the blur snapped back at its end), but a browser does carry the `backdrop-filter` of a named element: it applies it to that element's `::view-transition-group`, live, over the pictures of the page. So while `html[data-vt-nav]` is set, globals.css names the header (`vt-site-header`), the filter bar and its skeleton (`vt-filter-bar`), the public banner (`vt-public-banner`) and `.action-bar`, and gives each group `backdrop-filter: var(--glass-backdrop) !important` (`.glass-host` keeps its material on a pseudo-element, so the browser finds none on the element and animates the group's from `none`; only an important declaration outranks an animation) and a radius (a group is a rectangle). Three rules follow. (1) Give a transition name from global CSS through a global class, never in a CSS Module: a module renames the name like any identifier it defines, and the renamed one matches no `::view-transition-group()` rule. (2) Only one rendered element may hold a name (two cancel the transition; `display: none` doesn't count), so a new pinned glass surface gets its own class and name in `PINNED_GLASS` (`viewTransitions.ts`) and in globals.css. (3) Glass on one side of the transition only (the filter bar when a set opens from All Sets, a form's action bar) must fade as a whole, blur included: `viewTransitions.ts` compares the glass on the page before and after the change and lists the names in `data-vt-enter` / `data-vt-exit` on `<html>`, and the CSS fades those groups on the page's own timing (the `--vt-*` custom properties set per kind on `<html>`). Glass that is on both sides holds steady while its contents cross-fade.
- A change of color mode turns the page behind the kit's Sweep (`useUserPreferences` › `changeTheme`, `src/lib/pageSweep.ts`): the page leans in towards the Color Mode control, a ring of color opens from under it across the screen, bending and blurring the page as it passes, and the other theme is behind it (about a second and a half; a press, a scroll or a key ends it at once). Settings warms the sweep in idle time (`warmPageSweep`) so the first one doesn't build its shaders mid-gesture. `sweepPageFrom` returns false wherever the sweep can't play or isn't loaded yet (reduced motion, plain-glass preferences, no view transitions, no WebGL2 or only a software-drawn one, another sweep still on screen), and a change with no control behind it (one made on another device) never sweeps: those cross-fade instead, a `theme` view transition lasting `--duration-theme`. The kit plays one sweep at a time and counts one as playing until its wave has faded from the screen's edges, about four seconds after the page turned, so a second change in that time used to get the cross-fade: `changeTheme` now calls `endSweepTail` first, which ends what is left of the last wave (the kit has no call for that, but it lets a wave go when its WebGL context is lost and builds another for the next sweep, so the context is given up) and sweeps a couple of frames later. A sweep that is still turning the page is never cut short; the control is inert for that long anyway. Pinned glass is not named for it, so the header changes with the page. `applyTheme` sets `data-theme-switching` on `<html>` for two frames, which turns every element transition off: otherwise each control slides between the two themes' colors at its own pace, and anything that reads a color meanwhile gets one that belongs to neither. Settings shows the choice on the control at once and changes the theme from `SegmentedControl`'s `onSettle` (the lens has landed on the new option, or there is no lens), so the page never changes under a lens in flight. A change that leaves the look as it is (System to the scheme the system already has) and one under reduced motion apply plainly. While a choice made here is still being saved, what the server reports is ignored: it is an earlier choice coming back, and applying it turned the page to a theme the user had just left.
- Adding a set is the one navigation that sweeps: when the set is saved, the add-set page goes back behind a sweep opening from its Add Set button (`useNavigation().historyBackBehindSweep(button)` › `navigateBehindSweep` in `viewTransitions.ts`), and the collection is behind it with the new set in it (`createSet` reports the row to the live lists, so it is there without waiting on realtime). The page warms the sweep in idle time and the button stays at "Adding…" while the page leaves. Where the sweep declines, the page goes back with the ordinary `back` fade. Don't spread this to other navigations: the sweep waits 200ms at most for the page it turns to, and a page that arrives later cuts in under a wave already crossing the old one. Going back is a page the router still holds, so it arrives in time; a push to a route that has to render does not, which is why the Home/All Sets switch tried the sweep and went back to its dissolve. The kit's own guidance is the same: a sweep takes the whole screen for two seconds and is for the one step that changes everything, not for links and tabs.
- A set card opens with `navigateToSetFromCard(card, navigate)`: a forward transition that also remembers the picture the card was showing.
- Timings live in `globals.css` under "Route transitions": `--vt-*` custom properties on `html[data-vt-nav]`, one set per kind. Reduced motion, a browser without the API, and a navigation to the current pathname all navigate plainly.
- `SetHeroImage` (both set pages) shows the picture the card was already showing (`cardPictureFor(setId)`) at once and dissolves into the full-size one (`mix-blend-mode: plus-lighter` inside an isolated frame: cross-fading two cutouts with normal blending dips to about 75% opacity mid-fade), so the set page fades in with its picture already there; arriving any other way it shows a skeleton block until the picture loads. `SetImage` (cards and plates) fades a picture in only if it wasn't already loaded, over a placeholder block that holds its place until then, and draws the brick placeholder (`--icon-brick`) for a set with none.

### Tab titles and link previews

- The root layout sets `title.template` (`%s · Eggo`) and `metadataBase` from `NEXT_PUBLIC_SITE_URL`, which `next.config.ts` derives from Netlify's `URL` (production) or `DEPLOY_PRIME_URL` (previews), so link-preview image URLs point at the deploy that served the page.
- Signed-in pages are client components and can't export metadata; they call `usePageTitle('Settings')`. Next.js re-creates the `<title>` element on navigations and when streamed metadata lands, so the hook watches `<head>` and re-applies its title whenever something else changes it, and puts the framework's title back on unmount. The browse views use the collection's name and the set pages the set's.
- `src/app/share/[shareToken]/layout.tsx` is a server layout: `generateMetadata` reads the collection with an anonymous client (`src/lib/supabase/publicShare.ts`, publishable key, RLS-limited to public rows) and it wraps the list and set pages in one `PublicCollectionProvider`, so moving between them doesn't refetch. The set layout uses `title: { absolute }` because a parent layout's plain-string title drops the root template for its children.
- Link preview images are generated (`opengraph-image.tsx` beside each share page, `next/og`): the collection's name, count and four newest pictures; a set's picture, number and name. Cutouts are shrunk to PNG data URIs with `sharp` first (`src/lib/share/previewImage.ts`) so the renderer gets one small format whatever the cutout was stored as. In Satori every `<div>` with more than one child needs `display: flex`, and its colours are raw hex (`PREVIEW_COLOR`, mirroring the light theme) since CSS variables don't exist there. A preview shows only what a share page always shows (names, set numbers, pictures, the count): no prices, owners, notes, or status.

### Users

Application users with:

- Color mode preference: `system`, `light`, `dark`
- Collection memberships

`useAuth().user` keeps its object identity across same-account auth events (token refresh, tab focus, another tab recovering the session); only a change to `id`, `email`, or `user_metadata` produces a new object. Key effects and callbacks on `user.id`, not on `user`, so a refreshed session never restarts a data stream.

## External APIs

### Brickset (Primary)

Used for set metadata (piece count, themes, images). Better data coverage than Rebrickable.

- API docs: https://brickset.com/article/52664/api-version-3-documentation
- Get API key: https://brickset.com/tools/webservices/requestkey
- Set numbers: Use format "12345-1" (with suffix), auto-added if missing
- Shared record mapping lives in `src/lib/providers/bricksetMapping.ts`; both the browser provider and the server import use it
- Images: Brickset serves `/sets/small/`, `/sets/images/` (standard, every set), and `/sets/large/` (newer sets only). Store the standard URL; `/api/remove-background` tries the large sibling first via `sourceImageCandidates` and falls back, so older sets never end up with a 404 image (migration 0010 rewrote earlier rows)
- Cutouts are cropped to their opaque content after rembg (`src/lib/image/trimTransparent.ts`, sharp alpha bounding box + 4% padding; a no-op when every margin is already within the padding, so it's idempotent) so a set that sat off to one side of its box art isn't off-center in Eggo. rembg.com returns PNG for small images and lossy WebP for large ones; the crop re-encodes in the same format (re-encoding WebP as PNG inflates it ~6x, past the bucket's 5 MB cap) and `uploadProcessedImage` names the object `{setId}.png` or `{setId}.webp` to match, returning the URL with a `?v=` stamp so a re-processed image isn't masked by the 30-day browser cache. `scripts/recrop-processed-images.mjs` applies the crop to existing cutouts without spending rembg credits and moves WebP-under-.png objects to `.webp`.

#### Brickset collection import

Collection Settings > Import > "Import from Brickset" (`/import/brickset`) pulls every set a user has marked as Owned on Brickset into the active collection. Brickset has no OAuth, so the user enters their Brickset username and password; `POST /api/brickset/collection` (signed-in Eggo users only) exchanges them for a Brickset `userHash` with one `login` call, pages through `getSets` with `owned: 1`, and returns the compact `BricksetOwnedSet` list. Credentials and hash are used in-request only: never stored, logged, or returned. All Brickset calls POST form bodies so the password never appears in a URL.

**Remembered accounts and sync.** With `remember` in the request (the form's "Remember this account" checkbox, shown only when `BRICKSET_HASH_KEY` is set), the route seals the Brickset `userHash` with `src/lib/crypto/secretBox.ts` (AES-256-GCM) and stores it in `brickset_links` via `src/lib/supabase/bricksetLinks.ts`. `GET`/`DELETE /api/brickset/link` report and forget it (the hash never leaves the server). Collection Settings then shows "Sync from Brickset", and the import page's connect step offers the linked account; `{ useLink: true }` fetches with the stored hash. If Brickset answers "Invalid user hash" the route deletes the link and returns `409 link_expired`, and the UI falls back to the sign-in form. `src/lib/providers/bricksetThrottle.ts` caps each user at 6 sign-ins and 12 fetches per 15 minutes using `brickset_requests` (record first, then count, so the cap holds under a parallel burst), so one account can't drain the shared quota or use Eggo as a Brickset password-guessing proxy. A link sealed under a previous `BRICKSET_HASH_KEY` can't be opened; `getBricksetLink` deletes it and reports "not linked", so rotating the key just means users sign in and remember the account again. `GET /api/brickset/link` reads a summary without the ciphertext, so status works regardless of the key. Bad Brickset credentials answer `422`, keeping `401` for the Eggo session.

The browser side (`src/lib/import/bricksetImport.ts`) matches the owned list against the collection (`buildImportCandidates`, duplicates start unticked) and seeds every row with a status, owner, and date received (defaults: Assembled, the first owner, today). The review step's "Same for every set" checklist locks each property (checked, the default) so its value applies to every row and the per-row control is disabled; unchecking a property frees it to be chosen set by set with `StatusPicker` (the controlled badge-and-menu that `StatusControl` wraps), owner chips, and a date input. Rows are kept in sync whenever a property is locked, so `runBricksetImport` reads each row's own details. It writes rows first via `createSet` and processes images second through `/api/remove-background`, three at a time. A set whose image step fails keeps Brickset's picture, same as a single add. Brickset notes and `qtyOwned` (one row per copy) come across; wanted lists, minifigs, ratings, and flags do not. Only `getSets` counts against the Brickset daily key quota, and a whole collection is one or two calls.

### Rebrickable (Fallback)

Used as fallback if Brickset API key is not configured.

- API docs: https://rebrickable.com/api/
- Rate limits: Be mindful of request frequency
- Set numbers: Use format "12345-1" (with suffix)

## Deployment

Hosted on Netlify with the `@netlify/plugin-nextjs` plugin for full Next.js support.

### Netlify Setup

1. Connect your GitHub repository to Netlify
2. Build settings are configured in `netlify.toml` (no manual config needed)
3. Add environment variables in Netlify dashboard:
   - Site Settings > Environment Variables
   - Add all variables from `.env.local.example`

### Response Headers

Security headers are defined in two places, because Netlify serves responses two ways:

- **Pages and route handlers** (SSR, prerendered pages, `/api/*`, `favicon.ico`) come from the Next.js server function. Netlify doesn't apply `netlify.toml` `[[headers]]` to function responses ([docs](https://docs.netlify.com/manage/routing/headers/#limitations)), so their headers come from `headers()` in `next.config.ts`. Next.js leaves them off `redirects()` responses such as the `/sign-in` 308, which is harmless for a same-origin redirect with no body.
- **Files Netlify serves itself** (`/_next/static/*`, `public/`) bypass Next.js. Their headers come from `[[headers]]` in `netlify.toml`.

Optimized images (`/_next/image`) go through Netlify Image CDN and get neither set in full; Netlify adds its own `Content-Security-Policy: script-src 'none'` there.

Keep the shared security headers (`Content-Security-Policy: frame-ancestors …`, `X-Content-Type-Options`, `Referrer-Policy`) identical in both. Framing is limited with CSP `frame-ancestors 'self' https://us.posthog.com` rather than `X-Frame-Options`, because PostHog's in-app heatmaps load the site in an iframe on us.posthog.com. Don't add `X-Frame-Options: DENY` to either file. To check a change, `curl -sSI` a page (`/`, `/home`, `/share/<token>`) and a static asset on the deploy preview.

### Required Environment Variables

| Variable | Description | Where to get it |
|----------|-------------|-----------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Supabase Dashboard > Project Settings > API Keys |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser-safe key (subject to RLS), `sb_publishable_…` | Supabase Dashboard > Project Settings > API Keys |
| `SUPABASE_SECRET_KEY` | Server-only key that bypasses RLS, `sb_secret_…` — never expose to the browser | Supabase Dashboard > Project Settings > API Keys |
| `BRICKSET_API_KEY` | Brickset API key (recommended, server-only) | https://brickset.com/tools/webservices/requestkey |
| `BRICKSET_HASH_KEY` | Server-only 32-byte key (base64) that seals remembered Brickset session hashes; unset disables "remember this account" | `openssl rand -base64 32` |
| `NEXT_PUBLIC_REBRICKABLE_API_KEY` | Rebrickable API key (fallback) | https://rebrickable.com/api/ |
| `REMBG_API_KEY` | rembg.com API key for background removal | https://www.rembg.com |
| `POSTHOG_PROJECT_TOKEN` | PostHog project token (public by design; already set in `netlify.toml`) | PostHog > Settings > Project > General |

### Supabase Setup for Production

1. In the Supabase Dashboard, configure the Google OAuth provider:
   - Authentication > Providers > Google
   - Add your Google client ID/secret and the Netlify redirect URL (`https://your-site.netlify.app/auth/callback`)
2. Add your site URL and any deploy-preview URLs under Authentication > URL Configuration
   - `/auth/callback` is a client page (`src/app/auth/callback/page.tsx`) that exchanges the PKCE code itself. Don't turn it into a route handler that redirects: on Netlify, `new URL(path, request.url)` in a function resolves to the deploy's canonical host (the permalink host on deploy previews, not `deploy-preview-N--…`), which is a different origin from the one holding the PKCE verifier, so sign-in stalls on previews.
3. Run the SQL migrations in `supabase/migrations/` against the project (in order)
4. Verify RLS, helpers, and tables with `node scripts/verify-supabase-schema.mjs`

### Schema, RLS, and Realtime

Schema lives in `supabase/migrations/`:

- `0001_init.sql` — tables (`collections`, `collection_members`, `sets`, `user_preferences`), enums, the `is_collection_member()` SECURITY DEFINER helper, and full RLS policies. Also created the temporary `_firebase_uid_map` and claim trigger used during the Firestore cutover.
- `0002_realtime_and_storage.sql` — adds tables to the `supabase_realtime` publication and creates the `processed-images` storage bucket (5 MB limit, public read)
- `0003_drop_claim_flow.sql` — drops the temporary claim infrastructure once all returning users have signed in. Adds the `replace_collection_members()` RPC for atomic membership replacement.
- `0004_harden_replace_members.sql` — re-creates `replace_collection_members()` with guards rejecting empty arrays and inputs missing `auth.uid()`, so the RPC can't lock everyone out of a collection via RLS.
- `0005_fix_members_select_policy.sql` — broadens the `collection_members` SELECT policy from "your own row only" to "any row where you're a member of the same collection", so the embed in `Collection.memberUserIds` returns the full membership list.
- `0009_brickset_links.sql` — `brickset_links` (one remembered Brickset account per user: username + sealed session hash + sync timestamps) and `brickset_requests` (per-user log of Brickset sign-ins/fetches used for throttling). Both are server-only: RLS enabled with no policies and all privileges revoked from `anon`/`authenticated`; only the secret-key client touches them.
- `0011_set_prices.sql` — nullable price columns on `sets` (`retail_price_usd`, `market_value_new_usd`, `market_value_used_usd`, `market_values_updated_at`), covered by the existing `sets` policies.

RLS policy summary:

- `collections` — members can read/write; anyone can read rows where `is_public = true`
- `collection_members` — members of the same collection can read; the API route inserts via the secret-key client during creation
- `sets` — members of the parent collection can read/write; public read when the parent collection is public
- `user_preferences` — only the owning user (`auth.uid() = user_id`)
- `brickset_links`, `brickset_requests` — no policies; unreachable from the browser, server routes only

The browser uses the publishable key and is fully constrained by RLS. The server routes that need the secret key (`/api/collections` for member insert during create, `/api/remove-background` for Storage uploads, `/api/brickset/collection` to verify the caller before spending Brickset quota) use `getAdminClient()` with `SUPABASE_SECRET_KEY` and verify the caller's JWT explicitly.

Realtime is wired via `postgres_changes` channels in the data hooks — subscriptions trigger a refetch rather than patching local state. It is how changes made elsewhere (another device, another member) arrive, and nothing more: the app never waits on it to show the user's own change.

- **Sets update locally first.** `createSet`, `updateSet`, `deleteSet`, and `refreshSetMetadata` (`src/lib/supabase/sets.ts`) report each successful write to every live `subscribeToSetsForCollection` list, which applies it at once (a new set at the front, an updated one in place, a deleted or moved-away one removed) and then refetches to confirm. Any new write to `sets` must go through these functions or report the same way, or the browse views stay stale until realtime catches up, which for a delete is never. A fetch that was in flight when a local change landed is discarded and repeated, since its snapshot may predate the change.
- **Deletes made elsewhere aren't heard.** Supabase doesn't apply a row filter to DELETE events, and a deleted row's old record holds only its primary key, so the `collection_id=eq.X` listener never hears one. A listener with no filter would, but it is sent the id of every set deleted in any collection (RLS can't be checked against a row that is gone), so there isn't one. A set deleted on another device or by another member leaves the list at the next fetch: another change to the collection, a collection switch, or a reload.

### Analytics (PostHog)

`src/instrumentation-client.ts` starts PostHog via `src/lib/analytics.ts` before the app hydrates; pageviews (including App Router navigations), autocapture, and session replay use PostHog's defaults. `AuthProvider` identifies signed-in users by Supabase user ID only (never email or name) and resets the identity whenever the signed-in user goes away or changes (Sign Out, a session revoked elsewhere or expired, or a different account on the same browser).

- **Replay records visible text.** Session replay masks form inputs but records on-screen text (collections, owner names, notes). Put `ANALYTICS_EXCLUDE_CLASS` (from `src/lib/analytics.ts`) on anything personal so replay blanks it and autocapture skips it — the Settings account block (name, email, avatar) already uses it.

- **Production deploy only.** `next.config.ts` exposes `POSTHOG_PROJECT_TOKEN` to the client as `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` only when Netlify's `CONTEXT` is `production`. Local dev, deploy previews, branch deploys, and tests build without a token, so PostHog never starts and the SDK calls are no-ops. PostHog has no test-mode bucket, and this keeps owner/preview traffic out of the real data.
- **Own project, shared proxy.** Eggo has its own PostHog project ("Eggo"), separate from the ryangrav.es portfolio project in the same org. Events go through the org's managed reverse proxy `a.ryangrav.es` (set up for the portfolio) so ad blockers don't drop them; the project token alone decides which project they land in.
- **Verify locally:** `CONTEXT=production POSTHOG_PROJECT_TOKEN=phc_... npm run build && npm start`, then open `http://localhost:3000/?__posthog_debug=true` and watch the console. Headless browsers are flagged as bots and their events are dropped.

## Getting Started

1. Copy `.env.local.example` to `.env.local`
2. Fill in Supabase, Brickset, and rembg.com API credentials
3. Run `npm install`
4. Run `npm run dev`

## Questions?

If something is unclear in this codebase, ask rather than guess.
