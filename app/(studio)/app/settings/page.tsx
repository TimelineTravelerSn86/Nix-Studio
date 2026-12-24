import type { Metadata } from 'next';
import { SettingsView } from '@/features/settings/SettingsView';

export const metadata: Metadata = {
  title: 'Settings',
  description: 'Manage your Nix Studio account, sessions and API tokens.',
};

export default function SettingsPage() {
  return <SettingsView />;
}
