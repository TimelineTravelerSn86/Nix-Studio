import fixtures from '@/lib/mock/nixstudio-fixtures.json';
import type { ClosureOut, DerivationDiffResult, EntryOut, HealthResponse } from '@/lib/api/types';

// Bundled read-only catalog snapshot (public pages never call /api/*)
const rawCatalogEntries = (fixtures.catalog_entries ?? {}) as Record<string, EntryOut>;

export const BUNDLED_CATALOG: EntryOut[] = Object.values(rawCatalogEntries);

export function getBundledCatalogEntry(id: string): EntryOut | undefined {
  return rawCatalogEntries[id];
}

// Bundled sample:python closure for the interactive landing hero
export const PYTHON_CLOSURE_SAMPLE = (fixtures.closure_samples as unknown as Record<string, ClosureOut>)
  .python;

// Bundled derivation diff excerpt for the landing page
export const GLIBC_DIFF_EXCERPT = fixtures.diff_derivations.response as unknown as DerivationDiffResult;

// Bundled health snapshot used only by /status in mock mode
export const BUNDLED_HEALTH = fixtures.health.response as unknown as HealthResponse;

// Friendly component labels for /status (never expose internal paths, data or counts)
export const FRIENDLY_COMPONENT_NAMES: Record<string, string> = {
  'arche.settings': 'Configuration',
  'arche.logging': 'Logging',
  'arche.pool': 'Worker pool',
  'arche.ext.database': 'Database',
  'arche.telemetry': 'Metrics',
  'arche.limits': 'Rate limits',
  'nixstudio.runner': 'Code runner',
  'nixstudio.notebooks': 'Notebooks',
  'nixstudio.nix': 'Nix integration',
  'nixstudio.closure': 'Closure analyser',
  'nixstudio.diff': 'Build diff',
  'nixstudio.catalog': 'Example catalog',
  'nixstudio.terminal': 'Simulated terminal',
  'nixstudio.auth': 'Authentication',
};

export interface ArchePrinciple {
  code: string;
  title: string;
  description: string;
}

export const ARCHE_PRINCIPLES: ArchePrinciple[] = [
  {
    code: 'P1',
    title: 'Depend on contracts, not on implementations.',
    description: 'Modules talk through small, typed interfaces so parts can be swapped or tested in isolation.',
  },
  {
    code: 'P2',
    title: 'Every module has the same anatomy.',
    description: 'Consistent lifecycle hooks make it easy to inspect, start, stop and reason about any component.',
  },
  {
    code: 'P3',
    title: 'Reserve, do not require.',
    description: 'Optional capabilities like Nix or OAuth plug in when configured rather than blocking startup.',
  },
  {
    code: 'P4',
    title: 'Compose in one place.',
    description: 'A single assembly step wires services together, keeping dependencies visible and explicit.',
  },
  {
    code: 'P5',
    title: 'Degrade, do not collapse.',
    description: 'When Nix is missing on a server, runs clearly shift to simulated mode while the rest stays usable.',
  },
  {
    code: 'P6',
    title: 'Be inspectable.',
    description: 'Health, runner capabilities and module states describe themselves cleanly without guesswork.',
  },
  {
    code: 'P7',
    title: 'Fail early and say why.',
    description: 'Bad configuration, stale revisions and invalid inputs are rejected clearly with actionable messages.',
  },
];

export const CHANGELOG_MILESTONES: { title: string; detail: string }[] = [
  {
    title: 'Sandboxing and telemetry',
    detail: 'Added sandboxed runner isolation reporting, request tracing and internal metrics collectors.',
  },
  {
    title: 'Limits on cells and callers',
    detail: 'Enforced payload caps on code runs, cell sizes, imports, closure pastes and terminal lines.',
  },
  {
    title: 'Fair rate limits',
    detail: 'Introduced per-caller admission limits with Retry-After headers so shared servers stay responsive.',
  },
  {
    title: 'The system describes itself',
    detail: 'Published live component health and capability impact metadata through /health.',
  },
  {
    title: 'Real Nix and real search',
    detail: 'Connected real nix-instantiate evaluation and full-text notebook search across titles, tags and cells.',
  },
  {
    title: 'A verified core',
    detail: 'Formalised module contracts, revision checks and OpenAPI documentation across the backend.',
  },
  {
    title: 'Sign-in',
    detail: 'Added session authentication, expiring demo accounts and scoped personal API tokens.',
  },
  {
    title: 'Catalog and simulated terminal',
    detail: 'Shipped 13 curated Nix examples and a 36-command simulated NixOS terminal with generations.',
  },
  {
    title: 'Closures and diffs',
    detail: 'Built dependency graph layering, shortest why-chains, weight breakdowns and derivation/closure diffs.',
  },
  {
    title: 'Live output',
    detail: 'Streamed cell and notebook execution events line by line over Server-Sent Events.',
  },
  {
    title: 'Notebooks',
    detail: 'Added persistent notebooks with Markdown, Nix and Bash cells, revisions, import and export.',
  },
  {
    title: 'Running the first cell',
    detail: 'Evaluated the first Nix expression end to end through the runner contract.',
  },
];

