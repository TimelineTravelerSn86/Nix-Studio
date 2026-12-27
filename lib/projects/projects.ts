import type { ProjectAction, ProjectOutputOut } from '@/lib/api/types';

/** The same rule as the server's: a project name is also a folder name. */
export const PROJECT_NAME_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;

export const OUTPUT_GROUPS: {
  kind: ProjectOutputOut['kind'];
  title: string;
  actions: { action: ProjectAction; label: string }[];
}[] = [
  {
    kind: 'packages',
    title: 'Packages',
    actions: [
      { action: 'build', label: 'Build' },
      { action: 'run', label: 'Run' },
    ],
  },
  { kind: 'devShells', title: 'Development shells', actions: [{ action: 'develop', label: 'Open shell' }] },
  { kind: 'apps', title: 'Apps', actions: [{ action: 'run', label: 'Run' }] },
  { kind: 'checks', title: 'Checks', actions: [] },
];

export function nameFromRepository(url: string): string {
  const path = url.trim().replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/\.git$/, '');
  return (path.split('/').pop() ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 40)
    .replace(/-+$/, '');
}
