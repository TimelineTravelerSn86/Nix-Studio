import type { Metadata } from 'next';
import { TerminalView } from '@/features/terminal/TerminalView';

export const metadata: Metadata = {
  title: 'Terminal',
  description: 'Practise Nix and NixOS commands in a simulated shell.',
};

export default function TerminalPage() {
  return <TerminalView />;
}
