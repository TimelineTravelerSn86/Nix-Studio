# Nix Studio: front-end build specification

## 0. Your role and how to work

You are a senior product engineer and product designer. Build the complete, production-grade web front end for **Nix Studio**, an existing open-source Python backend (repository `TimelineTravelerSn86/ArcheSolution-Nix-Studio`, this spec was verified against commit `94cdedf`). Use **Next.js (App Router) and TypeScript**. The backend already exists and is finished. You do not write, port or replace any of it.

Files that come with this spec (attached, or in a `spec/` folder of this project):

| File | What it is |
|---|---|
| `nixstudio-openapi.json` | The API contract: 59 operations with request and response schemas |
| `nixstudio-fixtures.json` | Real responses captured from the running backend, including streams and errors |
| `nixstudio-mark.svg`, `nixstudio-favicon.svg` | Logo mark and small-size icon |
| `nixstudio-lockup-on-dark.svg`, `nixstudio-lockup-on-light.svg` | Mark plus wordmark, text already converted to paths |

If you cannot read the OpenAPI file and the fixtures, **stop and say so**. Do not guess field names, endpoints or response shapes.

Working rules:

1. Build in the phases of section 17. Finish one phase, make `npm run build` pass, report, and wait for "continue".
2. First save this whole document as `docs/SPEC.md`, and a short `AGENTS.md` holding the rules of section 18 plus "read docs/SPEC.md before changing anything". Keep a checklist in `docs/PROGRESS.md`.
3. Where this spec and your own habits disagree, the spec wins. Where the spec and the OpenAPI file disagree about data, the OpenAPI file wins; tell me.
4. Never ship a placeholder: no lorem ipsum, no dead button, no `href="#"`, no "coming soon".

## 1. The product

Nix Studio is a learning workbench for Nix, NixOS and flakes. Nix is powerful but its core objects (derivations, store paths, dependency closures) are invisible. Nix Studio makes them visible, queryable and safe to practise on. It answers four questions, and the whole product is organised around them:

| The learner asks | Tool | What it does |
|---|---|---|
| "How big is this, really?" | Closure analyser | Sizes, dependency layers, and why a package is there |
| "Why did my build change?" | Diff | What was upgraded, added, removed or only rebuilt, and the size cost |
| "What should I try next?" | Notebooks and catalog | Nix, Bash and Markdown cells with live output; 13 curated examples |
| "Where can I practise safely?" | Terminal | A simulated NixOS shell with 36 commands, generations and rollback |

Audience: university students and programmers new to Nix, plus experienced users who want to inspect closures and derivations quickly. Primary device is a laptop; reading and light use must work on phones.

The product's character is **honesty**. Parts of it are simulated, and the interface always says which. Never present a simulation as a real system.

## 2. Quality bar

The result should feel like a tool made by a small team that cares: calm, fast, precise, keyboard-friendly. A visitor understands what it is within five seconds and can try it within one click. It must not look like a generic AI-generated SaaS template.

## 3. Brand

### 3.1 Name, tagline, voice

- Product name: **Nix Studio** (two words, both capitalised).
- Tagline and landing headline: **See what Nix hides.**
- One-line description: "A learning workbench for Nix, NixOS and flakes."
- The platform underneath is **Arche** (from Greek ἀρχή, "first principle"). Mention it as "Built on Arche".
- Voice: plain, exact, calm, friendly without jokes. Sentence case everywhere. Use verbs on buttons ("Run all", "Analyse closure"), and keep the same word for the same action everywhere (button "Delete notebook", toast "Notebook deleted").
- Errors say what happened and what to do next. They do not apologise and are never vague.
- No hype words: revolutionary, seamless, supercharge, unleash, effortless, next-generation.
- Use one spelling variety: British (analyse, colour) in interface copy. Code identifiers follow the API.

### 3.2 Logo

The mark is the letter N drawn as a dependency chain. The amber path is the answer to "why is this package here?"; the hollow blue node is a dependency off that path. Do not redraw it, rotate it, recolour it, add gradients or shadows, or use the NixOS snowflake anywhere.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="Nix Studio">
  <rect width="48" height="48" rx="11" fill="#15213A"/>
  <path d="M35 35V13" fill="none" stroke="#7FB8FF" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>
  <path d="M13 35V13L35 35" fill="none" stroke="#F5B84B" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  <g fill="#F5B84B"><circle cx="13" cy="35" r="5.6"/><circle cx="13" cy="13" r="4.4"/><circle cx="35" cy="35" r="4"/></g>
  <circle cx="35" cy="13" r="3.6" fill="#15213A" stroke="#7FB8FF" stroke-width="2"/>
</svg>
```

- The mark always sits on its own navy tile, in both themes. That is what keeps the amber visible on light backgrounds.
- Below 24 px use `nixstudio-favicon.svg` (thicker strokes).
- Wordmark: "Nix Studio" in Space Grotesk 700, letter-spacing -0.02em, set as real text beside the mark in the app. Use the lockup SVG files only where fonts cannot load (README, social images).
- Clear space around the lockup: half the tile's width. Minimum lockup width: 110 px.
- One `<Logo />` React component with `variant="mark" | "lockup"` and `size`. No second copy of the paths anywhere.
- Generate from the mark: `app/icon.svg`, `app/apple-icon.png` (180), manifest icons 192 and 512, a maskable 512 with 20% safe padding, and `favicon.ico`.

### 3.3 Colour

Dark is the default theme. Light is a first-class theme, not an inversion. Follow the system preference on first visit and let the person switch (System, Light, Dark) with no flash on load.

Define these as CSS custom properties and map them into Tailwind v4 with `@theme inline`. Components use token names only, never raw hex values.

| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg` | `#0D1524` | `#F6F8FC` | Page |
| `--surface` | `#15213A` | `#FFFFFF` | Panels, cards, cells |
| `--raised` | `#1C2B4A` | `#EDF1F9` | Menus, hover, graph nodes |
| `--border` | `#2A3A5C` | `#D5DDED` | Decorative hairlines only |
| `--border-strong` | `#647AA8` | `#6F7FA3` | Inputs and any boundary a user must see |
| `--text` | `#EAF0FB` | `#0D1524` | Body text |
| `--muted` | `#A9B8D6` | `#44547A` | Secondary text |
| `--brand` (amber as text or line) | `#F5B84B` | `#8A5700` | Highlight path, active marker |
| `--brand-fill` | `#F5B84B` | `#F5B84B` | Primary button background |
| `--on-brand` | `#0D1524` | `#0D1524` | Text on primary button |
| `--link` | `#7FB8FF` | `#1D5BB5` | Links, graph edges, information, focus ring |
| `--success` | `#5FD39A` | `#0D7048` | Success, "added" |
| `--danger` | `#FF8A93` | `#B3243A` | Errors, "removed", destructive |
| `--warning` | `#FF9F5A` | `#A44700` | Warnings, "downgraded" |
| `--teal` | `#4FD1C5` | `#0A6963` | "Upgraded" |
| `--violet` | `#BBA8FF` | `#5B41C9` | "Rebuilt", "simulated" badge |

