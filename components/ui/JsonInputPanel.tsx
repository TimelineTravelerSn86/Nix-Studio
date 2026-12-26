'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { CopyButton } from '@/components/ui/Primitives';
import {
  collectExpandablePaths,
  formatCompactPreview,
  getJsonChildCount,
  getJsonValueType,
  isExpandableJson,
  parseJsonValue,
  prettyPrintJson,
} from '@/lib/format/jsonTree';

interface JsonTreeNodeProps {
  label?: string;
  value: unknown;
  path: string;
  depth: number;
  expandedPaths: Set<string>;
  onToggle: (path: string) => void;
  onExpandSubtree: (value: unknown, path: string) => void;
  onCollapseSubtree: (path: string) => void;
}

function JsonPrimitiveValue({ value }: { value: unknown }) {
  if (typeof value === 'string') {
    return (
      <span className="font-mono text-xs text-success break-all select-text">
        &quot;{value}&quot;
      </span>
    );
  }
  if (typeof value === 'number') {
    return (
      <span className="font-mono text-xs text-teal tabular-nums select-text">
        {String(value)}
      </span>
    );
  }
  if (typeof value === 'boolean') {
    return (
      <span className="font-mono text-xs text-violet select-text">
        {value ? 'true' : 'false'}
      </span>
    );
  }
  return <span className="font-mono text-xs text-muted select-text">null</span>;
}

