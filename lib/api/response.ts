export type ApiError = {
  code: string;
  message: string;
  details?: unknown;
};

export type ApiMeta = {
  page?: number;
  pageSize?: number;
  total?: number;
  [key: string]: unknown;
};

export type ApiEnvelope<T> = {
  success: boolean;
  data: T | null;
  meta: ApiMeta | null;
  error: ApiError | null;
};

export function ok<T>(data: T, meta: ApiMeta | null = null): ApiEnvelope<T> {
  return {
    success: true,
    data,
    meta,
    error: null
  };
}

export function fail(code: string, message: string, details?: unknown): ApiEnvelope<null> {
  return {
    success: false,
    data: null,
    meta: null,
    error: {
      code,
      message,
      details
    }
  };
}
