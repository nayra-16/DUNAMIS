import api, { refreshAccessSession, setAccessToken } from '@/api/axios';
import { API_ENDPOINTS } from '@/api/endpoints';
import type { ApiMessageResponse, ApiResponse, AuthSessionData } from '@/types/api';
import type { User } from '@/types/user';

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
  acceptedTerms: true;
}

export const authService = {
  async register(data: RegisterData): Promise<User> {
    const response = await api.post<ApiResponse<{ user: User }>>(
      API_ENDPOINTS.auth.register,
      data
    );
    return response.data.data.user;
  },

  async login(email: string, password: string, rememberMe: boolean): Promise<AuthSessionData> {
    const response = await api.post<ApiResponse<AuthSessionData>>(API_ENDPOINTS.auth.login, {
      email,
      password,
      rememberMe,
    });
    setAccessToken(response.data.data.accessToken);
    return response.data.data;
  },

  async refreshSession(): Promise<AuthSessionData> {
    return refreshAccessSession();
  },

  async loginWithGoogle(
    code: string,
    intent: 'login' | 'register',
    details?: { phone?: string; acceptedTerms?: boolean }
  ): Promise<AuthSessionData> {
    const response = await api.post<ApiResponse<AuthSessionData>>(API_ENDPOINTS.auth.google, {
      code,
      intent,
      ...details,
    });
    setAccessToken(response.data.data.accessToken);
    return response.data.data;
  },

  async forgotPassword(email: string): Promise<void> {
    await api.post<ApiMessageResponse>(API_ENDPOINTS.auth.forgotPassword, { email });
  },

  async resetPassword(token: string, password: string, confirmPassword: string): Promise<void> {
    await api.post<ApiMessageResponse>(API_ENDPOINTS.auth.resetPassword, {
      token,
      password,
      confirmPassword,
    });
  },

  async verifyEmail(token: string): Promise<User> {
    const response = await api.post<ApiResponse<{ user: User }>>(API_ENDPOINTS.auth.verifyEmail, {
      token,
    });
    return response.data.data.user;
  },

  async resendVerificationEmail(email: string): Promise<void> {
    await api.post<ApiMessageResponse>(API_ENDPOINTS.auth.resendVerification, { email });
  },

  async updateProfile(data: {
    firstName?: string;
    lastName?: string;
    phone?: string | null;
  }): Promise<User> {
    const response = await api.put<ApiResponse<{ user: User }>>(API_ENDPOINTS.auth.me, data);
    return response.data.data.user;
  },

  async changePassword(
    currentPassword: string,
    newPassword: string,
    confirmPassword: string
  ): Promise<void> {
    await api.put<ApiMessageResponse>(API_ENDPOINTS.auth.password, {
      currentPassword,
      newPassword,
      confirmPassword,
    });
    setAccessToken(null);
  },

  async logout(): Promise<void> {
    try {
      await api.post<ApiMessageResponse>(API_ENDPOINTS.auth.logout, {});
    } finally {
      setAccessToken(null);
    }
  },
};