function JsonTreeNode({
  label,
  value,
  path,
  depth,
  expandedPaths,
  onToggle,
  onExpandSubtree,
  onCollapseSubtree,
}: JsonTreeNodeProps) {
  const type = getJsonValueType(value);
  const expandable = isExpandableJson(value);
  const childCount = expandable ? getJsonChildCount(value) : 0;
  const isOpen = expandedPaths.has(path);

  if (!expandable || childCount === 0) {
    return (
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 py-0.5 text-xs leading-relaxed">
        {label !== undefined && (
          <span className="font-mono font-semibold text-text select-text">{label}</span>
        )}
        <span className="font-mono text-[11px] text-link">{type}</span>
        {expandable ? (
          <span className="font-mono text-xs text-muted select-text">
            {formatCompactPreview(value)}
          </span>
        ) : (
          <JsonPrimitiveValue value={value} />
        )}
      </div>
    );
  }

  const entries: Array<[string, unknown, string]> = Array.isArray(value)
    ? value.map((item, index) => [String(index), item, `${path}[${index}]`])
    : Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, v, `${path}.${k}`]);

  return (
    <div className="text-xs leading-relaxed">
      <div className="inline-flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-[5px] bg-bg/70 px-1.5 py-0.5">
        <button
          type="button"
          onClick={() => onToggle(path)}
          aria-expanded={isOpen}
          className="inline-flex items-center gap-1 text-start cursor-pointer hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 rounded-[3px]"
        >
          {label !== undefined && (
            <span className="font-mono font-semibold text-text break-all">{label}</span>
          )}
          {isOpen ? (
            <ChevronDown className="h-3.5 w-3.5 text-muted shrink-0" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-muted shrink-0" />
          )}
        </button>

        <button
          type="button"
          onClick={() => (isOpen ? onCollapseSubtree(path) : onExpandSubtree(value, path))}
          className="font-sans text-[11px] text-muted hover:text-text cursor-pointer"
        >
          {isOpen ? 'Collapse all' : 'Expand all'}
        </button>

        <span className="font-mono text-[11px] text-link">{type}</span>

        {!isOpen && (
          <span className="font-mono text-[11px] text-muted">
            {formatCompactPreview(value)}
          </span>
        )}
      </div>

      {isOpen && (
        <div className="ms-2 mt-1 border-s border-dashed border-border-strong/40 ps-3 space-y-1">
          {entries.map(([key, childValue, childPath]) => (
            <JsonTreeNode
              key={childPath}
              label={key}
              value={childValue}
              path={childPath}
              depth={depth + 1}
              expandedPaths={expandedPaths}
              onToggle={onToggle}
              onExpandSubtree={onExpandSubtree}
              onCollapseSubtree={onCollapseSubtree}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface JsonInputPanelProps {
  id: string;
  label: string;
  meta?: string | null;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  maxHeightClass?: string;
}

export function JsonInputPanel({
  id,
  label,
  meta,
  value,
  onChange,
  placeholder = 'sample:hello, /nix/store/..., or pasted JSON',
  maxHeightClass = 'max-h-[340px]',
}: JsonInputPanelProps) {
  const parsed = useMemo(() => parseJsonValue(value), [value]);
  const wasJsonRef = useRef(parsed.ok);
  const [viewMode, setViewMode] = useState<'formatted' | 'raw'>(
    parsed.ok ? 'formatted' : 'raw',
  );
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(() =>
    parsed.ok ? new Set(collectExpandablePaths(parsed.value, '$', 1)) : new Set(['$']),
  );

  // Automatically switch to formatted tree view when valid JSON is loaded/pasted
  // into a field that previously held a sample name or path.
  useEffect(() => {
    if (parsed.ok && !wasJsonRef.current) {
      setViewMode('formatted');
      setExpandedPaths(new Set(collectExpandablePaths(parsed.value, '$', 1)));
    } else if (!parsed.ok && wasJsonRef.current) {
      setViewMode('raw');
    }
    wasJsonRef.current = parsed.ok;
  }, [parsed]);

  const showFormatted = parsed.ok && viewMode === 'formatted';
  const prettyText = useMemo(() => (parsed.ok ? prettyPrintJson(value) : value), [parsed.ok, value]);

  const handleToggle = (path: string) => {
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const handleExpandSubtree = (node: unknown, path: string) => {
    const subPaths = collectExpandablePaths(node, path, 10, 600);
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      for (const p of subPaths) next.add(p);
      return next;
    });
  };

  const handleCollapseSubtree = (path: string) => {
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      for (const p of prev) {
        if (p === path || p.startsWith(`${path}.`) || p.startsWith(`${path}[`)) {
          next.delete(p);
        }
      }
      return next;
    });
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-muted">
          {label}
        </label>
        <div className="flex items-center gap-2 min-w-0">
          {meta && (
            <span className="font-mono text-[11px] text-success truncate max-w-[190px]">
              {meta}
            </span>
          )}
          {parsed.ok && (
            <div className="inline-flex items-center rounded-[5px] bg-raised/70 p-0.5 text-[11px]">
              <button
                type="button"
                aria-pressed={viewMode === 'formatted'}
                onClick={() => setViewMode('formatted')}
                className={`rounded-[4px] px-2 py-0.5 font-medium cursor-pointer transition-colors ${
                  viewMode === 'formatted'
                    ? 'bg-surface text-text shadow-xs'
                    : 'text-muted hover:text-text'
                }`}
              >
                Formatted
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'raw'}
                onClick={() => setViewMode('raw')}
                className={`rounded-[4px] px-2 py-0.5 font-medium cursor-pointer transition-colors ${
                  viewMode === 'raw'
                    ? 'bg-surface text-text shadow-xs'
                    : 'text-muted hover:text-text'
                }`}
              >
                Raw
              </button>
            </div>
          )}
        </div>
      </div>

      {showFormatted ? (
        <div
          id={id}
          role="region"
          aria-label={label}
          dir="ltr"
          className={`rounded-[8px] bg-raised/45 px-3 py-2.5 overflow-auto no-ligatures ${maxHeightClass}`}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] text-muted">JSON preview</span>
            <CopyButton
              value={prettyText}
              label="Copy"
              className="h-6 px-2 text-[11px] text-muted hover:text-text"
            />
          </div>
          <JsonTreeNode
            label="root"
            value={parsed.value}
            path="$"
            depth={0}
            expandedPaths={expandedPaths}
            onToggle={handleToggle}
            onExpandSubtree={handleExpandSubtree}
            onCollapseSubtree={handleCollapseSubtree}
          />
        </div>
      ) : (
        <textarea
          id={id}
          rows={parsed.ok ? 8 : 2}
          spellCheck={false}
          dir="ltr"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full rounded-[8px] bg-raised/45 px-3 py-2 font-mono text-xs text-text leading-relaxed placeholder:text-muted/60 no-ligatures resize-y border-0 focus:outline-none focus:ring-2 focus:ring-brand/50 ${maxHeightClass}`}
        />
      )}
    </div>
  );
}