Measured contrast: every text colour above reaches at least 5.3:1 on `--bg`, `--surface` and `--raised` in both themes, and `--border-strong` reaches at least 3:1. Raw `#F5B84B` is only 1.8:1 on white, so never use it as text or a thin line in the light theme.

Why these colours (keep this reasoning when you extend the palette):

- **Navy** is a quiet base for long sessions with code. It reads as depth and focus without the harshness of pure black, and it lets one warm colour stand out.
- **Amber is scarce on purpose.** It means "look here": the why-chain, the primary action, the current item. Warm against a cool field is noticed first. If amber covers more than about 5% of a screen, remove some.
- **Blue** is structure: links, edges, focus, information.
- **Amber is not the warning colour.** Warnings are orange and always carry an icon and a word.
- Colour never carries meaning alone. Every diff state, status and badge has a text label, and graph highlights also change stroke width.
- Colour associations depend on context and are conventions, not laws. Contrast and consistency matter more than any supposed mood of a hue.

Proportion on a typical screen: about 80% `--bg` and `--surface`, 15% text and borders, 5% accents.

Charts and graphs use, in order: link, teal, violet, success, warning, muted. Amber is reserved for the selected or explanatory item.

### 3.4 Typography

Load with `next/font/google` (self-hosted at build time, no runtime font requests), with `display: "swap"` and real fallbacks.

| Role | Family | Weights |
|---|---|---|
| Headlines, wordmark, big numbers | Space Grotesk | 500, 700 |
| Body and interface | IBM Plex Sans | 400, 500, 600 |
| Code, terminal, store paths, hashes | JetBrains Mono | 400, 600 |
| The Greek word ἀρχή only | Noto Serif italic (subset `greek-ext`) | 500 |

Scale in px: 12, 14, 16 (base), 18, 21, 28, 36, 48, 64, 88. Hero headline `clamp(2.75rem, 7vw, 5.5rem)`, line-height 1.0, letter-spacing -0.03em. Body line-height 1.6, measure at most 70 characters. Interface text 14, never below 12. Code 13.5 to 14 with line-height 1.55. Numbers in tables use `font-variant-numeric: tabular-nums`. Turn code ligatures off in editors and the terminal so beginners see the characters they type.

### 3.5 Shape, space, depth, icons

- 4 px spacing grid. Radii: 6 (controls), 10 (cards, cells), 14 (large panels); full pills only for status chips.
- Depth comes from surface steps and hairlines. Shadows only on things that float (menus, dialogs, command palette).
- Icons: `lucide-react`, 16 or 20 px, stroke 1.75. Icon-only buttons have an `aria-label` and a tooltip. No emoji.
- The one recurring graphic motif is the **dependency graph**: thin blue edges, round nodes, one amber chain. It appears in the hero, empty states (as a tiny 3 to 5 node drawing), the 404 page and social images. Nowhere as wallpaper.
- Imagery is the real interface rendered as components with fixture data. No stock photos, AI-generated art, 3D blobs or mascots.

### 3.6 Motion

- Durations 120 ms (hover, press), 200 ms (menus, panels), 320 ms (page sections). Easing `cubic-bezier(.2,.8,.2,1)`.
- Animate only `transform` and `opacity`, plus SVG `stroke-dashoffset`.
- One orchestrated moment: the landing hero graph "builds" once, layer by layer from the leaves to the root (the order Nix would realise it), in about 1.6 s, then stays still.
- Inside the app, motion only explains a change: a cell added, output arriving, a panel opening.
- With `prefers-reduced-motion: reduce`, everything appears in its final state.
- Use CSS first. Add the `motion` library only where CSS cannot do it, through `LazyMotion`.

### 3.7 Current trends: what to adopt and what to avoid

Adopt:

- A working product demo in the hero in place of a screenshot.
- Dark-first with a genuinely designed light theme.
- Large, characterful headline type and generous space around it.
- A command palette and visible keyboard shortcuts.
- Performance as part of the design.

Avoid, because they make a site look templated:

- Gradient-mesh or glow-blob backgrounds, glassmorphism, neon accents.
- A grid of identical icon-title-sentence cards, or bento tiles for their own sake.
- A tracked-out all-caps label above every heading; arrows appended to buttons; dot-separated meta strings.
- Typewriter headlines, scroll-jacking, fade-in on every section, parallax.
- A chat box as the hero.
- Invented social proof: no logos of "users", testimonials, star counts, download numbers or uptime figures.

### 3.8 Three.js and 3D: do not use it

Do not install `three`, `@react-three/fiber`, `drei` or Spline. Reasons:

- A small React Three Fiber scene with drei's orbit controls, lines and HTML labels added about **264 KB gzipped** over plain React in a measured production bundle.
- Dependency closures are layered directed graphs. The backend already returns the layers. In 2D they are readable at a glance; in 3D nodes hide each other and labels become hard to read.
- SVG is sharp, accessible (each node can be focused and read out), themeable with CSS variables, server-renderable, and needs no WebGL fallback or GPU.

The hero is hand-written SVG. The closure explorer uses `@xyflow/react`, loaded only on its own route.

## 4. Technology

