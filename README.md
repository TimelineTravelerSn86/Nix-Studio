# Nix Studio

A learning workbench for Nix, NixOS and flakes. Run cells, inspect runtime closures and why-chains, compare derivations and closures, and practise safely in a simulated NixOS terminal.

> **Disclaimer:** Nix Studio is an independent open-source project. It is not affiliated with or endorsed by the NixOS Foundation.

## Quick start

### Mock preview mode (default)

When `BACKEND_URL` is unset, `app/api/[...path]/route.ts` serves the entire API from bundled fixture data (`lib/mock/nixstudio-fixtures.json`) in server memory.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`, click **Start a demo**, and explore the workbench. The header displays a **Preview data** chip while mock mode is active.

Developer error-state switches work via query string: `?mock=401|429|409|500|slow|empty`.

### Real backend mode

Point `BACKEND_URL` to a running Nix Studio backend (no code changes needed):

```bash
BACKEND_URL=http://localhost:8000 SITE_URL=http://localhost:3000 npm run dev
```

Configure OAuth redirect URLs on the backend to match:

```bash
ARCHE_AUTH_PUBLIC_URL=https://your-host.example
ARCHE_AUTH_FRONTEND_URL=https://your-host.example
```

## Production deployment

Build and run with Docker Compose (routes `/api/*` unbuffered straight to `api:8000` for live SSE output, allows 35 MB uploads for closure JSON, and blocks `/health*` and `/metrics`):

```bash
SITE_URL=https://your-host.example docker compose up --build
```

## Front-end architecture

- `app/(marketing)/` — static public site (`/`, `/examples`, `/docs`, `/architecture`, `/about`, `/changelog`, `/status`, policies). Never calls `/api/*`.
- `app/(studio)/app/` — authenticated workbench (`/app`, notebooks, catalog, closures, diff, terminal, settings).
- `app/api/[...path]/route.ts` — mock API handler used only when `BACKEND_URL` is unset.
- `features/` — domain views for auth, notebooks, catalog, closures, diff, terminal and settings.
- `components/` — design-system primitives, shell, CodeMirror wrapper, React Flow & d3 graph visualisations, and landing excerpts.
- `lib/api/` — typed OpenAPI client, error parser (FastAPI 422 / 409 / 429), and CRLF-safe SSE parser.
- `lib/mock/` — in-memory mock store, BFS closure analyser, and simulated runner/terminal backed by `nixstudio-fixtures.json`.
- `content/` — site config and bundled public catalog, docs, principles and FAQs.

## Keyboard shortcuts

| Context | Keys | Action |
|---|---|---|
| Global | `Ctrl/⌘ + K` | Open command palette |
| Global | `?` | Open shortcut sheet |
| Editor | `Ctrl/⌘ + Enter` | Run cell |
| Editor | `Shift + Enter` | Run cell and select next |
| Editor | `Ctrl/⌘ + S` | Save pending changes now |
| Editor | `Esc` | Enter command mode (leaves editor focus) |
| Command mode | `J` / `K` or arrows | Select previous / next cell |
| Command mode | `Enter` | Edit selected cell |
| Command mode | `A` / `B` | Add cell above / below |
| Command mode | `M` / `Y` | Switch cell to Markdown / Nix |
| Command mode | `D D` | Delete selected cell (with undo) |
| Terminal | `Up` / `Down` | Recall command history |
| Terminal | `Tab` | Complete command name |
| Terminal | `Ctrl + L` | Clear terminal view |
| Terminal | `Ctrl + C` | Clear current line |

## Checks and tests

```bash
npm run lint
npm run build
npx tsx --test lib/api/sse.test.ts lib/api/errors.test.ts lib/mock/store.test.ts
```

## Licence

MIT licence. Created by TimelineTravelerSn86.
