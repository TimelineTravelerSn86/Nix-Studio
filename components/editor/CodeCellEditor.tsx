'use client';

import React, { useEffect, useRef } from 'react';
import { EditorState, type Extension } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLineGutter } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { nix } from '@replit/codemirror-lang-nix';
import { markdown } from '@codemirror/lang-markdown';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import type { CellType } from '@/lib/api/types';
import { Annotation } from '@codemirror/state';

const externalSync = Annotation.define<boolean>();

const tokenHighlightStyle = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword], color: 'var(--brand)' },
  { tag: [t.string, t.special(t.string)], color: 'var(--success)' },
  { tag: [t.number, t.bool, t.null], color: 'var(--teal)' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--muted)', fontStyle: 'italic' },
  { tag: [t.variableName, t.propertyName, t.attributeName], color: 'var(--text)' },
  { tag: [t.function(t.variableName), t.definition(t.variableName)], color: 'var(--link)' },
  { tag: [t.url, t.link], color: 'var(--link)', textDecoration: 'underline' },
  { tag: [t.invalid], color: 'var(--danger)' },
]);

const tokenEditorTheme = EditorView.theme({
  '&': {
    backgroundColor: 'transparent',
    color: 'var(--text)',
    fontFamily: 'var(--font-mono)',
    fontSize: '13.5px',
    lineHeight: '1.55',
    fontVariantLigatures: 'none',
  },
  '.cm-content': {
    padding: '10px 0',
    caretColor: 'var(--brand)',
    fontVariantLigatures: 'none',
  },
  '.cm-line': {
    padding: '0 12px',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    color: 'var(--muted)',
    border: 'none',
    paddingLeft: '6px',
    userSelect: 'none',
    fontSize: '12px',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'transparent',
    color: 'var(--text)',
  },
  '.cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--raised) !important',
  },
  '.cm-cursor': {
    borderLeftColor: 'var(--brand)',
    borderLeftWidth: '2px',
  },
});

interface CodeCellEditorProps {
  value: string;
  language: CellType;
  readOnly?: boolean;
  autoFocus?: boolean;
  onChange?: (value: string) => void;
  onRun?: () => void;
  onRunAndNext?: () => void;
  onSave?: () => void;
  onEscape?: () => void;
  onFocus?: () => void;
  ariaLabel?: string;
}

export function CodeCellEditor({
  value,
  language,
  readOnly = false,
  autoFocus = false,
  onChange,
  onRun,
  onRunAndNext,
  onSave,
  onEscape,
  onFocus,
  ariaLabel = 'Code editor',
}: CodeCellEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const callbacksRef = useRef({ onChange, onRun, onRunAndNext, onSave, onEscape, onFocus });
  useEffect(() => {
    callbacksRef.current = { onChange, onRun, onRunAndNext, onSave, onEscape, onFocus };
  }, [onChange, onRun, onRunAndNext, onSave, onEscape, onFocus]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const langExt: Extension =
      language === 'nix'
        ? nix()
        : language === 'bash'
          ? StreamLanguage.define(shell)
          : markdown();

    const customKeys = keymap.of([
      {
        key: 'Mod-Enter',
        run: () => {
          callbacksRef.current.onRun?.();
          return true;
        },
      },
      {
        key: 'Shift-Enter',
        run: () => {
          callbacksRef.current.onRunAndNext?.();
          return true;
        },
      },
      {
        key: 'Mod-s',
        run: () => {
          callbacksRef.current.onSave?.();
          return true;
        },
      },
      {
        key: 'Escape',
        run: (view) => {
          view.contentDOM.blur();
          callbacksRef.current.onEscape?.();
          return true;
        },
      },
    ]);

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        history(),
        customKeys,
        keymap.of([...defaultKeymap, ...historyKeymap]),
        langExt,
        tokenEditorTheme,
        syntaxHighlighting(tokenHighlightStyle),
        EditorView.editable.of(!readOnly),
        EditorView.contentAttributes.of({
          'aria-label': `${ariaLabel} (Press Escape then Tab to leave editor)`,
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !update.transactions.some((t) => t.annotation(externalSync))) {
            callbacksRef.current.onChange?.(update.state.doc.toString());
          }
          if (update.focusChanged && update.view.hasFocus) {
            callbacksRef.current.onFocus?.();
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: el });
    viewRef.current = view;

    if (autoFocus && !readOnly) {
      view.focus();
    }

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Re-create only when language or readOnly toggles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, readOnly]);

  // Sync external updates without clobbering cursor during local typing
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
        annotations: externalSync.of(true),
      });
    }
  }, [value]);

  return (
    <div
      ref={containerRef}
      dir="ltr"
      className="no-ligatures w-full min-h-[52px] overflow-x-auto bg-bg/50"
    />
  );
}