| Concern | Use |
|---|---|
| Framework | Next.js 16 (App Router, Server Components by default, `proxy.ts` in place of the old middleware), React 19 |
| Language | TypeScript with `strict`, `noUncheckedIndexedAccess`; no `any`. Keep the TypeScript version the Next.js setup installs |
| Styling | Tailwind CSS v4 with the tokens of 3.3; `next-themes` |
| Primitives | Radix primitives (shadcn/ui source is fine) **restyled to this brand**; `cmdk` for the palette |
| Server state | TanStack Query |
| API types | Generated from `nixstudio-openapi.json` with `openapi-typescript`; script `npm run gen:api` |
| Runtime validation | `zod` for stream events and environment variables |
| Code editor | CodeMirror 6; Nix highlighting with `@replit/codemirror-lang-nix`, shell with the legacy shell mode, Markdown mode |
| Graph | `@xyflow/react`, positions computed from the API's `layers` (no layout engine) |
| Treemap | `d3-hierarchy` |
| Markdown | `react-markdown` + `remark-gfm`, raw HTML disabled |
| Icons | `lucide-react` |
| Tests | Vitest, Testing Library, Playwright |

No Redux, no CSS-in-JS, no component library with its own visual identity, no `xterm.js` (the terminal API is one line in, one result out, not a PTY), no `three`. Use current stable releases and pin exact versions in `package.json`; commit the lockfile.

```
src/
  app/
    (marketing)/        page.tsx, examples/, docs/, architecture/, about/, changelog/,
                        status/, privacy/, terms/, security/, accessibility/
    (auth)/sign-in/
    (studio)/app/       page.tsx, notebooks/, notebooks/[id]/, catalog/, catalog/[id]/,
                        closures/, diff/, terminal/, settings/
    api/[...path]/      route.ts          (mock mode only)
    layout.tsx, not-found.tsx, error.tsx, global-error.tsx,
    sitemap.ts, robots.ts, manifest.ts, opengraph-image.tsx
  components/           ui/ (primitives), brand/, graph/, editor/, shell/
  features/             auth/, notebooks/, catalog/, closures/, diff/, terminal/, settings/
  lib/                  api/ (client, sse, errors, types.gen.ts), mock/, format/, hooks/
  content/              landing copy, docs pages, changelog, catalog snapshot
```

A feature folder owns its components, queries and tests. UI components never call `fetch`; they use the feature's hooks, which use `lib/api`.

## 5. Connecting to the backend

### 5.1 Same origin, always

The browser only calls the front end's own origin (`/api/...`). Next.js forwards to the backend. This keeps the session cookie (`HttpOnly`, `SameSite=Lax`) working and needs no CORS.

Use exactly this. All three settings were tested against this backend:

```ts
// next.config.ts
import type { NextConfig } from "next";

const backend = process.env.BACKEND_URL; // read at build time

const nextConfig: NextConfig = {
  compress: false, // with gzip on, live output is buffered until the run ends
  experimental: {
    proxyTimeout: 120_000,           // the default 30 s turns long runs into a 500
    proxyClientMaxBodySize: "70mb",  // the default 10 MB cuts off pasted closures
  },
  async rewrites() {
    if (!backend) return []; // mock mode: app/api/[...path]/route.ts answers
    return [{ source: "/api/:path*", destination: `${backend}/api/:path*` }];
  },
};
export default nextConfig;
```

Do not add other route handlers under `app/api`: a static one would take priority over the rewrite.

`GET /health` and `GET /health/live` are on the backend's root, not under `/api`. Only server code calls them.

### 5.2 Running the real backend

```sh
# in the backend repository (Python 3.14, uv)
ARCHE_AUTH_PUBLIC_URL=http://localhost:3000 \
ARCHE_AUTH_FRONTEND_URL=http://localhost:3000 \
uv run uvicorn nixstudio.app:create_app --factory --host 127.0.0.1 --port 8000

# in the front end
BACKEND_URL=http://127.0.0.1:8000 npm run dev
```

The backend's default front-end address is `http://localhost:5173`; without these two variables, sign-in redirects and origin checks fail. OAuth redirect URIs are `http://localhost:3000/api/auth/callback/google` and `.../github`. Document all of this in the README and `.env.example`, and update the backend's `compose.yaml` values in the README instructions.

### 5.3 Production

Put a reverse proxy in front and send `/api/*` **straight to the backend**, everything else to Next.js:

```
studio.example.com {
  handle /api/* {
    reverse_proxy api:8000
  }
  handle /health* {
    respond 404
  }
  handle /metrics {
    respond 404
  }
  handle {
    encode zstd gzip
    reverse_proxy web:3000
  }
}
```

Set `ARCHE_AUTH_TRUSTED_PROXIES` to the address or network of **that proxy** (for example `172.16.0.0/12` in Docker). Never list the Next.js server as a trusted proxy: its rewrites pass a visitor's own `X-Forwarded-For` through unchanged and add nothing, so anyone could forge an address and dodge the limits.

`/health` is public on the backend and includes the database path and usage counts, so it must not be reachable from outside. The front end reads it server-side over the private network.

Ship a multi-stage `Dockerfile` (`output: "standalone"`, non-root user) and a `compose.yaml` with `web`, `api` and the proxy. Because `BACKEND_URL` is read at build time, pass it as a build argument.

## 6. API behaviour you must get right

### 6.1 Sign-in

- `GET /api/auth/providers` returns `mode`, `providers[{id,label,login_url}]` and `demo{enabled,ttl,needs_password}`. Render only what it returns. With no provider configured, show the demo alone.
- OAuth is a **full page navigation**, never `fetch`: `window.location.assign(login_url + "?redirect=" + encodeURIComponent("/app"))`.
- A failed sign-in comes back to the front end's **root** as `/?auth_error=denied|invalid|provider`. The root page must detect this and forward to `/sign-in` with a readable message.
- Demo: `POST /api/auth/demo` with `{password}` only when `needs_password`.
- `GET /api/auth/me` gives `user{kind: "member"|"demo"|"builtin", name, email, avatar_url, expires_at}`, `session`, `mode`. A 401 sends the person to `/sign-in?next=<path>`. In `mode: "open"` the user is `builtin`: hide sign-out, sessions and account deletion.
- Accept `next` only if it starts with a single `/`.
- Protect `/app/*` in the studio layout on the server by calling `/api/auth/me` with the incoming cookie. The API remains the real guard.

