import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { useAuth } from '@/hooks/useAuth';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().email('Email invalide'),
  password: z.string().min(1, 'Le mot de passe est requis'),
  remember: z.boolean().optional(),
});

type LoginForm = z.infer<typeof loginSchema>;

interface LoginLocationState {
  from?: {
    pathname?: string;
  };
}

export function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { login, error: authError, clearError } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { remember: false },
  });

  const onSubmit = async (data: LoginForm) => {
    setError(null);
    setNeedsVerification(false);
    setIsLoading(true);
    try {
      const user = await login(data.email, data.password, data.remember);
      const requestedPath = (location.state as LoginLocationState | null)?.from?.pathname;
      const canUseRequestedPath =
        (user.role === 'CLIENT' && requestedPath?.startsWith('/account')) ||
        (user.role === 'ADMIN' && requestedPath?.startsWith('/admin'));
      const destination =
        user.role === 'CLIENT' ? '/account' : user.role === 'ADMIN' ? '/admin' : '/';

      navigate(canUseRequestedPath ? requestedPath! : destination, { replace: true });
    } catch (error) {
      setError(error instanceof Error ? error.message : 'La connexion a échoué.');
      setNeedsVerification(
        typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'ACCOUNT_NOT_VERIFIED'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const onGoogleSuccess = (user: Awaited<ReturnType<typeof login>>) => {
    const requestedPath = (location.state as LoginLocationState | null)?.from?.pathname;
    const canUseRequestedPath =
      (user.role === 'CLIENT' && requestedPath?.startsWith('/account')) ||
      (user.role === 'ADMIN' && requestedPath?.startsWith('/admin'));
    const destination =
      user.role === 'CLIENT' ? '/account' : user.role === 'ADMIN' ? '/admin' : '/';
    navigate(canUseRequestedPath ? requestedPath! : destination, { replace: true });
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center py-12 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-black-deep flex items-center justify-center">
            <svg
              className="w-full h-full text-gold-champagne"
              fill="currentColor"
              viewBox="0 0 100 100"
            >
              <circle cx="50" cy="50" r="45" stroke="currentColor" strokeWidth="2" fill="none" />
              <path
                d="M50 15 C35 15 25 30 25 45 C25 55 35 65 50 65 C65 65 75 55 75 45 C75 30 65 15 50 15"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
              />
              <path
                d="M35 45 Q40 35 50 35 Q60 35 65 45"
                stroke="currentColor"
                strokeWidth="1.5"
                fill="none"
              />
              <path
                d="M35 55 Q40 65 50 65 Q60 65 65 55"
                stroke="currentColor"
                strokeWidth="1.5"
                fill="none"
              />
              <circle cx="50" cy="50" r="8" fill="currentColor" />
            </svg>
          </div>
          <CardTitle className="text-heading-lg">Connexion</CardTitle>
          <CardDescription>Accédez à votre espace personnel DUNAMIS</CardDescription>
        </CardHeader>
        <CardContent>
          {(error || authError) && (
            <Alert
              variant="destructive"
              className="mb-4"
              onClose={() => {
                setError(null);
                clearError();
              }}
            >
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {error || authError}
                {needsVerification && (
                  <Link to="/verify-email" className="ml-1 font-medium underline">
                    Renvoyer le lien de vérification
                  </Link>
                )}
              </AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              {...register('email')}
              type="email"
              label="Email"
              placeholder="vous@exemple.com"
              error={errors.email?.message}
              autoComplete="email"
              disabled={isLoading}
            />

            <div className="relative">
              <Input
                {...register('password')}
                type={showPassword ? 'text' : 'password'}
                label="Mot de passe"
                placeholder="••••••••"
                error={errors.password?.message}
                autoComplete="current-password"
                disabled={isLoading}
              />
              <button
                type="button"
                className="absolute right-3 top-[38px] text-muted-foreground hover:text-gray-900 dark:hover:text-gray-100"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  {...register('remember')}
                  type="checkbox"
                  className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
                />
                <span className="text-body-sm text-gray-700 dark:text-gray-300">
                  Se souvenir de moi
                </span>
              </label>
              <Link
                to="/password-reset"
                className="text-body-sm text-primary hover:text-gold-dark font-medium"
              >
                Mot de passe oublié ?
              </Link>
            </div>

            <Button type="submit" className="w-full" size="lg" loading={isLoading}>
              {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Se connecter'}
            </Button>
          </form>
          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border" /></div>
            <div className="relative flex justify-center text-caption"><span className="bg-surface px-2 text-muted-foreground">Ou</span></div>
          </div>
          <GoogleAuthButton intent="login" onSuccess={onGoogleSuccess} />
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <div className="relative w-full">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-caption">
              <span className="bg-surface px-2 text-muted-foreground">Nouveau sur DUNAMIS ?</span>
            </div>
          </div>
          <Button variant="outline" className="w-full" asChild>
            <Link to="/register">Créer un compte</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
