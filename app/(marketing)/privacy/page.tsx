import React from 'react';
import type { Metadata } from 'next';
import { StatusChip } from '@/components/ui/Primitives';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'What data Nix Studio stores and how it handles accounts, sessions and tokens.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-[740px] px-4 sm:px-6 py-12 space-y-8">
      <header className="space-y-3 border-b border-border pb-6">
        <StatusChip tone="warning">
          Draft: to be reviewed by the operator before public launch
        </StatusChip>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
          Privacy policy
        </h1>
        <p className="text-sm text-muted">
          Summarised directly from what the Nix Studio application stores.
        </p>
      </header>

      <section className="space-y-3 text-sm text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">Data stored on the server</h2>
        <ul className="list-disc ps-5 space-y-2">
          <li>
            <strong>Accounts:</strong> display name, email address (when provided),
            avatar URL, identity provider and provider ID, and first/last sign-in times.
          </li>
          <li>
            <strong>Sessions:</strong> a hashed session token, browser user agent, and
            creation/expiry timestamps.
          </li>
          <li>
            <strong>API tokens:</strong> token name, granted scopes, cryptographic hash,
            and trailing characters used as a hint. Raw secrets are never stored.
          </li>
          <li>
            <strong>Notebooks:</strong> notebook titles, tags, cell sources and saved
            outputs.
          </li>
          <li>
            <strong>In-memory only:</strong> simulated terminal sessions and uploaded
            closure analyses are held in server memory and expire automatically.
          </li>
        </ul>
      </section>

      <section className="space-y-3 text-sm text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">Cookies and tracking</h2>
        <p>
          Nix Studio uses one strictly necessary session cookie to keep you signed in,
          plus a short-lived cookie during OAuth sign-in. This front end includes no
          analytics scripts, advertising networks or third-party trackers. Only interface
          preferences (such as light or dark theme) are saved in browser storage.
        </p>
      </section>

      <section className="space-y-3 text-sm text-text/90 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-text">Deleting your data</h2>
        <p>
          You can delete your account from Settings at any time. Deleting an account
          erases its notebooks, cells, sessions, API tokens and open terminal sessions.
          Demo accounts are erased automatically when they expire.
        </p>
      </section>
    </div>
  );
}
