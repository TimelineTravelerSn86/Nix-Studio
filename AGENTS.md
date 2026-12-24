# AGENTS.md

Read `docs/SPEC.md` before changing anything.

## Hard rules (from SPEC section 18)

- Never invent or change an endpoint, field or response shape.
- Never edit, rewrite or re-implement the Python backend.
- Never add a database, Firebase, another auth provider, or a Gemini/AI feature. Sign-in is the backend's.
- Never add `three` or any 3D library.
- Never use the NixOS snowflake, or suggest endorsement by the NixOS Foundation.
- Never invent users, testimonials, metrics, awards or uptime.
- Never hide that something is simulated.
- Never render API or user text as HTML (no `dangerouslySetInnerHTML` with API/user data).
- Never use raw hex colours in components — use CSS custom property tokens only.
- Never leave `TODO`, placeholder text or dead controls.

## Conventions

- British spelling in interface copy (analyse, colour, licence).
- Sentence case everywhere. Verbs on buttons.
- Dark theme is default; light theme is first-class.
- All icons from `lucide-react` (no custom SVG icons; only the logo mark and dependency graph motif use inline SVG).
- Verify with `npm run build`, lint, and unit tests.
