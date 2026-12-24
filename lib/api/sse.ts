export interface SseFrame {
  id?: string;
  event: string;
  data: string;
}

/**
 * Stateful incremental Server-Sent Events parser for fetch POST streams.
 * Handles CRLF/LF endings, arbitrary chunk splits, keep-alive comments (`:`),
 * and multi-line `data:` fields.
 */
export function createSseParser(onFrame: (frame: SseFrame) => void) {
  let buffer = '';

  const processBlock = (rawBlock: string) => {
    const lines = rawBlock.split(/\r?\n/);
    let id: string | undefined;
    let event = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (!line || line.startsWith(':')) continue;
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) {
        if (line === 'data') dataLines.push('');
        continue;
      }
      const field = line.slice(0, colonIdx);
      const rawValue = line.slice(colonIdx + 1);
      const value = rawValue.startsWith(' ') ? rawValue.slice(1) : rawValue;

      if (field === 'id') id = value;
      else if (field === 'event') event = value;
      else if (field === 'data') dataLines.push(value);
    }

    if (dataLines.length > 0) {
      onFrame({ id, event, data: dataLines.join('\n') });
    }
  };

  return {
    push(chunk: string) {
      buffer += chunk;
      // Split on blank line (\n\n or \r\n\r\n or \r\r)
      while (true) {
        const match = /\r\n\r\n|\n\n|\r\r/.exec(buffer);
        if (!match || match.index === undefined) break;
        const block = buffer.slice(0, match.index);
        buffer = buffer.slice(match.index + match[0].length);
        if (block.trim().length > 0) {
          processBlock(block);
        }
      }
    },
    end() {
      if (buffer.trim().length > 0) {
        processBlock(buffer);
      }
      buffer = '';
    },
  };
}

export async function consumeSseStream<TEvent extends { event: string; data: unknown }>(
  response: Response,
  onEvent: (event: TEvent) => void,
  signal?: AbortSignal,
): Promise<{ sawTerminal: boolean }> {
  if (!response.body) {
    throw new Error('The server returned an empty stream.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let sawTerminal = false;

  const parser = createSseParser((frame) => {
    try {
      const parsed = JSON.parse(frame.data) as unknown;
      const evt = { event: frame.event, data: parsed } as TEvent;
      if (frame.event === 'finished' || frame.event === 'done' || frame.event === 'error') {
        sawTerminal = true;
      }
      onEvent(evt);
    } catch {
      // Ignore malformed JSON frames cleanly
    }
  });

  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => {});
        break;
      }
      const { value, done } = await reader.read();
      if (done) break;
      parser.push(decoder.decode(value, { stream: true }));
    }
    parser.push(decoder.decode());
    parser.end();
  } finally {
    reader.releaseLock();
  }

  return { sawTerminal };
}