| Capability | member | demo | builtin |
|---|---|---|---|
| Run Nix cells, notebooks, closures, diffs, terminal | yes | yes, lower limits | yes |
| Run Bash cells | yes | no: explain it on the cell | yes |
| Create API tokens | yes | no: explain it on the tab | no |
| Data lifetime | kept | erased at `expires_at`: show the time left | kept |

### 6.2 Errors

The body is `{"detail": ...}`. `detail` is a **string** for domain errors and an **array** of `{loc,msg,type}` for validation errors (422). Parse both into one `ApiError {status, message, fields?, retryAfter?, currentRevision?}`.

| Status | Meaning | Interface |
|---|---|---|
| 401 | Not signed in | Go to sign-in, keep the return path |
| 403 | Not allowed (demo limits, foreign origin) | Explain inline |
| 404 | Gone (notebook, expired analysis or terminal) | Offer to recreate or go back |
| 409 | Revision conflict (header `X-Current-Revision`), or the terminal is busy | See 6.4 |
| 413 | Too large | Say the limit |
| 422 | Invalid input | Show on the field |
| 429 | Rate limited (`Retry-After`, `RateLimit-*`) | Countdown, button disabled until it ends |
| 503 | Busy or a module is down (`Retry-After` may be set) | Retry button, link to status |

Never retry a non-GET request automatically.

### 6.3 Streaming

Live runs are **POST** requests that answer with `text/event-stream`, so `EventSource` cannot be used. Read `response.body` with a `ReadableStream` reader, decode with `TextDecoder({stream: true})`, split frames on a blank line, keep the unfinished tail, ignore lines starting with `:` (keep-alives), and read `id:`, `event:` and `data:`. Aborting with `AbortController` closes the connection, which cancels the run on the server: that is the Stop button. Write unit tests that feed the parser chunks cut at every position.

```ts
type Out = "stdout" | "stderr";
type RunEvent =                       // POST /api/run/stream
  | { event: "started";  data: { runner: string } }
  | { event: "output";   data: { stream: Out; text: string } }
  | { event: "finished"; data: { execution: ExecutionOut } }
  | { event: "error";    data: { status: number; detail: string } };

type NotebookEvent =                  // .../cells/{cell}/run/stream and .../notebooks/{id}/run/stream
  | { event: "started";  data: { cell_id: string; runner: string } }
  | { event: "output";   data: { cell_id: string; stream: Out; text: string } }
  | { event: "finished"; data: { cell_id: string; stored: boolean; cell: CellOut; execution: ExecutionOut } }
  | { event: "skipped";  data: { cell_id: string; reason: string } }
  | { event: "done";     data: { ran: number; failed: number; skipped: number; stopped: boolean } } // whole notebook only
  | { event: "error";    data: { status: number; detail: string } };
```

Append output in animation-frame batches, not one React update per chunk. A stream that ends without `finished` or `done` is a failure: say so.

Use the streaming endpoints for all runs in the interface.

### 6.4 Revisions and autosave

Every notebook has a `revision`. Send it with each change; the server answers 409 if it is stale.

- Debounce edits by about 700 ms.
- **One write queue per notebook.** Send changes one at a time, each using the revision returned by the one before. Parallel requests would make a person conflict with their own edits.
- **Running executes the stored source.** Flush pending edits and wait for them before any run.
- Running does not change the revision.
- On 409: keep the person's text, fetch the server copy, and show both with "Keep mine" (resend on the new revision) and "Use theirs".
- Show the save state at all times: Saving, Saved, Offline, Conflict. Warn before leaving with unsaved work.

### 6.5 Data conventions

- Timestamps are Unix **seconds** as floats. Sizes are bytes: show binary units (KiB, MiB, GiB) with the exact number in a tooltip.
- Store paths are long: show `pname` and `version`, truncate the hash in the middle, and give a copy button.
- Limits to enforce in the interface: code per run 64 KiB; cell 256 KiB; title 200; tag 40; import 5 MiB; closure paste 32 MiB; terminal line 4096 bytes; run timeout at most 60 s; 8 terminal sessions.

### 6.6 Endpoints by screen

| Screen | Endpoints |
|---|---|
| Sign-in | `GET /api/auth/providers`, `POST /api/auth/demo`, `GET /api/auth/login/{provider}`, `GET /api/auth/me` |
| Shell | `GET /api/auth/me`, `POST /api/auth/logout`, `GET /api/runner`, `GET /api/search` |
| Notebooks | `GET /api/notebooks`, `POST /api/notebooks`, `POST /api/notebooks/import`, `GET /api/tags`, `GET /api/formats` |
| Editor | `GET|PATCH|DELETE /api/notebooks/{notebook_id}`, `POST .../{notebook_id}/duplicate`, `GET .../{notebook_id}/export`, `POST .../{notebook_id}/cells`, `PATCH|DELETE .../cells/{cell_id}`, `POST .../cells/{cell_id}/move`, `POST .../cells/{cell_id}/run/stream`, `POST .../{notebook_id}/run/stream`, `DELETE .../cells/{cell_id}/outputs`, `DELETE .../{notebook_id}/outputs` |
| Scratch run | `POST /api/run/stream` |
| Catalog | `GET /api/catalog`, `GET /api/catalog/tags`, `GET /api/catalog/status`, `GET /api/catalog/{entry_id}`, `POST /api/catalog/{entry_id}/inject` |
| Closures | `GET /api/closures/status`, `POST /api/closures`, `GET /api/closures/{closure_id}/nodes/{node}`, `GET /api/closures/{closure_id}/mermaid`, `GET /api/closures/{closure_id}/weights` |
| Diff | `GET /api/diff/status`, `POST /api/diff/derivations`, `POST /api/diff/closures` |
| Projects | `GET|POST /api/projects`, `GET /api/projects/templates`, `POST /api/projects/import`, `POST /api/projects/{name}/inspect`, `POST /api/projects/{name}/run` |
| Terminal | `GET|POST /api/terminal/sessions`, `GET|DELETE /api/terminal/sessions/{session_id}`, `POST .../exec`, `GET .../history`, `GET /api/terminal/commands`, `GET /api/terminal/status` |
| Settings | `GET /api/auth/sessions`, `DELETE /api/auth/sessions/{session_id}`, `GET|POST /api/auth/tokens`, `DELETE /api/auth/tokens/{token_id}`, `DELETE /api/auth/me` |

