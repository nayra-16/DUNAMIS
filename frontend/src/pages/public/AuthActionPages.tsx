import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { authService } from '@/services/auth.service';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

function ActionCard({ title, description, children }: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-heading-lg">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsLoading(true);
    try {
      await authService.forgotPassword(email);
      setMessage('Si un compte correspond à cette adresse, un lien de réinitialisation sera envoyé.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'La demande a échoué.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ActionCard title="Mot de passe oublié" description="Recevez un lien de réinitialisation par e-mail.">
      {error && <Alert variant="destructive" className="mb-4"><AlertCircle className="h-4 w-4" /><AlertDescription>{error}</AlertDescription></Alert>}
      {message && <Alert variant="success" className="mb-4"><CheckCircle2 className="h-4 w-4" /><AlertDescription>{message}</AlertDescription></Alert>}
      <form onSubmit={event => void submit(event)} className="space-y-4">
        <Input
          type="email"
          label="Adresse e-mail"
          autoComplete="email"
          required
          value={email}
          onChange={event => setEmail(event.target.value)}
          disabled={isLoading}
        />
        <Button type="submit" className="w-full" loading={isLoading}>Envoyer le lien</Button>
        <Link to="/login" className="block text-center text-sm text-primary hover:underline">Retour à la connexion</Link>
      </form>
    </ActionCard>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsLoading(true);
    try {
      await authService.resetPassword(token, password, confirmPassword);
      setMessage('Votre mot de passe a été modifié. Vous pouvez maintenant vous connecter.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'La réinitialisation a échoué.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ActionCard title="Nouveau mot de passe" description="Choisissez un mot de passe sécurisé pour votre compte.">
      {error && <Alert variant="destructive" className="mb-4"><AlertCircle className="h-4 w-4" /><AlertDescription>{error}</AlertDescription></Alert>}
      {message && <Alert variant="success" className="mb-4"><CheckCircle2 className="h-4 w-4" /><AlertDescription>{message}</AlertDescription></Alert>}
      {!token ? (
        <Alert variant="destructive"><AlertDescription>Le lien de réinitialisation est incomplet. Demandez un nouveau lien.</AlertDescription></Alert>
      ) : (
        <form onSubmit={event => void submit(event)} className="space-y-4">
          <Input
            type="password"
            label="Nouveau mot de passe"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={event => setPassword(event.target.value)}
            disabled={isLoading || Boolean(message)}
          />
          <Input
            type="password"
            label="Confirmer le mot de passe"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={event => setConfirmPassword(event.target.value)}
            disabled={isLoading || Boolean(message)}
          />
          <Button type="submit" className="w-full" loading={isLoading} disabled={Boolean(message)}>
            Réinitialiser le mot de passe
          </Button>
        </form>
      )}
      <Link to="/login" className="mt-4 block text-center text-sm text-primary hover:underline">Retour à la connexion</Link>
    </ActionCard>
  );
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const verify = async () => {
    setError(null);
    setIsLoading(true);
    try {
      await authService.verifyEmail(token);
      setMessage('Votre adresse e-mail est vérifiée. Vous pouvez maintenant vous connecter.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'La vérification a échoué.');
    } finally {
      setIsLoading(false);
    }
  };

  const resend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsLoading(true);
    try {
      await authService.resendVerificationEmail(email);
      setMessage('Si cette adresse nécessite une vérification, un courriel sera envoyé.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Le courriel n’a pas pu être envoyé.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ActionCard title="Vérification de l’adresse e-mail" description="Activez votre compte DUNAMIS à l’aide du lien reçu.">
      {error && <Alert variant="destructive" className="mb-4"><AlertCircle className="h-4 w-4" /><AlertDescription>{error}</AlertDescription></Alert>}
      {message && <Alert variant="success" className="mb-4"><CheckCircle2 className="h-4 w-4" /><AlertDescription>{message}</AlertDescription></Alert>}
      {token && !message && (
        <Button type="button" className="w-full" onClick={() => void verify()} loading={isLoading}>
          Vérifier mon adresse
        </Button>
      )}
      {!token && (
        <form onSubmit={event => void resend(event)} className="space-y-4">
          <Input
            type="email"
            label="Adresse e-mail"
            autoComplete="email"
            required
            value={email}
            onChange={event => setEmail(event.target.value)}
            disabled={isLoading}
          />
          <Button type="submit" className="w-full" loading={isLoading}>Renvoyer le lien</Button>
        </form>
      )}
      <Link to="/login" className="mt-4 block text-center text-sm text-primary hover:underline">Retour à la connexion</Link>
    </ActionCard>
  );
}
