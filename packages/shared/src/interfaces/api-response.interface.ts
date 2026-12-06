export interface IApiResponse<T> {
  data: T;
  message?: string;
  meta?: Record<string, unknown>;
}

export interface IApiErrorResponse {
  statusCode: number;
  code?: string;
  error: string;
  message: string | string[];
  timestamp: string;
  path: string;
}