The two diff responses have no schema in the OpenAPI file. Write the types from `diff_derivations` and `diff_closures` in the fixtures:

```ts
type DerivationDiffResult = { root: DerivationDiff; summary: DiffSummary; warnings: string[] };
// DerivationDiff: a, b, identical, system, builder, args, outputs_added, outputs_removed,
//                 env: EnvChange[], sources: SourceChange[], inputs: InputChange[]
// EnvChange:  { key, kind, category, only_hashes, a, b, diff: { style, ops: {op,text}[], hunks, only_hashes, truncated } }
// InputChange:{ pname, kind, a, b, outputs_a, outputs_b, diff: DerivationDiff | null, shared }
// DiffSummary:{ compared, upgraded: {pname,from,to}[], downgraded, added: string[], removed: string[],
//               rebuilt, flags: {derivation,key}[], env_changed, sources_changed, stopped_early }
type ClosureDiffResult = {
  changes: { pname: string; kind: string; a_versions: string[]; b_versions: string[]; size_a: number; size_b: number; delta: number }[];
  counts: { added: number; removed: number; changed: number; rebuilt: number; unchanged: number };
  paths_a: number; paths_b: number; size_a: number; size_b: number; delta: number; warnings: string[];
};
```

## 7. Mock mode (required: your preview cannot run the Python backend)

When `BACKEND_URL` is unset, `app/api/[...path]/route.ts` serves the whole API from `nixstudio-fixtures.json`, copied to `src/lib/mock/`. The client code is **identical** in both modes: no `if (mock)` in any component.

- Keep state in server memory: notebooks, cells, revisions, terminal sessions, the signed-in user. **Do not rely on cookies**: the preview runs in an iframe where they may be blocked.
- Start signed out. The demo button signs in the demo user. In mock mode the provider buttons sign in a sample member directly, so member-only screens can be reviewed.
- Notebook create, edit, move, delete and run work. A wrong `revision` returns the 409 shape with `X-Current-Revision`.
- Runs stream real event-stream frames with a short delay between them. Unknown Nix code answers like `run_unknown_simulated`.
- Catalog uses `catalog_entries`; closures use `closure_samples`, computing node details (references, referrers, why-chain) from its edges; diffs, weights, terminal and search use their fixtures. Terminal lines without a fixture answer "command not found", exit code 127.
- A visible chip in the header says "Preview data" in this mode.
- Developer switches: `?mock=401|429|409|500|slow|empty` forces that state.

## 8. Site map

| Route | Access | Purpose |
|---|---|---|
| `/` | public | Landing |
| `/examples`, `/examples/[id]` | public | The curated catalog, read-only, from a bundled snapshot |
| `/docs`, `/docs/[slug]` | public | User documentation |
| `/architecture` | public | Arche and its seven principles |
| `/about`, `/changelog`, `/status` | public | Project, milestones, live health |
| `/privacy`, `/terms`, `/security`, `/accessibility` | public | Policies |
| `/sign-in` | public | Providers and demo |
| `/app` | signed in | Home |
| `/app/notebooks`, `/app/notebooks/[id]` | signed in | List and editor |
| `/app/catalog`, `/app/catalog/[id]` | signed in | Examples you can copy into notebooks |
| `/app/closures`, `/app/diff`, `/app/terminal` | signed in | The three tools |
| `/app/projects`, `/app/projects/[name]` | signed in with Google or GitHub | Flake projects in a real sandbox |
| `/app/settings` | signed in | Account, sessions, tokens |

The backend requires a session for every route outside sign-in, so **public pages never call the API**. They use content bundled in `src/content/`, taken from the fixtures.

Put the site name, repository URL, author and licence in one file, `src/content/site.ts`.

## 9. Public site

### 9.1 Header and footer

Header: logo; Examples, Docs, Architecture, GitHub; theme switch; "Sign in" (quiet) and "Start a demo" (amber). Sticky, solid background, hairline appears after scrolling. On phones, a sheet menu.

Footer: logo and one-line description; columns Product (Examples, Docs, Changelog, Status), Project (About, Architecture, GitHub, Licence), Policies (Privacy, Terms, Security, Accessibility); then "MIT licence. Created by TimelineTravelerSn86." and this exact sentence: **"Nix Studio is an independent open-source project. It is not affiliated with or endorsed by the NixOS Foundation."**

### 9.2 Landing page, in this order

**1. Hero**

```
+---------------------------------------------------------------+
| See what                          |  [ closure graph, 7       |
| Nix hides.        (amber line 2)  |    layers, interactive ]  |
| One supporting paragraph          |                           |
| [Start a demo]  [Sign in]         |                           |
| Small note under the buttons      |  caption under the graph  |
+---------------------------------------------------------------+
```

- H1: "See what Nix hides." (second line "Nix hides." in `--brand`).
- Paragraph: "A learning workbench for Nix, NixOS and flakes. Run cells, find out why a package is in your closure, compare two builds, and practise on a simulated NixOS machine."
- Buttons: "Start a demo" goes to `/sign-in?demo=1`; "Sign in"; text link "View the source".
- Note: "Nothing to install. A demo account needs no email and is erased after one day."
- Graph: the `sample:python` closure from the fixtures (19 packages, 7 layers, 146.4 MiB). Hover, focus or tap a node: its why-chain from the root turns amber and thicker, and a small card shows name, version, size and closure size. Keyboard: arrows move between nodes. A visually hidden table gives the same information.
- Caption: "sample:python, a built-in example. Its sizes are illustrative."
- On phones the graph goes under the text, turns top to bottom and shows names only for the highlighted chain.

**2. Four questions.** Four full-width rows that alternate text and an excerpt of the real interface (the same components as the app, with fixture data; anything that looks clickable must work):

