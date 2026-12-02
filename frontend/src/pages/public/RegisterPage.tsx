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
import { authService } from '@/services/auth.service';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';

const registerSchema = z
  .object({
    firstName: z.string().min(1, 'Le prénom est requis').max(50, '50 caractères maximum'),
    lastName: z.string().min(1, 'Le nom est requis').max(50, '50 caractères maximum'),
    email: z.string().email('Email invalide'),
    phone: z.string().regex(/^(\+228|00228)?[0-9]{8}$/, 'Numéro de téléphone invalide'),
    password: z
      .string()
      .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
      .max(128, 'Le mot de passe ne peut pas dépasser 128 caractères')
      .regex(/[A-Z]/, 'Ajoutez au moins une majuscule')
      .regex(/[a-z]/, 'Ajoutez au moins une minuscule')
      .regex(/[0-9]/, 'Ajoutez au moins un chiffre')
      .regex(/[^A-Za-z0-9]/, 'Ajoutez au moins un caractère spécial'),
    confirmPassword: z.string(),
    terms: z.literal(true, { errorMap: () => ({ message: 'Vous devez accepter les conditions' }) }),
  })
  .refine(data => data.password === data.confirmPassword, {
    message: 'Les mots de passe ne correspondent pas',
    path: ['confirmPassword'],
  });

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const { register: registerUser, error: authError, clearError } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterForm) => {
    setError(null);
    setIsLoading(true);
    try {
      await registerUser({
        email: data.email,
        password: data.password,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone.trim(),
        acceptedTerms: true,
      });
      setRegisteredEmail(data.email);
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'VERIFICATION_EMAIL_FAILED'
      ) {
        setRegisteredEmail(data.email);
      }
      setError(error instanceof Error ? error.message : "L'inscription a échoué.");
    } finally {
      setIsLoading(false);
    }
  };

  const resendVerification = async () => {
    if (!registeredEmail) return;
    setError(null);
    setIsLoading(true);
    try {
      await authService.resendVerificationEmail(registeredEmail);
      setError('Si cette adresse nécessite une vérification, un nouveau courriel sera envoyé.');
    } catch (resendError) {
      setError(resendError instanceof Error ? resendError.message : 'Le courriel n’a pas pu être envoyé.');
    } finally {
      setIsLoading(false);
    }
  };

  const onGoogleSuccess = (user: Awaited<ReturnType<typeof registerUser>>) => {
    navigate(user.role === 'CLIENT' ? '/account' : '/', { replace: true });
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
          <CardTitle className="text-heading-lg">Créer un compte</CardTitle>
          <CardDescription>Rejoignez DUNAMIS et profitez de tous nos services</CardDescription>
        </CardHeader>
        <CardContent>
          {registeredEmail ? (
            <div className="space-y-4 text-center">
              <p className="text-body-md">
                Le compte de <strong>{registeredEmail}</strong> a été créé. Vérifiez votre boîte de
                réception et demandez un nouvel envoi si nécessaire.
              </p>
              {error && <Alert variant={error.startsWith('Si cette adresse') ? 'default' : 'destructive'}>
                <AlertDescription>{error}</AlertDescription>
              </Alert>}
              <Button type="button" className="w-full" variant="outline" loading={isLoading} onClick={() => void resendVerification()}>
                Renvoyer le courriel
              </Button>
              <Button className="w-full" asChild><Link to="/login">Aller à la connexion</Link></Button>
            </div>
          ) : (
          <>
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
              <AlertDescription>{error || authError}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid grid-cols-2 gap-4">
              <Input
                {...register('firstName')}
                label="Prénom"
                placeholder="Jean"
                error={errors.firstName?.message}
                disabled={isLoading}
              />
              <Input
                {...register('lastName')}
                label="Nom"
                placeholder="Dupont"
                error={errors.lastName?.message}
                disabled={isLoading}
              />
            </div>

            <Input
              {...register('email')}
              type="email"
              label="Email"
              placeholder="vous@exemple.com"
              error={errors.email?.message}
              autoComplete="email"
              disabled={isLoading}
            />

            <Input
              {...register('phone')}
              type="tel"
              label="Téléphone"
              placeholder="+228 XX XX XX XX"
              error={errors.phone?.message}
              autoComplete="tel"
              disabled={isLoading}
            />

            <div className="relative">
              <Input
                {...register('password')}
                type={showPassword ? 'text' : 'password'}
                label="Mot de passe"
                placeholder="••••••••"
                error={errors.password?.message}
                autoComplete="new-password"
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

            <Input
              {...register('confirmPassword')}
              type={showPassword ? 'text' : 'password'}
              label="Confirmer le mot de passe"
              placeholder="••••••••"
              error={errors.confirmPassword?.message}
              autoComplete="new-password"
              disabled={isLoading}
            />

            <div className="flex items-start gap-2">
              <input
                {...register('terms')}
                type="checkbox"
                className="w-4 h-4 mt-0.5 rounded border-border text-primary focus:ring-primary"
              />
              <span className="text-body-sm text-gray-700 dark:text-gray-300">
                J'accepte les{' '}
                <Link to="/legal/terms" className="text-primary hover:underline">
                  Conditions Générales
                </Link>{' '}
                et la{' '}
                <Link to="/legal/privacy" className="text-primary hover:underline">
                  Politique de Confidentialité
                </Link>
              </span>
            </div>

            {errors.terms && <p className="text-sm text-destructive">{errors.terms.message}</p>}
            <Button type="submit" className="w-full" size="lg" loading={isLoading}>
              {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Créer mon compte'}
            </Button>
          </form>
          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border" /></div>
            <div className="relative flex justify-center text-caption"><span className="bg-surface px-2 text-muted-foreground">Ou</span></div>
          </div>
          <GoogleAuthButton
            intent="register"
            phone={watch('phone')?.trim()}
            acceptedTerms={watch('terms')}
            disabled={!/^(\+228|00228)?[0-9]{8}$/.test(watch('phone') ?? '') || !watch('terms')}
            onSuccess={onGoogleSuccess}
          />
          {(!/^(\+228|00228)?[0-9]{8}$/.test(watch('phone') ?? '') || !watch('terms')) && (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Pour vous inscrire avec Google, saisissez votre téléphone et acceptez les conditions.
            </p>
          )}
          </>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <div className="relative w-full">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-caption">
              <span className="bg-surface px-2 text-muted-foreground">Déjà un compte ?</span>
            </div>
          </div>
          <Button variant="outline" className="w-full" asChild>
            <Link to="/login">Se connecter</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
