'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { ThemeProvider } from 'next-themes';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Tooltip from '@radix-ui/react-tooltip';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

interface ToastItem {
  id: string;
  message: string;
  tone?: 'default' | 'success' | 'danger' | 'info';
  action?: { label: string; onClick: () => void };
}

interface AppFeedbackContextValue {
  announce: (message: string) => void;
  toast: (item: Omit<ToastItem, 'id'>) => void;
}

const AppFeedbackContext = createContext<AppFeedbackContextValue>({
  announce: () => {},
  toast: () => {},
});

export function useFeedback() {
  return useContext(AppFeedbackContext);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
          mutations: {
            retry: 0,
          },
        },
      }),
  );

  const [announcement, setAnnouncement] = useState('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const announce = useCallback((message: string) => {
    setAnnouncement('');
    requestAnimationFrame(() => setAnnouncement(message));
  }, []);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (item: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...item, id }]);
      announce(item.message);
      setTimeout(() => dismiss(id), item.action ? 7000 : 4200);
    },
    [announce, dismiss],
  );

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
    >
      <QueryClientProvider client={queryClient}>
        <Tooltip.Provider delayDuration={250}>
          <AppFeedbackContext.Provider value={{ announce, toast }}>
            {children}

            {/* Polite live region for screen readers */}
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="sr-only"
            >
              {announcement}
            </div>

            {/* Toast stack */}
            {toasts.length > 0 && (
              <div
                aria-label="Notifications"
                className="fixed bottom-4 inset-inline-end-4 z-50 flex flex-col gap-2 w-[min(380px,calc(100vw-2rem))]"
              >
                {toasts.map((item) => {
                  const Icon =
                    item.tone === 'success'
                      ? CheckCircle2
                      : item.tone === 'danger'
                        ? AlertCircle
                        : Info;
                  const iconColor =
                    item.tone === 'success'
                      ? 'text-success'
                      : item.tone === 'danger'
                        ? 'text-danger'
                        : 'text-link';
                  return (
                    <div
                      key={item.id}
                      role="status"
                      className="flex items-start gap-2.5 rounded-[10px] border border-border-strong bg-raised px-3.5 py-2.5 text-sm text-text shadow-lg"
                    >
                      <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${iconColor}`} />
                      <div className="flex-1 min-w-0">
                        <p className="leading-snug">{item.message}</p>
                        {item.action && (
                          <button
                            type="button"
                            onClick={() => {
                              item.action?.onClick();
                              dismiss(item.id);
                            }}
                            className="mt-1.5 text-xs font-semibold text-link hover:underline"
                          >
                            {item.action.label}
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label="Dismiss notification"
                        onClick={() => dismiss(item.id)}
                        className="text-muted hover:text-text p-0.5 rounded"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </AppFeedbackContext.Provider>
        </Tooltip.Provider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