- "How big is this, really?" Sizes, layers and the shortest reason a package is there. Export to JSON or Mermaid. Excerpt: node panel with a why-chain.
- "Why did my build change?" Which packages changed, which only rebuilt, and what it costs in bytes. Excerpt: the glibc 2.38-27 to 2.39-5 upgrade with the CFLAGS change.
- "What should I try next?" Nix and Bash cells with live output, revisions and 13 curated examples. Excerpt: a notebook cell.
- "Where can I practise safely?" A 36-command simulated shell with generations and rollback. Excerpt: terminal running `nix-shell -p cowsay`.

**3. "What is real and what is simulated."** A plain two-column table. Real: evaluation by Nix when the server has Nix installed; analysis and diffs of data you paste from your own machine. Simulated: the terminal machine; the built-in sample closures (invented sizes and hashes); the runner on a server without Nix, which only answers prepared examples.

**4. "For scripts and CI."** Scoped API tokens (read, write, run), export to `.ipynb`, `.json` and `.nix`, a documented OpenAPI contract. One `curl` example with a copy button.

**5. "Built on Arche."** The word ἀρχή set large in Noto Serif italic, two sentences (a small kernel of contracts, one place where the system is composed, modules that degrade instead of collapsing), a concentric five-ring drawing labelled Kernel, Engine, Platform, Nix Studio, Hosts and API, and a link to `/architecture`.

**6. Questions** (accordion, these answers):

- *Do I need Nix installed?* "No. Everything runs on the server, and you only need a browser."
- *Can I run my own Nix code?* "Yes, when the server has Nix installed. On a server without it, runs are simulated and only the prepared examples answer. Every result is labelled."
- *Is the terminal a real machine?* "No. It is a simulation built for practice. Nothing you type reaches a real system."
- *Can I run Bash cells?* "Signed-in accounts can. Whether they run for real or are simulated depends on the server. Demo accounts cannot."
- *What happens to demo data?* "The account, its notebooks and terminals are erased when it expires, after one day by default."
- *Is this an official NixOS project?* "No. It is an independent project."

**7. Closing band:** "Look inside a build." with "Start a demo".

No pricing, testimonials, logo wall or statistics beyond the facts above.

### 9.3 Other public pages

- **/examples:** the 13 entries grouped Beginner, Intermediate, Advanced, each with a "pure" or "needs nixpkgs" label. Detail shows cells with highlighted code and expected output, and "Open in your notebooks" (goes through sign-in).
- **/docs:** Getting started; Notebooks and cells; Closures (including `nix path-info --recursive --json $(which hello) > hello.json`); Comparing builds; The simulated terminal; API tokens; Running your own server (section 5). Left navigation, on-page contents, previous and next, copy buttons on code.
- **/architecture:** the ring drawing and the seven principles, each with one plain sentence: P1 Depend on contracts, not on implementations. P2 Every module has the same anatomy. P3 Reserve, do not require. P4 Compose in one place. P5 Degrade, do not collapse. P6 Be inspectable. P7 Fail early and say why.
- **/about:** why the project exists, who it is for, source and licence.
- **/changelog:** milestones newest first, without invented dates: sandboxing and telemetry; limits on cells and callers; fair rate limits; the system describes itself; real Nix and real search; a verified core; sign-in; catalog and simulated terminal; closures and diffs; live output; notebooks; running the first cell.
- **/status:** server component, revalidates every 30 s, reads `/health` (the fixture in mock mode). Show overall state and a friendly name and state per component (`nixstudio.runner` is "Code runner", and so on). **Never render `data`, paths or counts.** When only the runner is degraded because Nix is missing, say "Simulated mode: Nix is not installed on this server", which is not an outage. No invented uptime history.
- **/privacy:** drafted from what the code stores. Accounts: display name, email, avatar URL, provider and provider id, first and last sign-in. Sessions: hashed token, browser user agent, times. API tokens: name, scopes, hash, last characters. Notebooks and their outputs. Terminal sessions and closure analyses are held in memory only. One strictly necessary session cookie plus a short-lived one during sign-in. No analytics or trackers in this front end. Deleting the account erases notebooks and terminals.
- **/terms, /security:** short, plain drafts (acceptable use of a code runner; how to report a vulnerability through GitHub). Mark privacy and terms "Draft: to be reviewed by the operator before public launch".
- **/accessibility:** the target (WCAG 2.2 AA), what was tested, known gaps, how to report.
- **404:** tiny broken graph, "This path is not in the store.", links home and to the app. **Error pages:** what happened, retry, digest id.

## 10. The studio

### 10.1 Shell

```
+----------+--------------------------------------------------------+
| logo     | Notebooks / Learning let      [Search  Ctrl K] [chips] |
| Home     +--------------------------------------------------------+
| Notebooks|                                                        |
| Catalog  |  page                                                  |
| Closures |                                                        |
| Diff     |                                                        |
| Terminal |                                                        |
| Settings |                                                        |
+----------+--------------------------------------------------------+
```

- Sidebar 232 px, collapsible to icons; a drawer under 900 px.
- Runner chip from `GET /api/runner` (refresh every 30 s): "Nix" when real, "Simulated" in violet otherwise, with a popover showing bash, sandbox and queue.
- Demo accounts: a slim banner with the time left and what will be erased.
- **Command palette** (Ctrl or ⌘ K): go to any page; new notebook; analyse a closure; open terminal; switch theme; search notebooks through `GET /api/search` (debounced 200 ms), where a result opens `/app/notebooks/{id}#cell-{cell_id}`.
- `?` opens the shortcut sheet.

### 10.2 Sign-in

A centred panel beside a quiet version of the graph. Buttons only for returned providers, then "Start a demo" with the lifetime from `demo.ttl`, and a password field only if `needs_password`. Show `auth_error` messages: denied "Sign-in was cancelled."; invalid "That sign-in expired. Please try again."; provider "The provider did not respond. Please try again."

### 10.3 Home

Greeting by name; three actions (New notebook, Analyse a closure, Open terminal); five most recently updated notebooks; three beginner examples; one line of system state. A first-time user sees "Start with an example" as the main action.

### 10.4 Notebook list

