import type { Metadata } from 'next';
import { TerminalView } from '@/features/terminal/TerminalView';

export const metadata: Metadata = {
  title: 'Terminal',
  description: 'Run real Nix commands in isolated sandboxes, inspect live stats, and edit workspace files.',
};

export default function TerminalPage() {
  return <TerminalView />;
}
