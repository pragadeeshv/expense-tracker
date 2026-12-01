import type { AxiosError } from 'axios';
import type { ApiErrorResponse } from '../types/api.types';

export function extractErrorMessage(error: unknown): string {
  const axiosErr = error as AxiosError<ApiErrorResponse>;
  return (
    axiosErr?.response?.data?.error?.message ??
    (error instanceof Error ? error.message : 'An unexpected error occurred')
  );
}

export function isApiError(error: unknown): error is AxiosError<ApiErrorResponse> {
  return (error as AxiosError)?.isAxiosError === true;
}

export function getApiErrorCode(error: unknown): string | undefined {
  const axiosErr = error as AxiosError<ApiErrorResponse>;
  return axiosErr?.response?.data?.error?.code;
}
