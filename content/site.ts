export const siteConfig = {
  name: 'Nix Studio',
  tagline: 'See what Nix hides.',
  description: 'A learning workbench for Nix, NixOS and flakes.',
  repoUrl: 'https://github.com/TimelineTravelerSn86/ArcheSolution-Nix-Studio',
  author: 'TimelineTravelerSn86',
  licence: 'MIT',
  licenceUrl: 'https://github.com/TimelineTravelerSn86/ArcheSolution-Nix-Studio/blob/main/LICENSE',
  issuesUrl: 'https://github.com/TimelineTravelerSn86/ArcheSolution-Nix-Studio/issues',
  securityUrl: 'https://github.com/TimelineTravelerSn86/ArcheSolution-Nix-Studio/security/advisories/new',
  disclaimer:
    'Nix Studio is an independent open-source project. It is not affiliated with or endorsed by the NixOS Foundation.',
  archeName: 'Arche',
  archeGreek: 'ἀρχή',
  backendCommit: '94cdedf',
  siteUrl: process.env.SITE_URL || 'http://localhost:3000',
  backendConfigured: Boolean(process.env.BACKEND_URL),
} as const;

export const LIMITS = {
  codeBytes: 64 * 1024,
  cellBytes: 256 * 1024,
  titleChars: 200,
  tagChars: 40,
  importBytes: 5 * 1024 * 1024,
  closurePasteBytes: 32 * 1024 * 1024,
  terminalLineBytes: 4096,
  maxRunTimeoutSec: 60,
  maxTerminalSessions: 8,
  maxSandboxes: 3,
  maxGraphNodes: 400,
} as const;
