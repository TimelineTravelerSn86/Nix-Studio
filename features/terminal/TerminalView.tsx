'use client';

import { useEffect, useRef, useState } from 'react';
import '@xterm/xterm/css/xterm.css';

type Status = 'Starting your workspace' | 'Connected' | 'Disconnected';

export function TerminalView() {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>('Starting your workspace');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let closed = false;
    let cleanup = () => {};
    setStatus('Starting your workspace');
    setError('');

    (async () => {
      const [{ Terminal }, { FitAddon }] = await Promise.all([
        import('@xterm/xterm'),
        import('@xterm/addon-fit'),
      ]);
      const res = await fetch('/api/workspace/tickets', { method: 'POST', credentials: 'same-origin' });
      if (!res.ok) {
        throw new Error(
          res.status === 401 || res.status === 403
            ? 'Sign in with Google or GitHub to use a workspace.'
            : `The server could not open a workspace (HTTP ${res.status}).`,
        );
      }
      const { ticket } = await res.json();
      if (closed || !host.current) return;

      const term = new Terminal({
        cursorBlink: true,
        fontSize: 14,
        fontFamily: '"JetBrains Mono", ui-monospace, monospace',
        theme: { background: '#0b1220', foreground: '#dbe4f3', cursor: '#f5b942' },
      });
      const fit = new FitAddon();
      term.loadAddon(fit);
      term.open(host.current);

      const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(
        process.env.NEXT_PUBLIC_WORKSPACE_WS_URL ?? `${scheme}://${location.host}/api/workspace/terminal`,
      );
      ws.binaryType = 'arraybuffer';
      const send = (message: object) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
      };
      const resize = () => {
        fit.fit();
        send({ type: 'resize', rows: term.rows, cols: term.cols });
      };
      ws.onopen = () => {
        send({ ticket });
        resize();
        term.focus();
      };
      ws.onmessage = (event) => {
        setStatus('Connected');
        term.write(new Uint8Array(event.data as ArrayBuffer));
      };
      ws.onclose = () => setStatus('Disconnected');
      term.onData((data) => send({ type: 'input', data }));
      const observer = new ResizeObserver(resize);
      observer.observe(host.current);
      cleanup = () => {
        observer.disconnect();
        ws.onclose = null;
        ws.close();
        term.dispose();
      };
    })().catch((e: Error) => {
      if (closed) return;
      setError(e.message);
      setStatus('Disconnected');
    });

    return () => {
      closed = true;
      cleanup();
    };
  }, [attempt]);

  return (
    <section className="flex h-[calc(100dvh-8rem)] min-h-80 flex-col gap-3" aria-label="Workspace terminal">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">Terminal</h1>
        <div className="flex items-center gap-3 text-sm">
          <span role="status">{status}</span>
          {status === 'Disconnected' && (
            <button type="button" className="rounded border px-3 py-1" onClick={() => setAttempt((n) => n + 1)}>
              Reconnect
            </button>
          )}
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <div ref={host} className="min-h-0 flex-1 overflow-hidden rounded-lg bg-[#0b1220] p-2" />
    </section>
  );
}
