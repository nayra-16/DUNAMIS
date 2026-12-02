/* eslint-disable react-refresh/only-export-components */
import { normalizeApiError, setAccessToken, subscribeToSessionExpired } from '@/api/axios';
import { authService, RegisterData } from '@/services/auth.service';
import { userService } from '@/services/user.service';
import { cartService } from '@/services/cart.service';
import { cartQueryKey } from '@/hooks/queryKeys';
import { User } from '@/types/user';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

interface AuthContextType {
  user: User | null;
  role: User['role'] | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  clearError: () => void;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<User>;
  register: (data: RegisterData) => Promise<User>;
  loginWithGoogle: (
    code: string,
    intent: 'login' | 'register',
    details?: { phone?: string; acceptedTerms?: boolean }
  ) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mergeGuestCart = useCallback(async (userId: string): Promise<void> => {
    try {
      const result = await cartService.mergeGuestCart();
      queryClient.setQueryData(cartQueryKey(userId), {
        success: result.success,
        cart: result.cart,
        message: result.message,
      });
      await queryClient.invalidateQueries({ queryKey: cartQueryKey(null) });
      if (result.conflicts.length > 0) {
        setError(result.message || 'Certains articles du panier nécessitent une vérification.');
      }
    } catch (mergeError) {
      const apiError = normalizeApiError(mergeError);
      setError(`Connexion réussie, mais la synchronisation du panier a échoué : ${apiError.message}`);
    }
  }, [queryClient]);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeToSessionExpired(() => {
      if (active) {
        setUser(null);
        setError('Votre session a expiré. Veuillez vous reconnecter.');
      }
    });

    authService
      .refreshSession()
      .then(session => {
        if (active) {
          setUser(session.user);
          setError(null);
          void mergeGuestCart(session.user.id);
        }
      })
      .catch(refreshError => {
        if (!active) {
          return;
        }

        setAccessToken(null);
        const apiError = normalizeApiError(refreshError);
        if (apiError.status !== 400 && apiError.status !== 401) {
          setError(apiError.message);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [mergeGuestCart]);

  const login = async (
    email: string,
    password: string,
    rememberMe = false
  ): Promise<User> => {
    setError(null);
    try {
      const session = await authService.login(email, password, rememberMe);
      setUser(session.user);
      await mergeGuestCart(session.user.id);
      return session.user;
    } catch (loginError) {
      const apiError = normalizeApiError(loginError);
      setError(apiError.message);
      throw apiError;
    }
  };

  const register = async (data: RegisterData): Promise<User> => {
    setError(null);
    try {
      return await authService.register(data);
    } catch (registerError) {
      const apiError = normalizeApiError(registerError);
      setError(apiError.message);
      throw apiError;
    }
  };

  const loginWithGoogle: AuthContextType['loginWithGoogle'] = async (
    code,
    intent,
    details
  ) => {
    setError(null);
    try {
      const session = await authService.loginWithGoogle(code, intent, details);
      setUser(session.user);
      await mergeGuestCart(session.user.id);
      return session.user;
    } catch (googleError) {
      const apiError = normalizeApiError(googleError);
      setError(apiError.message);
      throw apiError;
    }
  };

  const logout = async (): Promise<void> => {
    setError(null);
    try {
      await authService.logout();
      await queryClient.invalidateQueries({ queryKey: cartQueryKey(null) });
    } catch (logoutError) {
      const apiError = normalizeApiError(logoutError);
      setError(apiError.message);
    } finally {
      setUser(null);
      setAccessToken(null);
    }
  };

  const refreshUser = async (): Promise<void> => {
    setError(null);
    try {
      setUser(await userService.getCurrentUser());
    } catch (profileError) {
      const apiError = normalizeApiError(profileError);
      setError(apiError.message);
      throw apiError;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role ?? null,
        isAuthenticated: !!user,
        isLoading,
        error,
        clearError: () => setError(null),
        login,
        register,
        loginWithGoogle,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
