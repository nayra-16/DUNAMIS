import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { authService } from '@/services/auth.service';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle, Loader2, Mail } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';

const resetSchema = z.object({
  email: z.string().email('Email invalide'),
});

type ResetForm = z.infer<typeof resetSchema>;

export function PasswordResetPage() {
  const [step, setStep] = useState<'request' | 'sent'>('request');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetForm>({
    resolver: zodResolver(resetSchema),
  });

  const onSubmit = async (data: ResetForm) => {
    setError(null);
    setIsLoading(true);
    try {
      await authService.forgotPassword(data.email);
      setStep('sent');
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La demande de réinitialisation a échoué.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (step === 'sent') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center py-12 px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-success/10 flex items-center justify-center">
              <CheckCircle className="h-8 w-8 text-success" />
            </div>
            <CardTitle className="text-heading-lg">Email envoyé</CardTitle>
            <CardDescription>
              Si l'email existe, vous recevrez un lien pour réinitialiser votre mot de passe.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 p-4 bg-muted rounded-lg">
              <Mail className="h-6 w-6 text-primary" />
              <div>
                <p className="font-medium text-body-sm">Vérifiez votre boîte de réception</p>
                <p className="text-caption text-muted-foreground">Regardez aussi dans les spams</p>
              </div>
            </div>
            <Button className="w-full" asChild>
              <Link to="/login">Retour à la connexion</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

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
          <CardTitle className="text-heading-lg">Réinitialiser le mot de passe</CardTitle>
          <CardDescription>
            Entrez votre email pour recevoir un lien de réinitialisation
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4" onClose={() => setError(null)}>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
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

            <Button type="submit" className="w-full" size="lg" loading={isLoading}>
              {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Envoyer le lien'}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <Link to="/login" className="text-body-sm text-primary hover:underline">
              Retour à la connexion
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
