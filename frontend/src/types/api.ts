import type { User } from '@/types/user';

export interface ApiResponse<T> {
  success: true;
  message?: string;
  data: T;
}

export interface ApiMessageResponse {
  success: true;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface AuthSessionData {
  user: User;
  accessToken: string;
  expiresIn: number;
}
