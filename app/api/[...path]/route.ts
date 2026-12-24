import { NextRequest, NextResponse } from 'next/server';
import {
  computeNodeDetail,
  computeWeights,
  createNewNotebook,
  createTerminalSession,
  fixtures,
  generateMermaid,
  getCatalogEntriesArray,
  getCatalogSummariesArray,
  getMockState,
  makeEmptyCell,
  notebookToSummary,
  simulateRun,
  simulateTerminalExec,
} from '@/lib/mock/store';
import type {
  CellType,
  ClosureOut,
  EvalMode,
  NotebookOut,
  SearchHitOut,
} from '@/lib/api/types';

export const dynamic = 'force-dynamic';

function sseResponse(frames: { id: number; event: string; data: unknown }[], delayMs = 90) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      for (const frame of frames) {
        const chunk = `id: ${frame.id}\nevent: ${frame.event}\ndata: ${JSON.stringify(frame.data)}\n\n`;
        controller.enqueue(encoder.encode(chunk));
        if (delayMs > 0) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

function jsonError(status: number, detail: unknown, headers?: Record<string, string>) {
  return NextResponse.json({ detail }, { status, headers });
}

function exportNotebook(nb: NotebookOut, format: string): { body: string; contentType: string; ext: string } {
  if (format === 'json') {
    return {
      body: JSON.stringify(nb, null, 2),
      contentType: 'application/json',
      ext: '.json',
    };
  }
  if (format === 'ipynb') {
    const ipynb = {
      nbformat: 4,
      nbformat_minor: 5,
      metadata: {
        title: nb.title,
        tags: nb.tags,
        kernelspec: { name: 'nix', display_name: 'Nix Studio', language: 'nix' },
      },
      cells: nb.cells.map((c) => ({
        cell_type: c.kind === 'markdown' ? 'markdown' : 'code',
        metadata: { kind: c.kind, mode: c.mode, json_output: c.json_output },
        source: c.source.split('\n').map((l, i, arr) => (i < arr.length - 1 ? `${l}\n` : l)),
        execution_count: c.execution_count,
        outputs: c.outputs.map((o) => ({ output_type: 'stream', name: o.stream, text: [o.text] })),
      })),
    };
    return {
      body: JSON.stringify(ipynb, null, 2),
      contentType: 'application/x-ipynb+json',
      ext: '.ipynb',
    };
  }
  const lines = [`# title: ${nb.title}`];
  if (nb.tags.length > 0) lines.push(`# tags: ${nb.tags.join(', ')}`);
  lines.push('');
  for (const c of nb.cells) {
    if (c.kind === 'markdown') {
      lines.push('# %% [markdown]');
      for (const l of c.source.split('\n')) lines.push(l ? `# ${l}` : '#');
    } else if (c.kind === 'bash') {
      lines.push('# %% bash');
      for (const l of c.source.split('\n')) lines.push(l ? `# ${l}` : '#');
    } else {
      lines.push('# %% nix');
      lines.push(c.source);
    }
    lines.push('');
  }
  return {
    body: lines.join('\n'),
    contentType: 'text/x-nix; charset=utf-8',
    ext: '.nix',
  };
}

async function handleRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const { path } = await context.params;
  const route = `/${path.join('/')}`;
  const method = req.method.toUpperCase();
  const sp = req.nextUrl.searchParams;
  const mockSwitch = sp.get('mock');

  if (mockSwitch === 'slow') {
    await new Promise((r) => setTimeout(r, 1200));
  } else if (mockSwitch === '401' && !route.startsWith('/auth/providers')) {
    return jsonError(401, 'sign in to continue');
  } else if (mockSwitch === '429') {
    return jsonError(429, 'too many requests (mock): try again in 10s', {
      'Retry-After': '10',
      'RateLimit-Limit': '10',
      'RateLimit-Remaining': '0',
    });
  } else if (mockSwitch === '409') {
    return jsonError(409, 'the notebook is at revision 99: someone else changed it', {
      'X-Current-Revision': '99',
    });
  } else if (mockSwitch === '500') {
    return jsonError(500, 'simulated server error for review');
  }

  const state = getMockState();

  // --- AUTH ---
  if (route === '/auth/providers' && method === 'GET') {
    return NextResponse.json({
      mode: 'required',
      providers: [
        {
          id: 'github',
          label: 'GitHub',
          login_url: '/api/auth/login/github',
        },
      ],
      demo: {
        enabled: true,
        ttl: 86400.0,
        needs_password: false,
      },
    });
  }

  const loginMatch = /^\/auth\/login\/([^/]+)$/.exec(route);
  if (loginMatch && method === 'GET') {
    const provider = decodeURIComponent(loginMatch[1] ?? 'github');
    const redirectTo = sp.get('redirect') || '/app';
    const ts = Date.now() / 1000;
    const user = {
      id: `member-${provider}-demo`,
      kind: 'member' as const,
      provider,
      name: 'Preview member',
      email: 'member@example.org',
      avatar_url: null,
      created_at: ts,
      expires_at: null,
    };
    const session = {
      id: `sess-${Math.random().toString(36).slice(2, 10)}`,
      agent: req.headers.get('user-agent') || 'Browser',
      created_at: ts,
      last_seen_at: ts,
      expires_at: ts + 86400 * 7,
      current: true,
    };
    state.currentUser = user;
    state.currentSession = session;
    state.sessions = [session];
    const safeRedirect =
      redirectTo.startsWith('/') && !redirectTo.startsWith('//') ? redirectTo : '/app';
    return NextResponse.redirect(new URL(safeRedirect, req.url), 302);
  }

  if (route === '/auth/demo' && method === 'POST') {
    const ts = Date.now() / 1000;
    const user = {
      id: `demo-${Math.random().toString(16).slice(2, 14)}`,
      kind: 'demo' as const,
      provider: 'demo',
      name: 'Demo contributor',
      email: null,
      avatar_url: null,
      created_at: ts,
      expires_at: ts + 86400.0,
    };
    const session = {
      id: `sess-${Math.random().toString(16).slice(2, 14)}`,
      agent: req.headers.get('user-agent') || 'Preview browser',
      created_at: ts,
      last_seen_at: ts,
      expires_at: ts + 86400.0,
      current: true,
    };
    state.currentUser = user;
    state.currentSession = session;
    state.sessions = [session];
    return NextResponse.json({ user, expires_at: user.expires_at }, { status: 201 });
  }

  if (route === '/auth/me' && method === 'GET') {
    if (!state.currentUser) {
      return jsonError(401, 'sign in to continue', { 'www-authenticate': 'Bearer' });
    }
    return NextResponse.json({
      user: state.currentUser,
      session: state.currentSession,
      mode: 'required',
      token: null,
    });
  }

  if (route === '/auth/me' && method === 'DELETE') {
    const nbCount = state.notebooks.size;
    const termCount = state.terminals.size;
    state.notebooks.clear();
    state.terminals.clear();
    state.tokens = [];
    state.sessions = [];
    state.currentUser = null;
    state.currentSession = null;
    return NextResponse.json({ erased: { notebooks: nbCount, terminal: termCount } });
  }

  if (route === '/auth/logout' && method === 'POST') {
    state.currentUser = null;
    state.currentSession = null;
    return new NextResponse(null, { status: 204 });
  }

  if (route === '/auth/sessions' && method === 'GET') {
    return NextResponse.json(state.sessions);
  }

  const sessDelMatch = /^\/auth\/sessions\/([^/]+)$/.exec(route);
  if (sessDelMatch && method === 'DELETE') {
    const id = decodeURIComponent(sessDelMatch[1] ?? '');
    state.sessions = state.sessions.filter((s) => s.id !== id);
    if (state.currentSession?.id === id) {
      state.currentSession = null;
      state.currentUser = null;
    }
    return new NextResponse(null, { status: 204 });
  }

  if (route === '/auth/tokens' && method === 'GET') {
    if (!state.currentUser) return jsonError(401, 'sign in to continue');
    return NextResponse.json(
      state.tokens.map(({ secret: _secret, ...rest }) => rest),
    );
  }

  if (route === '/auth/tokens' && method === 'POST') {
    if (!state.currentUser) return jsonError(401, 'sign in to continue');
    if (state.currentUser.kind !== 'member') {
      return jsonError(403, 'API tokens are for signed-in member accounts, not demo accounts.');
    }
    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      scopes?: string[];
      ttl_days?: number;
    };
    if (!body.name?.trim()) {
      return jsonError(422, [{ loc: ['body', 'name'], msg: 'Name is required', type: 'missing' }]);
    }
    if (!Array.isArray(body.scopes) || body.scopes.length === 0) {
      return jsonError(422, [
        { loc: ['body', 'scopes'], msg: 'Pick at least one scope', type: 'missing' },
      ]);
    }
    const ts = Date.now() / 1000;
    const rawSecret = `ns_live_${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
    const tokenObj = {
      id: `tok_${Math.random().toString(16).slice(2, 12)}`,
      name: body.name.trim(),
      scopes: body.scopes,
      hint: rawSecret.slice(-4),
      created_at: ts,
      last_used_at: null,
      expires_at: ts + Math.min(365, Math.max(1, body.ttl_days ?? 90)) * 86400,
    };
    state.tokens.push({ ...tokenObj, secret: rawSecret });
    return NextResponse.json({ ...tokenObj, token: rawSecret }, { status: 201 });
  }

  const tokDelMatch = /^\/auth\/tokens\/([^/]+)$/.exec(route);
  if (tokDelMatch && method === 'DELETE') {
    const id = decodeURIComponent(tokDelMatch[1] ?? '');
    state.tokens = state.tokens.filter((t) => t.id !== id);
    return new NextResponse(null, { status: 204 });
  }

  // --- RUNNER ---
  if (route === '/runner' && method === 'GET') {
    return NextResponse.json(fixtures.runner_status.response);
  }

  if (route === '/run' && method === 'POST') {
    const body = (await req.json().catch(() => ({}))) as {
      code?: string;
      kind?: 'nix' | 'bash';
      mode?: EvalMode;
    };
    if (!body.code) {
      return jsonError(422, [
        { loc: ['body', 'code'], msg: 'String should have at least 1 character', type: 'string_too_short' },
      ]);
    }
    if (body.kind === 'bash' && state.currentUser?.kind === 'demo') {
      return jsonError(403, 'bash cells are for signed-in accounts, not demo accounts');
    }
    return NextResponse.json(simulateRun(body.code, body.kind ?? 'nix', body.mode ?? 'eval'));
  }

  if (route === '/run/stream' && method === 'POST') {
    const body = (await req.json().catch(() => ({}))) as {
      code?: string;
      kind?: 'nix' | 'bash';
      mode?: EvalMode;
    };
    if (!body.code) {
      return jsonError(422, [
        { loc: ['body', 'code'], msg: 'String should have at least 1 character', type: 'string_too_short' },
      ]);
    }
    if (body.kind === 'bash' && state.currentUser?.kind === 'demo') {
      return jsonError(403, 'bash cells are for signed-in accounts, not demo accounts');
    }
    const execution = simulateRun(body.code, body.kind ?? 'nix', body.mode ?? 'eval');
    const frames: { id: number; event: string; data: unknown }[] = [
      { id: 1, event: 'started', data: { runner: execution.runner } },
    ];
    let id = 2;
    if (execution.stdout) {
      frames.push({ id: id++, event: 'output', data: { stream: 'stdout', text: execution.stdout } });
    }
    if (execution.stderr) {
      frames.push({ id: id++, event: 'output', data: { stream: 'stderr', text: execution.stderr } });
    }
    frames.push({ id: id, event: 'finished', data: { execution } });
    return sseResponse(frames);
  }

  // --- NOTEBOOKS ---
  if (route === '/notebooks' && method === 'GET') {
    if (mockSwitch === 'empty') {
      return NextResponse.json({ items: [], total: 0, limit: 50, offset: 0 });
    }
    const q = (sp.get('q') || '').toLowerCase().trim();
    const tag = (sp.get('tag') || '').toLowerCase().trim();
    const order = sp.get('order') || 'updated';
    const limit = Number.parseInt(sp.get('limit') || '50', 10) || 50;
    const offset = Number.parseInt(sp.get('offset') || '0', 10) || 0;

    let list = Array.from(state.notebooks.values());
    if (q) {
      list = list.filter((nb) => nb.title.toLowerCase().includes(q));
    }
    if (tag) {
      list = list.filter((nb) => nb.tags.some((t) => t.toLowerCase() === tag));
    }
    list.sort((a, b) => {
      if (order === 'title') return a.title.localeCompare(b.title);
      if (order === 'created') return b.created_at - a.created_at;
      return b.updated_at - a.updated_at;
    });
    const total = list.length;
    const paged = list.slice(offset, offset + limit).map(notebookToSummary);
    return NextResponse.json({ items: paged, total, limit, offset });
  }

  if (route === '/notebooks' && method === 'POST') {
    const body = (await req.json().catch(() => ({}))) as {
      title?: string;
      tags?: string[];
      cells?: { kind: CellType; source: string; mode?: EvalMode; json_output?: boolean }[];
    };
    const nb = createNewNotebook(body.title, body.tags ?? [], body.cells ?? []);
    state.notebooks.set(nb.id, nb);
    return NextResponse.json(nb, { status: 201 });
  }

  if (route === '/notebooks/import' && method === 'POST') {
    const body = (await req.json().catch(() => ({}))) as {
      content?: string;
      format?: string | null;
      filename?: string | null;
      title?: string | null;
    };
    const content = body.content || '';
    const title = body.title || body.filename?.replace(/\.[^.]+$/, '') || 'Imported notebook';
    const warnings: string[] = [];
    let cells: { kind: CellType; source: string }[] = [];

    if (content.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(content) as Record<string, unknown>;
        if (Array.isArray(parsed.cells)) {
          cells = parsed.cells.map((c: Record<string, unknown>) => {
            const rawSrc = Array.isArray(c.source)
              ? c.source.join('')
              : typeof c.source === 'string'
                ? c.source
                : '';
            const cType = c.cell_type === 'markdown' || c.kind === 'markdown'
              ? 'markdown'
              : c.kind === 'bash'
                ? 'bash'
                : 'nix';
            return { kind: cType, source: rawSrc };
          });
        }
      } catch {
        warnings.push('Could not parse JSON; imported content as a single Nix cell.');
        cells = [{ kind: 'nix', source: content }];
      }
    } else {
      const chunks = content.split(/^# %%\s*/m).filter((x) => x.trim().length > 0);
      if (chunks.length > 0) {
        cells = chunks.map((chunk) => {
          const [firstLine, ...rest] = chunk.split('\n');
          const hdr = (firstLine || '').trim().toLowerCase();
          if (hdr.startsWith('[markdown]')) {
            return {
              kind: 'markdown' as const,
              source: rest.map((l) => l.replace(/^#\s?/, '')).join('\n').trim(),
            };
          }
          if (hdr.startsWith('bash')) {
            return {
              kind: 'bash' as const,
              source: rest.map((l) => l.replace(/^#\s?/, '')).join('\n').trim(),
            };
          }
          return {
            kind: 'nix' as const,
            source: (hdr === 'nix' ? rest.join('\n') : chunk).trim(),
          };
        });
      } else {
        cells = [{ kind: 'nix', source: content }];
      }
    }

    const nb = createNewNotebook(title, ['imported'], cells);
    state.notebooks.set(nb.id, nb);
    return NextResponse.json({ notebook: nb, warnings }, { status: 201 });
  }

  const nbMatch = /^\/notebooks\/([^/]+)$/.exec(route);
  if (nbMatch) {
    const id = decodeURIComponent(nbMatch[1] ?? '');
    const nb = state.notebooks.get(id);
    if (!nb) return jsonError(404, `no notebook '${id}'`);

    if (method === 'GET') {
      return NextResponse.json(nb);
    }
    if (method === 'PATCH') {
      const body = (await req.json().catch(() => ({}))) as {
        title?: string;
        tags?: string[];
        metadata?: Record<string, unknown>;
        revision?: number;
      };
      if (body.revision !== undefined && body.revision !== nb.revision) {
        return jsonError(
          409,
          `the notebook is at revision ${nb.revision}, not ${body.revision}: someone else changed it`,
          { 'X-Current-Revision': String(nb.revision) },
        );
      }
      if (body.title !== undefined) nb.title = body.title.trim() || 'Untitled';
      if (body.tags !== undefined) nb.tags = Array.from(new Set(body.tags.map((t) => t.trim()).filter(Boolean))).sort();
      if (body.metadata !== undefined) nb.metadata = body.metadata;
      nb.revision += 1;
      nb.updated_at = Date.now() / 1000;
      return NextResponse.json(notebookToSummary(nb));
    }
    if (method === 'DELETE') {
      state.notebooks.delete(id);
      return new NextResponse(null, { status: 204 });
    }
  }

  const nbDupMatch = /^\/notebooks\/([^/]+)\/duplicate$/.exec(route);
  if (nbDupMatch && method === 'POST') {
    const id = decodeURIComponent(nbDupMatch[1] ?? '');
    const nb = state.notebooks.get(id);
    if (!nb) return jsonError(404, `no notebook '${id}'`);
    const body = (await req.json().catch(() => ({}))) as { title?: string };
    const copy = createNewNotebook(body.title || `${nb.title} (copy)`, [...nb.tags], []);
    copy.cells = structuredClone(nb.cells);
    state.notebooks.set(copy.id, copy);
    return NextResponse.json(copy, { status: 201 });
  }

  const nbExportMatch = /^\/notebooks\/([^/]+)\/export$/.exec(route);
  if (nbExportMatch && method === 'GET') {
    const id = decodeURIComponent(nbExportMatch[1] ?? '');
    const nb = state.notebooks.get(id);
    if (!nb) return jsonError(404, `no notebook '${id}'`);
    const format = sp.get('format') || 'ipynb';
    const { body, contentType, ext } = exportNotebook(nb, format);
    const safeName = nb.title.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'notebook';
    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${safeName}${ext}"`,
      },
    });
  }

  const nbClearMatch = /^\/notebooks\/([^/]+)\/outputs$/.exec(route);
  if (nbClearMatch && method === 'DELETE') {
    const id = decodeURIComponent(nbClearMatch[1] ?? '');
    const nb = state.notebooks.get(id);
    if (!nb) return jsonError(404, `no notebook '${id}'`);
    let cleared = 0;
    for (const c of nb.cells) {
      if (c.outputs.length > 0 || c.last_run) {
        c.outputs = [];
        c.last_run = null;
        c.execution_count = null;
        cleared += 1;
      }
    }
    return NextResponse.json({ cleared });
  }

  const cellAddMatch = /^\/notebooks\/([^/]+)\/cells$/.exec(route);
  if (cellAddMatch && method === 'POST') {
    const id = decodeURIComponent(cellAddMatch[1] ?? '');
    const nb = state.notebooks.get(id);
    if (!nb) return jsonError(404, `no notebook '${id}'`);
    const body = (await req.json().catch(() => ({}))) as {
      kind?: CellType;
      source?: string;
      mode?: EvalMode;
      json_output?: boolean;
      index?: number;
      revision?: number;
    };
    if (body.revision !== undefined && body.revision !== nb.revision) {
      return jsonError(
        409,
        `the notebook is at revision ${nb.revision}, not ${body.revision}: someone else changed it`,
        { 'X-Current-Revision': String(nb.revision) },
      );
    }
    const cell = makeEmptyCell(body.kind ?? 'nix', body.source ?? '', body.mode ?? 'eval');
    cell.json_output = Boolean(body.json_output);
    const idx =
      body.index !== undefined
        ? Math.max(0, Math.min(nb.cells.length, body.index))
        : nb.cells.length;
    nb.cells.splice(idx, 0, cell);
    nb.revision += 1;
    nb.updated_at = Date.now() / 1000;
    return NextResponse.json({ revision: nb.revision, updated_at: nb.updated_at, cell }, { status: 201 });
  }

  const cellMatch = /^\/notebooks\/([^/]+)\/cells\/([^/]+)$/.exec(route);
  if (cellMatch) {
    const nbId = decodeURIComponent(cellMatch[1] ?? '');
    const cellId = decodeURIComponent(cellMatch[2] ?? '');
    const nb = state.notebooks.get(nbId);
    if (!nb) return jsonError(404, `no notebook '${nbId}'`);
    const idx = nb.cells.findIndex((c) => c.id === cellId);
    if (idx === -1) return jsonError(404, `no cell '${cellId}'`);
    const cell = nb.cells[idx]!;

    if (method === 'PATCH') {
      const body = (await req.json().catch(() => ({}))) as {
        kind?: CellType;
        source?: string;
        mode?: EvalMode;
        json_output?: boolean;
        revision?: number;
      };
      if (body.revision !== undefined && body.revision !== nb.revision) {
        return jsonError(
          409,
          `the notebook is at revision ${nb.revision}, not ${body.revision}: someone else changed it`,
          { 'X-Current-Revision': String(nb.revision) },
        );
      }
      if (body.kind !== undefined) cell.kind = body.kind;
      if (body.source !== undefined) cell.source = body.source;
      if (body.mode !== undefined) cell.mode = body.mode;
      if (body.json_output !== undefined) cell.json_output = body.json_output;
      nb.revision += 1;
      nb.updated_at = Date.now() / 1000;
      return NextResponse.json({ revision: nb.revision, updated_at: nb.updated_at, cell });
    }

    if (method === 'DELETE') {
      const revParam = sp.get('revision');
      if (revParam && Number.parseInt(revParam, 10) !== nb.revision) {
        return jsonError(
          409,
          `the notebook is at revision ${nb.revision}, not ${revParam}: someone else changed it`,
          { 'X-Current-Revision': String(nb.revision) },
        );
      }
      nb.cells.splice(idx, 1);
      nb.revision += 1;
      nb.updated_at = Date.now() / 1000;
      return NextResponse.json({ revision: nb.revision, updated_at: nb.updated_at, cell: null });
    }
  }

  const cellMoveMatch = /^\/notebooks\/([^/]+)\/cells\/([^/]+)\/move$/.exec(route);
  if (cellMoveMatch && method === 'POST') {
    const nbId = decodeURIComponent(cellMoveMatch[1] ?? '');
    const cellId = decodeURIComponent(cellMoveMatch[2] ?? '');
    const nb = state.notebooks.get(nbId);
    if (!nb) return jsonError(404, `no notebook '${nbId}'`);
    const body = (await req.json().catch(() => ({}))) as { index?: number; revision?: number };
    if (body.revision !== undefined && body.revision !== nb.revision) {
      return jsonError(
        409,
        `the notebook is at revision ${nb.revision}, not ${body.revision}: someone else changed it`,
        { 'X-Current-Revision': String(nb.revision) },
      );
    }
    const fromIdx = nb.cells.findIndex((c) => c.id === cellId);
    if (fromIdx === -1) return jsonError(404, `no cell '${cellId}'`);
    const [moved] = nb.cells.splice(fromIdx, 1);
    const toIdx = Math.max(0, Math.min(nb.cells.length, body.index ?? 0));
    nb.cells.splice(toIdx, 0, moved!);
    nb.revision += 1;
    nb.updated_at = Date.now() / 1000;
    return NextResponse.json({ revision: nb.revision, updated_at: nb.updated_at, cell: moved });
  }

  const cellClearMatch = /^\/notebooks\/([^/]+)\/cells\/([^/]+)\/outputs$/.exec(route);
  if (cellClearMatch && method === 'DELETE') {
    const nbId = decodeURIComponent(cellClearMatch[1] ?? '');
    const cellId = decodeURIComponent(cellClearMatch[2] ?? '');
    const nb = state.notebooks.get(nbId);
    if (!nb) return jsonError(404, `no notebook '${nbId}'`);
    const cell = nb.cells.find((c) => c.id === cellId);
    if (!cell) return jsonError(404, `no cell '${cellId}'`);
    cell.outputs = [];
    cell.last_run = null;
    cell.execution_count = null;
    return NextResponse.json({ cleared: 1 });
  }

  const cellRunStreamMatch = /^\/notebooks\/([^/]+)\/cells\/([^/]+)\/run\/stream$/.exec(route);
  if (cellRunStreamMatch && method === 'POST') {
    const nbId = decodeURIComponent(cellRunStreamMatch[1] ?? '');
    const cellId = decodeURIComponent(cellRunStreamMatch[2] ?? '');
    const nb = state.notebooks.get(nbId);
    if (!nb) return jsonError(404, `no notebook '${nbId}'`);
    const cell = nb.cells.find((c) => c.id === cellId);
    if (!cell) return jsonError(404, `no cell '${cellId}'`);
    if (cell.kind === 'markdown') {
      return jsonError(422, 'Markdown cells cannot be executed.');
    }
    if (cell.kind === 'bash' && state.currentUser?.kind === 'demo') {
      return jsonError(403, 'bash cells are for signed-in accounts, not demo accounts');
    }

    const execution = simulateRun(cell.source, cell.kind, cell.mode);
    cell.execution_count = state.execCounter++;
    cell.outputs = [];
    if (execution.stdout) cell.outputs.push({ stream: 'stdout', text: execution.stdout });
    if (execution.stderr) cell.outputs.push({ stream: 'stderr', text: execution.stderr });
    cell.last_run = {
      runner: execution.runner,
      command: execution.command,
      exit_code: execution.exit_code,
      duration_ms: execution.duration_ms,
      timed_out: execution.timed_out,
      truncated: execution.truncated,
      ran_at: Date.now() / 1000,
      ok: execution.ok,
    };

    const frames: { id: number; event: string; data: unknown }[] = [
      { id: 1, event: 'started', data: { cell_id: cell.id, runner: execution.runner } },
    ];
    let fid = 2;
    if (execution.stdout) {
      frames.push({
        id: fid++,
        event: 'output',
        data: { cell_id: cell.id, stream: 'stdout', text: execution.stdout },
      });
    }
    if (execution.stderr) {
      frames.push({
        id: fid++,
        event: 'output',
        data: { cell_id: cell.id, stream: 'stderr', text: execution.stderr },
      });
    }
    frames.push({
      id: fid,
      event: 'finished',
      data: { cell_id: cell.id, stored: true, cell: structuredClone(cell), execution },
    });
    return sseResponse(frames);
  }

  const nbRunAllMatch = /^\/notebooks\/([^/]+)\/run\/stream$/.exec(route);
  if (nbRunAllMatch && method === 'POST') {
    const nbId = decodeURIComponent(nbRunAllMatch[1] ?? '');
    const nb = state.notebooks.get(nbId);
    if (!nb) return jsonError(404, `no notebook '${nbId}'`);
    const body = (await req.json().catch(() => ({}))) as { stop_on_error?: boolean };
    const stopOnError = body.stop_on_error ?? true;

    const frames: { id: number; event: string; data: unknown }[] = [];
    let fid = 1;
    let ran = 0;
    let failed = 0;
    let skipped = 0;
    let stopped = false;

    for (const cell of nb.cells) {
      if (cell.kind === 'markdown') continue;
      if (stopped) {
        skipped += 1;
        frames.push({
          id: fid++,
          event: 'skipped',
          data: { cell_id: cell.id, reason: 'stopped after earlier error' },
        });
        continue;
      }
      if (cell.kind === 'bash' && state.currentUser?.kind === 'demo') {
        skipped += 1;
        frames.push({
          id: fid++,
          event: 'skipped',
          data: { cell_id: cell.id, reason: 'bash requires a signed-in account' },
        });
        continue;
      }

      const execution = simulateRun(cell.source, cell.kind, cell.mode);
      ran += 1;
      cell.execution_count = state.execCounter++;
      cell.outputs = [];
      if (execution.stdout) cell.outputs.push({ stream: 'stdout', text: execution.stdout });
      if (execution.stderr) cell.outputs.push({ stream: 'stderr', text: execution.stderr });
      cell.last_run = {
        runner: execution.runner,
        command: execution.command,
        exit_code: execution.exit_code,
        duration_ms: execution.duration_ms,
        timed_out: execution.timed_out,
        truncated: execution.truncated,
        ran_at: Date.now() / 1000,
        ok: execution.ok,
      };
      frames.push({ id: fid++, event: 'started', data: { cell_id: cell.id, runner: execution.runner } });
      if (execution.stdout) {
        frames.push({
          id: fid++,
          event: 'output',
          data: { cell_id: cell.id, stream: 'stdout', text: execution.stdout },
        });
      }
      if (execution.stderr) {
        frames.push({
          id: fid++,
          event: 'output',
          data: { cell_id: cell.id, stream: 'stderr', text: execution.stderr },
        });
      }
      frames.push({
        id: fid++,
        event: 'finished',
        data: { cell_id: cell.id, stored: true, cell: structuredClone(cell), execution },
      });

      if (!execution.ok) {
        failed += 1;
        if (stopOnError) stopped = true;
      }
    }

    frames.push({ id: fid, event: 'done', data: { ran, failed, skipped, stopped } });
    return sseResponse(frames, 120);
  }

  // --- TAGS / FORMATS / SEARCH ---
  if (route === '/tags' && method === 'GET') {
    const counts = new Map<string, number>();
    for (const nb of state.notebooks.values()) {
      for (const t of nb.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return NextResponse.json(
      Array.from(counts.entries())
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => a.tag.localeCompare(b.tag)),
    );
  }

  if (route === '/formats' && method === 'GET') {
    return NextResponse.json(fixtures.formats.response);
  }

  if (route === '/search' && method === 'GET') {
    const q = (sp.get('q') || '').toLowerCase().trim();
    const tag = (sp.get('tag') || '').toLowerCase().trim();
    if (!q && !tag) {
      return jsonError(422, 'Provide a query or tag.');
    }
    const hits: SearchHitOut[] = [];
    for (const nb of state.notebooks.values()) {
      if (tag && !nb.tags.some((t) => t.toLowerCase() === tag)) continue;
      if (q && nb.title.toLowerCase().includes(q)) {
        hits.push({
          notebook_id: nb.id,
          notebook_title: nb.title,
          match: 'title',
          cell_id: null,
          cell_index: null,
          kind: null,
          line: null,
          snippet: '',
        });
      }
      nb.cells.forEach((cell, idx) => {
        if (q && cell.source.toLowerCase().includes(q)) {
          const lines = cell.source.split('\n');
          const lineIdx = lines.findIndex((l) => l.toLowerCase().includes(q));
          hits.push({
            notebook_id: nb.id,
            notebook_title: nb.title,
            match: 'cell',
            cell_id: cell.id,
            cell_index: idx,
            kind: cell.kind,
            line: lineIdx >= 0 ? lineIdx + 1 : 1,
            snippet: (lines[Math.max(0, lineIdx)] || cell.source).slice(0, 120),
          });
        }
      });
    }
    return NextResponse.json(hits);
  }

  // --- CATALOG ---
  if (route === '/catalog' && method === 'GET') {
    const q = (sp.get('q') || '').toLowerCase().trim();
    const tag = (sp.get('tag') || '').toLowerCase().trim();
    const level = (sp.get('level') || '').toLowerCase().trim();
    const needs = (sp.get('needs') || '').toLowerCase().trim();
    let items = getCatalogSummariesArray();
    if (q) {
      items = items.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.summary.toLowerCase().includes(q) ||
          e.tags.some((t) => t.toLowerCase().includes(q)),
      );
    }
    if (tag) items = items.filter((e) => e.tags.some((t) => t.toLowerCase() === tag));
    if (level) items = items.filter((e) => e.level === level);
    if (needs) items = items.filter((e) => e.needs === needs);
    return NextResponse.json({ items, total: items.length, limit: 100, offset: 0 });
  }

  if (route === '/catalog/tags' && method === 'GET') {
    return NextResponse.json(fixtures.catalog_tags.response);
  }

  if (route === '/catalog/status' && method === 'GET') {
    return NextResponse.json(fixtures.catalog_status.response);
  }

  const catMatch = /^\/catalog\/([^/]+)$/.exec(route);
  if (catMatch && method === 'GET') {
    const id = decodeURIComponent(catMatch[1] ?? '');
    const entry = getCatalogEntriesArray().find((e) => e.id === id);
    if (!entry) return jsonError(404, `no catalog entry '${id}'`);
    return NextResponse.json(entry);
  }

  const catInjectMatch = /^\/catalog\/([^/]+)\/inject$/.exec(route);
  if (catInjectMatch && method === 'POST') {
    const id = decodeURIComponent(catInjectMatch[1] ?? '');
    const entry = getCatalogEntriesArray().find((e) => e.id === id);
    if (!entry) return jsonError(404, `no catalog entry '${id}'`);
    const body = (await req.json().catch(() => ({}))) as {
      notebook_id?: string;
      index?: number;
      revision?: number;
      title?: string;
    };

    const newCells = entry.cells.map((c, idx) => ({
      ...makeEmptyCell(c.kind, c.source, c.mode),
      json_output: c.json_output,
      metadata: { catalog: { entry: entry.id, part: idx } },
    }));

    if (body.notebook_id) {
      const nb = state.notebooks.get(body.notebook_id);
      if (!nb) return jsonError(404, `no notebook '${body.notebook_id}'`);
      if (body.revision !== undefined && body.revision !== nb.revision) {
        return jsonError(
          409,
          `the notebook is at revision ${nb.revision}, not ${body.revision}`,
          { 'X-Current-Revision': String(nb.revision) },
        );
      }
      const insertAt =
        body.index !== undefined ? Math.max(0, Math.min(nb.cells.length, body.index)) : nb.cells.length;
      nb.cells.splice(insertAt, 0, ...newCells);
      nb.revision += 1;
      nb.updated_at = Date.now() / 1000;
      return NextResponse.json(
        {
          entry: entry.id,
          created: false,
          notebook_id: nb.id,
          revision: nb.revision,
          cells: newCells,
        },
        { status: 201 },
      );
    }

    const nb = createNewNotebook(body.title || entry.title, [...entry.tags], []);
    nb.cells = newCells;
    state.notebooks.set(nb.id, nb);
    return NextResponse.json(
      {
        entry: entry.id,
        created: true,
        notebook_id: nb.id,
        revision: nb.revision,
        cells: newCells,
      },
      { status: 201 },
    );
  }

  // --- CLOSURES ---
  if (route === '/closures/status' && method === 'GET') {
    return NextResponse.json({
      nix_available: false,
      installables_allowed: false,
      samples: ['hello', 'hello-patched', 'python'],
      cached: state.closures.size,
    });
  }

  if (route === '/closures' && method === 'POST') {
    const body = (await req.json().catch(() => ({}))) as {
      path?: string;
      data?: string | Record<string, unknown> | unknown[];
      edges?: 'reduced' | 'all' | 'none';
    };
    const samples = fixtures.closure_samples as unknown as Record<string, ClosureOut>;
    if (body.path?.startsWith('sample:')) {
      const sampleName = body.path.slice('sample:'.length);
      const found = samples[sampleName];
      if (!found) return jsonError(404, `no sample '${sampleName}'`);
      state.closures.set(found.id, structuredClone(found));
      return NextResponse.json(found, { status: 201 });
    }
    if (body.data) {
      // Parse pasted `nix path-info --recursive --json` minimally into ClosureOut
      try {
        const parsed = typeof body.data === 'string' ? JSON.parse(body.data) : body.data;
        const arr = Array.isArray(parsed)
          ? parsed
          : parsed && typeof parsed === 'object'
            ? Object.entries(parsed).map(([p, info]) => ({ path: p, ...(info as object) }))
            : [];
        if (arr.length === 0) {
          return jsonError(422, 'No store paths found in pasted JSON.');
        }
        const nodes = arr.slice(0, 500).map((item: Record<string, unknown>, idx: number) => {
          const storePath = String(item.path ?? `/nix/store/${idx}-unknown`);
          const base = storePath.replace('/nix/store/', '');
          const hash = base.slice(0, 32);
          const name = base.slice(33) || base;
          const dashIdx = name.search(/-\d/);
          const pname = dashIdx > 0 ? name.slice(0, dashIdx) : name;
          const version = dashIdx > 0 ? name.slice(dashIdx + 1) : '';
          const size = Number(item.narSize ?? item.size ?? 0) || 0;
          const refs = Array.isArray(item.references) ? item.references.length : 0;
          return {
            id: base,
            path: storePath,
            hash,
            name,
            pname,
            version,
            size,
            closure_size: Number(item.closureSize ?? size) || size,
            closure_count: 1,
            references: refs,
            referrers: 0,
            depth: idx === 0 ? 0 : 1,
            in_cycle: false,
          };
        });
        const nodeIdByPath = new Map(nodes.map((n) => [n.path, n.id]));
        const edges: [string, string][] = [];
        for (const item of arr.slice(0, 500) as Record<string, unknown>[]) {
          const from = nodeIdByPath.get(String(item.path));
          if (!from || !Array.isArray(item.references)) continue;
          for (const ref of item.references) {
            const to = nodeIdByPath.get(String(ref));
            if (to && to !== from) edges.push([from, to]);
          }
        }
        const totalSize = nodes.reduce((s, n) => s + n.size, 0);
        const layers: string[][] = [
          nodes.filter((n) => n.depth === 0).map((n) => n.id),
          nodes.filter((n) => n.depth > 0).map((n) => n.id),
        ].filter((l) => l.length > 0);
        const custom: ClosureOut = {
          id: `custom-${Math.random().toString(16).slice(2, 12)}`,
          roots: nodes.slice(0, 1).map((n) => n.id),
          complete: true,
          path_count: nodes.length,
          edge_count: edges.length,
          total_size: totalSize,
          warnings: [],
          nodes,
          edges,
          layers,
          weights: {
            total: totalSize,
            items: nodes
              .slice()
              .sort((a, b) => b.size - a.size)
              .slice(0, 12)
              .map((n) => ({
                key: n.id,
                name: n.name,
                size: n.size,
                percent: totalSize > 0 ? (n.size / totalSize) * 100 : 0,
                count: 1,
              })),
            other: null,
          },
        };
        state.closures.set(custom.id, custom);
        return NextResponse.json(custom, { status: 201 });
      } catch {
        return jsonError(422, 'Could not parse JSON. Paste the output of `nix path-info --recursive --json`.');
      }
    }
    return jsonError(503, 'Nix is not installed in preview mode. Choose a sample or paste JSON.');
  }

  const closureNodeMatch = /^\/closures\/([^/]+)\/nodes\/([^/]+)$/.exec(route);
  if (closureNodeMatch && method === 'GET') {
    const cid = decodeURIComponent(closureNodeMatch[1] ?? '');
    const node = decodeURIComponent(closureNodeMatch[2] ?? '');
    const closure = state.closures.get(cid);
    if (!closure) return jsonError(404, `no analysis '${cid}' (it expired: analyse again)`);
    const detail = computeNodeDetail(closure, node);
    if (!detail) return jsonError(404, `no node '${node}'`);
    return NextResponse.json(detail);
  }

  const closureMermaidMatch = /^\/closures\/([^/]+)\/mermaid$/.exec(route);
  if (closureMermaidMatch && method === 'GET') {
    const cid = decodeURIComponent(closureMermaidMatch[1] ?? '');
    const closure = state.closures.get(cid);
    if (!closure) return jsonError(404, `no analysis '${cid}'`);
    const text = generateMermaid(
      closure,
      sp.get('highlight') || undefined,
      sp.get('direction') || 'TD',
      Number.parseInt(sp.get('limit') || '30', 10) || 30,
    );
    return new NextResponse(text, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  const closureWeightsMatch = /^\/closures\/([^/]+)\/weights$/.exec(route);
  if (closureWeightsMatch && method === 'GET') {
    const cid = decodeURIComponent(closureWeightsMatch[1] ?? '');
    const closure = state.closures.get(cid);
    if (!closure) return jsonError(404, `no analysis '${cid}'`);
    const top = sp.get('top') ? Number.parseInt(sp.get('top')!, 10) : undefined;
    const by = sp.get('by') === 'pname' ? 'pname' : 'package';
    return NextResponse.json(computeWeights(closure, top, by));
  }

  // --- DIFF ---
  if (route === '/diff/status' && method === 'GET') {
    return NextResponse.json(fixtures.diff_status.response);
  }

  if (route === '/diff/derivations' && method === 'POST') {
    return NextResponse.json(fixtures.diff_derivations.response);
  }

  if (route === '/diff/closures' && method === 'POST') {
    return NextResponse.json(fixtures.diff_closures.response);
  }

  // --- TERMINAL ---
  if (route === '/terminal/commands' && method === 'GET') {
    return NextResponse.json(fixtures.terminal_commands.response);
  }

  if (route === '/terminal/status' && method === 'GET') {
    return NextResponse.json({
      sessions: state.terminals.size,
      max_sessions: 8,
      commands: 36,
      packages: 30,
      eval_available: true,
    });
  }

  if (route === '/terminal/sessions' && method === 'GET') {
    return NextResponse.json(Array.from(state.terminals.values()).map((t) => t.session));
  }

  if (route === '/terminal/sessions' && method === 'POST') {
    if (state.terminals.size >= 8) {
      return jsonError(429, 'You already have the maximum of 8 terminals open.');
    }
    const body = (await req.json().catch(() => ({}))) as { hostname?: string };
    const hostname = body.hostname?.trim() || 'nixos';
    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(hostname)) {
      return jsonError(422, [
        {
          loc: ['body', 'hostname'],
          msg: 'Use letters, digits, hyphen or underscore (max 32 characters).',
          type: 'value_error',
        },
      ]);
    }
    const user = state.currentUser?.kind === 'member' ? 'member' : 'demo';
    const term = createTerminalSession(user, hostname);
    state.terminals.set(term.session.id, term);
    return NextResponse.json(term.session, { status: 201 });
  }

  const termMatch = /^\/terminal\/sessions\/([^/]+)$/.exec(route);
  if (termMatch) {
    const sid = decodeURIComponent(termMatch[1] ?? '');
    const term = state.terminals.get(sid);
    if (!term) return jsonError(404, `no terminal session '${sid}'`);
    if (method === 'GET') return NextResponse.json(term.session);
    if (method === 'DELETE') {
      state.terminals.delete(sid);
      return new NextResponse(null, { status: 204 });
    }
  }

  const termExecMatch = /^\/terminal\/sessions\/([^/]+)\/exec$/.exec(route);
  if (termExecMatch && method === 'POST') {
    const sid = decodeURIComponent(termExecMatch[1] ?? '');
    const term = state.terminals.get(sid);
    if (!term) return jsonError(404, `no terminal session '${sid}'`);
    const body = (await req.json().catch(() => ({}))) as { line?: string };
    const result = simulateTerminalExec(term, body.line ?? '');
    if (result.ended) {
      state.terminals.delete(sid);
    }
    return NextResponse.json(result);
  }

  const termHistMatch = /^\/terminal\/sessions\/([^/]+)\/history$/.exec(route);
  if (termHistMatch && method === 'GET') {
    const sid = decodeURIComponent(termHistMatch[1] ?? '');
    const term = state.terminals.get(sid);
    if (!term) return jsonError(404, `no terminal session '${sid}'`);
    return NextResponse.json(term.history);
  }

  return jsonError(404, `Unknown mock API route: ${method} /api${route}`);
}

export const GET = handleRequest;
export const POST = handleRequest;
export const PATCH = handleRequest;
export const PUT = handleRequest;
export const DELETE = handleRequest;