Table on wide screens, list on narrow: title, tags, cell count, updated. Search, tag filter, sort, pagination (`limit`, `offset`, `total`). New, Import (drag and drop `.ipynb`, `.json`, `.nix`; show returned `warnings`), duplicate, delete with confirmation naming the notebook. Keep filters in the URL.

### 10.5 Notebook editor (the most important screen; give it the most care)

```
+---------------------------------------------------------------------+
| Title (editable)  [tags]        Saved   [Run all] [Export] [...]    |
+---------+-----------------------------------------------------------+
| Outline |  [ 1]  Markdown cell (rendered; Enter to edit)            |
| 1 Intro |  [ 2]  Nix | eval | JSON off        [Run] [up][down][del] |
| 2 let   |        let x = 2; in x * 21                               |
| 3 echo  |        ------------------------------------------         |
|         |        42                    exit 0   1.2 ms   Simulated  |
|         |        + Code   + Markdown                                |
+---------+-----------------------------------------------------------+
```

- Column max 860 px; outline hides under 1100 px.
- Cell header: execution count, kind (Nix, Bash, Markdown), mode (`eval` or `instantiate`), JSON output (eval only), run or stop, move, duplicate, delete (with undo toast, restoring by adding the cell again at the same index).
- Output: stdout; stderr clearly marked; exit code; duration; runner badge; notices for `timed_out`, `truncated` and `stored: false` ("Output not saved": the cell changed while it ran, or this server does not keep outputs). Long output is collapsed with "Show all". Render output as text, never HTML. Offer "Clear output".
- Run all streams events: highlight the running cell, keep a progress line, show skipped cells with `reason`, end with "3 ran, 1 failed, 1 skipped". Option "Stop on first error" (default on).
- Keyboard: Shift+Enter run and go to next; Ctrl/⌘+Enter run; Esc command mode; in command mode arrows or J/K select, Enter edit, A add above, B add below, D D delete, M Markdown, Y Nix; Ctrl/⌘+S save now.
- Reorder by buttons and drag (`/move` with `index`).
- Demo user on a Bash cell: run disabled with "Bash needs a signed-in account".
- Editor theme built from the tokens, both themes.

### 10.6 Catalog

Filters: text, level, needs, tags. Rows, not tiles. Detail: summary, read-only cells with `expected` output, related entries, "Open as new notebook" and "Add to notebook" (`/inject`, then go to the notebook and highlight the new cells). When `closure` or `diff` is set, link to those tools with the samples preselected.

### 10.7 Closure analyser

- Input tabs: **Sample** (from `status.samples`), **Store path** (disabled with the reason unless `nix_available`), **Paste or upload JSON** (show the `nix path-info` command with a copy button; show file size before sending).
- Summary: packages, total size, edges, completeness, `warnings`.
- Views, kept in the URL:
  - **Graph:** root on top, one row per entry of `layers` in the order given. Node width by label, a size bar proportional to the square root of size. Pan, zoom, fit, search-to-focus, edge mode reduced, all or none. Selecting a node turns its `why` chain amber and dims the rest. Draw at most 400 nodes; beyond that say how many are hidden and point to the table.
  - **Table:** name, version, size, closure size, referrers, depth; sortable; virtualised.
  - **Weight:** treemap from `/weights` (by package name), with the "other" bucket.
  - **Export:** Mermaid text from `/mermaid` (copy, download) and the JSON.
- Node panel: size, closure size and count, references, referrers, why-chain as breadcrumbs, deriver, missing references.
- A 404 on a node means the analysis expired: run it again with the same input and carry on.

### 10.8 Diff

- Two inputs, A and B, with the same three source types, and a one-click example: `sample:hello` against `sample:hello-patched`. Switch between **Derivations** and **Closures**.
- Derivations: first a sentence in plain language built from `summary`, then upgraded, downgraded, added, removed, rebuilt. Flag changes on top. Environment table by category with inline token highlights (insert, delete) and line hunks; rows with `only_hashes` collapsed and dimmed. Sources list. Expandable tree of changed inputs, marking `shared`.
- Closures: counts, size A, size B, signed delta, table sorted by absolute delta with a small diverging bar.
- "Copy summary" produces Markdown.

### 10.9 Terminal

- A custom component: scrollback, then `prompt` and an input. Always dark, in both themes.
- Tabs for sessions (up to 8), new (optional hostname: letters, digits, `-`, `_`, max 32), close.
- Up and down recall history; Tab completes command names; Ctrl+L clears the view; Ctrl+C clears the line. Disable input while a command runs.
- `stderr` in `--danger` only when `ok` is false; otherwise muted (Nix reports progress on stderr). Non-zero exit codes are shown. `ended: true` closes the tab with "Session ended". A 404 means the session expired: offer a new one.
- Side panel: the commands grouped (shell, text, nix, nixos) with usage, and "Try this" chips: `nix-env -iA nixos.hello && hello`, `nix-shell -p cowsay`, `sudo nixos-rebuild switch`, `help`.
- A permanent label: "Simulated machine. Nothing here touches a real system."
- On phones, keep the input above the keyboard and offer keys for Tab, up, down.

### 10.10 Projects

- List the flake projects of a sandbox; create one from a template or clone an `https://` repository.
- A project shows its outputs (packages, shells, apps, checks), its locked inputs and its files.
- Every action types a real Nix command into the project's terminal and opens it. Never run it unseen.
- Reading a flake evaluates it: do it on arrival and on request, never on window focus.
- Needs a workspace: a demo account gets the sign-in message.

### 10.11 Settings

- **Account:** avatar, name, email, provider, joined; demo expiry. "Delete account" asks the person to type their name, then shows what was erased.
- **Sessions:** browser, last seen, "this device"; revoke.
- **API tokens** (members): name, scopes with a sentence each, lifetime in days (default 90, max 365). Show the secret **once**, with copy and "I have saved it". List only `hint`, scopes, last use, expiry. Revoke with confirmation. Never put a secret in storage, the URL or logs.

## 11. States: design every one

For each data view build loading, empty, error, and success, plus offline where it matters.