export const LANDING_FAQS: { q: string; a: string }[] = [
  {
    q: 'Do I need Nix installed?',
    a: 'No. Everything runs on the server, and you only need a browser.',
  },
  {
    q: 'Can I run my own Nix code?',
    a: 'Yes, when the server has Nix installed. On a server without it, runs are simulated and only the prepared examples answer. Every result is labelled.',
  },
  {
    q: 'Is the terminal a real machine?',
    a: 'No. It is a simulation built for practice. Nothing you type reaches a real system.',
  },
  {
    q: 'Can I run Bash cells?',
    a: 'Signed-in accounts can. Whether they run for real or are simulated depends on the server. Demo accounts cannot.',
  },
  {
    q: 'What happens to demo data?',
    a: 'The account, its notebooks and terminals are erased when it expires, after one day by default.',
  },
  {
    q: 'Is this an official NixOS project?',
    a: 'No. It is an independent project.',
  },
];

export interface DocSection {
  heading: string;
  id: string;
  paragraphs: string[];
  code?: { language: string; label?: string; content: string };
  list?: string[];
}

export interface DocArticle {
  slug: string;
  title: string;
  summary: string;
  sections: DocSection[];
}

export const DOC_ARTICLES: DocArticle[] = [
  {
    slug: 'getting-started',
    title: 'Getting started',
    summary: 'Sign in with a demo account and run your first Nix cell in under a minute.',
    sections: [
      {
        id: 'what-you-need',
        heading: 'What you need',
        paragraphs: [
          'You only need a web browser. Nix Studio runs evaluations and analyses on the server, so nothing needs to be installed on your computer.',
          'When a server does not have Nix installed, it runs in simulated mode and labels every output clearly. You can still browse all 13 examples, inspect built-in closure graphs, compare derivations and practise in the simulated terminal.',
        ],
      },
      {
        id: 'demo-accounts',
        heading: 'Using a demo account',
        paragraphs: [
          'Choose "Start a demo" on the sign-in screen to open a temporary workspace with no email required. Demo accounts expire automatically (after one day by default), erasing notebooks and terminal sessions when they end.',
          'Demo accounts can run Nix cells and use all analysis tools. Bash cells and API tokens require a signed-in member account.',
        ],
      },
      {
        id: 'finding-your-way',
        heading: 'Finding your way around',
        paragraphs: [
          'Press Ctrl+K (or ⌘+K on macOS) anywhere in the studio to jump between pages, create a notebook, switch themes or search inside your notebooks. Press ? to open the keyboard shortcut sheet.',
        ],
      },
    ],
  },
  {
    slug: 'notebooks-and-cells',
    title: 'Notebooks and cells',
    summary: 'Combine Markdown notes with executable Nix and Bash cells, backed by revision-safe autosave.',
    sections: [
      {
        id: 'cell-types',
        heading: 'Cell types',
        paragraphs: [
          'Each notebook contains an ordered list of cells of three types: Markdown for explanations, Nix for expressions (`eval`) or derivation instantiation (`instantiate`), and Bash for shell snippets (member accounts only).',
          'For Nix `eval` cells, enable JSON output to pass `--json` to `nix-instantiate` and inspect structured attribute sets.',
        ],
      },
      {
        id: 'autosave-revisions',
        heading: 'Revisions and conflict protection',
        paragraphs: [
          'Every edit debounces for 700 ms and sends sequentially through a single write queue using the latest notebook revision. If another tab or script edits the same notebook, the server responds with HTTP 409 and the editor lets you choose "Keep mine" or "Use theirs".',
          'Running a cell always flushes pending edits first so the runner executes exactly what you see on screen.',
        ],
      },
      {
        id: 'shortcuts',
        heading: 'Keyboard workflow',
        paragraphs: ['The editor supports both mouse controls and fast keyboard navigation:'],
        list: [
          'Ctrl/⌘ + Enter: run the current cell.',
          'Shift + Enter: run the current cell and move to the next one.',
          'Esc: leave the code editor into command mode (Tab then moves focus onward).',
          'In command mode: J/K or arrows select cells, Enter edits, A/B add above or below, M/Y switch between Markdown and Nix, D D deletes with undo.',
          'Ctrl/⌘ + S: save pending changes immediately.',
        ],
      },
    ],
  },
  {
    slug: 'closures',
    title: 'Closures',
    summary: 'Export a runtime closure from your own machine and inspect its layers, weights and why-chains.',
    sections: [
      {
        id: 'export-from-nix',
        heading: 'Export closure JSON from your machine',
        paragraphs: [
          'Run `nix path-info` on any machine with Nix installed to capture the full closure of a built package, then paste or upload the JSON file in the Closure analyser.',
        ],
        code: {
          language: 'bash',
          label: 'Generate closure JSON',
          content: 'nix path-info --recursive --json $(which hello) > hello.json',
        },
      },
      {
        id: 'reading-the-graph',
        heading: 'Reading the graph and why-chain',
        paragraphs: [
          'The root package appears at the top, followed by each dependency layer below it. Selecting any node highlights the shortest reference path from the root in amber — answering "why is this package in my closure?" at a glance.',
          'Graphs draw up to 400 nodes so browsers stay responsive. Larger closures remain fully inspectable in the sortable Table and Weight treemap views, or exported as Mermaid or JSON.',
        ],
      },
    ],
  },
  {
    slug: 'comparing-builds',
    title: 'Comparing builds',
    summary: 'Diff two derivations to find flag changes, or diff two closures to measure byte impact.',
    sections: [
      {
        id: 'derivations-vs-closures',
        heading: 'Derivations vs closures',
        paragraphs: [
          'Use Derivations mode when you want to know why a rebuild happened: upgraded, downgraded, added or removed inputs, compiler flag changes like CFLAGS or configureFlags, and source differences.',
          'Use Closures mode when you want to know what changed in the final runtime footprint: added or removed packages, version changes, rebuilds and exact signed byte deltas.',
        ],
      },
      {
        id: 'only-hashes',
        heading: 'Filtering noisy hash changes',
        paragraphs: [
          'When a build input changes, dozens of environment variables may change only in their 32-character store hashes. Those rows are collapsed and dimmed by default so real changes like flags stand out immediately.',
        ],
      },
    ],
  },
  {
    slug: 'simulated-terminal',
    title: 'The simulated terminal',
    summary: 'Practise Nix and NixOS commands, generations and rollback with zero risk.',
    sections: [
      {
        id: 'what-it-simulates',
        heading: 'What it simulates',
        paragraphs: [
          'The terminal provides a safe, in-memory simulated NixOS machine with 36 commands grouped under shell, text, nix and nixos. It supports up to 8 concurrent session tabs with custom hostnames, command history (Up/Down), Tab completion, `Ctrl+L` to clear the view and `Ctrl+C` to clear the line.',
          'You can install packages with `nix-env -iA nixos.hello`, enter temporary shells with `nix-shell -p cowsay`, try `nix repl`, and run `sudo nixos-rebuild switch` to create new generations.',
        ],
      },
      {
        id: 'honest-label',
        heading: 'Nothing leaves the simulation',
        paragraphs: [
          'The terminal never executes on a real operating system or touches a real Nix store. Standard error appears in muted text for normal Nix progress output and in red only when a command fails with a non-zero exit code.',
        ],
      },
    ],
  },
  {
    slug: 'api-tokens',
    title: 'API tokens',
    summary: 'Create scoped personal tokens for scripts, exports and CI pipelines.',
    sections: [
      {
        id: 'scopes',
        heading: 'Available scopes',
        paragraphs: ['Each token carries only the scopes you choose when creating it:'],
        list: [
          'read: inspect notebooks, catalog entries, closures, diffs and search results.',
          'write: create, update, import and delete notebooks and cells.',
          'run: execute cells and interact with terminal sessions.',
        ],
      },
      {
        id: 'curl-example',
        heading: 'Using a token with curl',
        paragraphs: [
          'Pass the token in the standard Authorization Bearer header. Secrets are shown exactly once at creation and are never stored in the browser.',
        ],
        code: {
          language: 'bash',
          label: 'List notebooks',
          content: `curl -H "Authorization: Bearer $NIXSTUDIO_TOKEN" \\
  https://your-host.example/api/notebooks`,
        },
      },
    ],
  },
  {
    slug: 'running-your-own-server',
    title: 'Running your own server',
    summary: 'Deploy the Nix Studio frontend in front of the Python backend with Docker or Node.',
    sections: [
      {
        id: 'env-vars',
        heading: 'Environment variables',
        paragraphs: [
          'The frontend reads two optional server variables: `BACKEND_URL` points to the running Nix Studio API (when unset, mock preview mode runs automatically), and `SITE_URL` sets the public canonical URL and enables strict `frame-ancestors \'none\'` CSP headers.',
        ],
        code: {
          language: 'bash',
          label: '.env',
          content: `BACKEND_URL=http://api:8000
SITE_URL=https://nixstudio.example`,
        },
      },
      {
        id: 'backend-oauth-settings',
        heading: 'Backend OAuth callbacks',
        paragraphs: [
          'When deploying behind a reverse proxy with sign-in enabled, configure the backend with matching public and frontend URLs so provider callbacks return safely to the studio:',
        ],
        code: {
          language: 'bash',
          label: 'Backend settings',
          content: `ARCHE_AUTH_PUBLIC_URL=https://nixstudio.example
ARCHE_AUTH_FRONTEND_URL=https://nixstudio.example`,
        },
      },
      {
        id: 'proxy-rules',
        heading: 'Reverse proxy notes',
        paragraphs: [
          'Route `/api/*` straight to the backend service without response buffering so Server-Sent Events stream line by line, allow request bodies up to 35 MB for closure uploads, set proxy timeouts above 60 s, and block public access to `/health*` and `/metrics` if you prefer not to expose them directly.',
        ],
      },
    ],
  },
];
