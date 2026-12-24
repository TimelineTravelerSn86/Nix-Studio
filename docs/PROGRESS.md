# Nix Studio Front-End Progress

All phases (0–8) are implemented, type-checked, linted, unit-tested, and browser-verified in mock preview mode.

## Completed Phases
- **Phase 0 & 1**: Project setup, Next.js 15 config (`compress: false`, `proxyTimeout: 120_000`, `BACKEND_URL` rewrites), Tailwind v4 light/dark design tokens, Google fonts (`Space Grotesk`, `IBM Plex Sans`, `JetBrains Mono`, `Noto Serif` italic `greek-ext`), `<Logo />`, `<MiniGraph />`, primitives, `<SafeMarkdown />`, `middleware.ts` security headers.
- **Phase 2**: OpenAPI-derived TypeScript types (`lib/api/types.ts`), FastAPI 422/409/429 error parser (`lib/api/errors.ts`), CRLF/chunk-boundary SSE parser (`lib/api/sse.ts`), formatting helpers (`lib/format/format.ts`), typed API client (`lib/api/client.ts`), in-memory mock backend (`lib/mock/store.ts` + `app/api/[...path]/route.ts`) driven by `nixstudio-fixtures.json`.
- **Phase 3**: Public header/footer, collapsible studio shell with runner popover + demo expiry banner + `Ctrl+K` command palette + `?` shortcut sheet, Sign-in flow (`/sign-in`), Studio Home (`/app`).
- **Phase 4**: Notebooks list (`/app/notebooks`) with URL filters, import warnings, duplicate/delete; Notebook editor (`/app/notebooks/[id]`) with CodeMirror 6, sequential revision write queue, 409 conflict modal, rAF-batched SSE streaming output, Run all + Stop + skipped reasons, undo toast delete, drag/button reorder, keyboard command mode.
- **Phase 5**: Curated Catalog list/detail (`/app/catalog`, `/app/catalog/[id]`), Closure analyser (`/app/closures`) with React Flow layered graph, d3 treemap, table, Mermaid/JSON export, and why-chain inspector; Diff viewer (`/app/diff`) for Derivations and Closures.
- **Phase 6**: Always-dark simulated Terminal (`/app/terminal`) with up to 8 session tabs, history recall, Tab completion, Ctrl+L/C, grouped command panel, mobile keys; Settings (`/app/settings`) for Account deletion, Sessions revocation, and scoped API tokens shown once.
- **Phase 7**: Public static site (`/`, `/examples`, `/examples/[id]`, `/docs`, `/docs/[slug]`, `/architecture`, `/about`, `/changelog`, `/status`, `/privacy`, `/terms`, `/security`, `/accessibility`), interactive server-renderable `HeroClosureGraph` (`sample:python`), `ArcheRings`, `opengraph-image.tsx`, `sitemap.ts`, `robots.ts` (disallow `/app`), `manifest.ts`, `not-found.tsx`, `error.tsx`, `global-error.tsx`, Zod env validation (`lib/env.ts`).
- **Phase 8**: `Dockerfile`, `compose.yaml` (Caddy unbuffered `/api/*` + blocks `/health*` & `/metrics`), `README.md`, static hygiene audit, `node:test` unit tests, production build & lint, and Playwright visual/functional verification in dark, light, and mobile (390×844) viewports.

## Notes on Next.js 15 Runtime
- The workspace uses Next.js 15.5.x, so CSP and security headers are enforced in `/middleware.ts` rather than Next.js 16's `proxy.ts`, and `experimental.proxyClientMaxBodySize` (Next.js 16-only) is omitted while keeping `compress: false` and `proxyTimeout: 120_000`.
