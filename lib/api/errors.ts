import type { ValidationErrorItem } from './types';

export class ApiError extends Error {
  readonly status: number;
  readonly fields?: ValidationErrorItem[];
  readonly retryAfter?: number;
  readonly currentRevision?: number;

  constructor(params: {
    status: number;
    message: string;
    fields?: ValidationErrorItem[];
    retryAfter?: number;
    currentRevision?: number;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.status = params.status;
    this.fields = params.fields;
    this.retryAfter = params.retryAfter;
    this.currentRevision = params.currentRevision;
  }
}

export function parseRetryAfter(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const parsed = Number.parseInt(headerValue, 10);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  const dateMs = Date.parse(headerValue);
  if (!Number.isNaN(dateMs)) {
    const seconds = Math.ceil((dateMs - Date.now()) / 1000);
    return seconds > 0 ? seconds : undefined;
  }
  return undefined;
}

export function parseApiErrorBody(
  status: number,
  body: unknown,
  headers?: Headers,
): ApiError {
  const retryAfter = headers ? parseRetryAfter(headers.get('retry-after')) : undefined;
  const revHeader = headers?.get('x-current-revision');
  const currentRevision =
    revHeader && /^\d+$/.test(revHeader) ? Number.parseInt(revHeader, 10) : undefined;

  if (body && typeof body === 'object') {
    if ('detail' in body) {
      const detail = (body as { detail: unknown }).detail;
      if (typeof detail === 'string' && detail.trim()) {
        return new ApiError({ status, message: detail, retryAfter, currentRevision });
      }
      if (Array.isArray(detail)) {
        const fields: ValidationErrorItem[] = detail
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            loc: Array.isArray(item.loc)
              ? item.loc.map((part) => (typeof part === 'number' ? part : String(part)))
              : [],
            msg: typeof item.msg === 'string' ? item.msg : 'Invalid value',
            type: typeof item.type === 'string' ? item.type : 'validation_error',
          }));
        const message =
          fields.length > 0
            ? fields.map((f) => `${f.loc.slice(1).join('.') || 'input'}: ${f.msg}`).join('; ')
            : 'Input validation failed.';
        return new ApiError({ status, message, fields, retryAfter, currentRevision });
      }
    }

    for (const key of ['message', 'error'] as const) {
      if (key in body) {
        const val = (body as Record<string, unknown>)[key];
        if (typeof val === 'string' && val.trim()) {
          return new ApiError({ status, message: val, retryAfter, currentRevision });
        }
      }
    }
  }

  return new ApiError({
    status,
    message: defaultMessageForStatus(status),
    retryAfter,
    currentRevision,
  });
}

export function defaultMessageForStatus(status: number): string {
  switch (status) {
    case 401:
      return 'Sign in to continue.';
    case 403:
      return 'You do not have permission for this action.';
    case 404:
      return 'This item could not be found.';
    case 409:
      return 'This item changed elsewhere. Reload or choose which version to keep.';
    case 413:
      return 'The payload exceeds the server size limit.';
    case 422:
      return 'Check the highlighted fields and try again.';
    case 429:
      return 'Too many requests. Wait briefly before trying again.';
    case 503:
      return 'The service is temporarily unavailable. Try again shortly.';
    default:
      return `Request failed with status ${status}.`;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