- **Loading:** skeletons shaped like the content, shown after 150 ms; no full-page spinners.
- **Empty:** a tiny graph drawing, one sentence, one action. Notebooks: "No notebooks yet. Start from an example or write your own." Closures: "Analyse a closure to see what it is made of." with a "Try sample:python" button.
- **Error:** the message from the API in plain words, a retry, and a way out.
- **Simulated:** violet badge with the word "Simulated" and a tooltip saying what that means.
- **Rate limited:** countdown from `Retry-After`.
- **Destructive actions:** confirm only when it cannot be undone; otherwise act and offer undo.

## 12. Accessibility (WCAG 2.2 AA)

- Everything works with a keyboard; visible 2 px focus ring in `--link` with offset; skip link.
- Landmarks, one `h1` per page, ordered headings, labelled controls, errors tied to fields.
- Announce run start and end and save failures through a polite live region, not every output chunk.
- The code editor must not trap focus: Esc then Tab leaves it, and say so.
- Graphs have a text equivalent (table or list). Targets at least 24 px, 44 px on touch.
- Works at 200% zoom and at 320 px width without sideways page scrolling.
- Respect reduced motion and forced colours.
- Write layout with logical properties (`margin-inline-start`, not `margin-left`) and keep interface strings in one place, so Persian and right-to-left can be added later without a rewrite. English only for now. Code, terminal, graphs of paths and hashes stay left-to-right. When Persian is added, use Vazirmatn.

## 13. Performance budgets

- Lighthouse on `/`, mobile: Performance, Accessibility, Best Practices and SEO all at least 95.
- LCP under 2.5 s, INP under 200 ms, CLS under 0.05.
- Landing page: under 150 KB of JavaScript, gzipped. The headline is the LCP element and renders from the server; the hero graph is server-rendered SVG that hydrates for interaction.
- CodeMirror, React Flow, d3 and Markdown load only on the routes that use them. Check with the build output and report route sizes.
- Public pages are static. Long lists are virtualised.

## 14. Metadata and production files

- Per page: unique title ("Closures | Nix Studio"), description, canonical URL, Open Graph and Twitter card.
- `opengraph-image.tsx`: 1200×630, navy, mark, "See what Nix hides.", a small amber chain.
- `sitemap.ts`, `robots.ts` (disallow `/app`, `noindex` on it), `manifest.ts`, all icons, `theme-color` for both themes.
- JSON-LD `SoftwareSourceCode` on the landing page.
- `.env.example`: `BACKEND_URL`, `SITE_URL`. Validate at start-up with zod. No secret ever in a `NEXT_PUBLIC_` variable.
- README: screenshots, quick start in mock and real mode, architecture of the front end, deployment, keyboard shortcuts.

## 15. Security and privacy

- Headers: a nonce-based Content Security Policy set in `proxy.ts` (self; images also from `avatars.githubusercontent.com` and `lh3.googleusercontent.com`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a restrictive `Permissions-Policy`, HSTS in production. Apply `frame-ancestors 'none'` only when `SITE_URL` is set, so the builder's preview iframe still works.
- A nonce policy makes pages render per request. If that breaks the performance budget for public pages, use a static policy for them and the nonce policy under `/app`, and tell me.
- Never `dangerouslySetInnerHTML` with API data. Notebook Markdown is untrusted: no raw HTML, links get `rel="noopener noreferrer nofollow"`, allow only `http`, `https` and `mailto`.
- No analytics, ads or third-party scripts. No tokens in `localStorage`; only interface preferences there.

## 16. Tests and CI

- Vitest: stream parser (every chunk boundary), error parsing, autosave queue and 409 handling, byte and time formatting.
- Playwright against mock mode: landing to demo to notebook run; create, edit, reorder, export; closure sample to why-chain; diff example; terminal commands; theme switch; keyboard-only pass; axe checks on every route.
- A contract test that compares mock responses with the OpenAPI schemas.
- GitHub Actions: type check, lint, unit, build, end to end.

## 17. Phases

| # | Deliver | Done when |
|---|---|---|
| 0 | A short plan: route list, component list, anything unclear. No code | I approve |
| 1 | Project, tokens, fonts, themes, logo, icons, primitives, a `/design` page showing them (remove before launch) | Both themes correct, contrast checked |
| 2 | API client, generated types, errors, stream parser, mock server, unit tests | Tests pass |
| 3 | Sign-in, studio shell, command palette, home | Demo sign-in works end to end |
| 4 | Notebook list and editor | Edit, autosave, 409, run, run all, stop, import, export |
| 5 | Catalog, closures, diff | Sample flows work |
| 6 | Terminal and settings | All states covered |
| 7 | Landing and public pages, copy, metadata, social image | Budgets met |
| 8 | Accessibility and performance pass, end-to-end tests, Docker, CI, README | Checklist of section 19 is green |

After each phase report: what was built, what you checked and how, what is left, and any place where the backend behaves differently from this spec. Report a check only if you ran it.

## 18. Never

- Invent or change an endpoint, field or response shape.
- Edit, rewrite or re-implement the backend.
- Add a database, Firebase, another auth provider or a Gemini or other AI feature. Sign-in is the backend's.
- Add `three` or any 3D library.
- Use the NixOS snowflake, or suggest endorsement by the NixOS Foundation.
- Invent users, testimonials, metrics, awards or uptime.
- Hide that something is simulated.
- Render API or user text as HTML.
- Use raw hex colours in components.
- Leave `TODO`, placeholder text or dead controls.

## 19. Release checklist

- [ ] `npm run build`, type check, lint and all tests pass.
- [ ] Mock mode and real mode both work, with no code change between them.
- [ ] Against the real backend: live output appears line by line through the proxy; a run longer than 30 s completes; a paste over 10 MB arrives whole; sign-in, demo, 409 and 429 behave as described.
- [ ] Every screen checked at 320, 768, 1280 and 1920 px, in both themes, by keyboard.
- [ ] Every state of section 11 exists.
- [ ] No console errors or hydration warnings.
- [ ] Performance budgets met, with the numbers reported.

## Your first reply

Confirm that you can read the OpenAPI file and the fixtures by naming the number of operations and three fixture keys. Then give the phase 0 plan. Do not write code yet.
