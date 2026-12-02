import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import type { User } from '@/types/user';
import { GoogleOAuthProvider, useGoogleLogin } from '@react-oauth/google';
import { useState } from 'react';

interface GoogleAuthButtonProps {
  intent: 'login' | 'register';
  phone?: string;
  acceptedTerms?: boolean;
  disabled?: boolean;
  onSuccess: (user: User) => void;
}

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

function ConfiguredGoogleAuthButton({
  intent,
  phone,
  acceptedTerms,
  disabled,
  onSuccess,
}: GoogleAuthButtonProps) {
  const { loginWithGoogle } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startLogin = useGoogleLogin({
    flow: 'auth-code',
    onSuccess: async response => {
      setIsLoading(true);
      setError(null);
      try {
        const user = await loginWithGoogle(response.code, intent, { phone, acceptedTerms });
        onSuccess(user);
      } catch (loginError) {
        setError(loginError instanceof Error ? loginError.message : 'La connexion Google a échoué.');
      } finally {
        setIsLoading(false);
      }
    },
    onError: () => setError('La connexion Google a été annulée ou a échoué.'),
  });

  return (
    <div className="w-full">
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={disabled || isLoading}
        onClick={() => startLogin()}
      >
        {isLoading ? 'Connexion en cours…' : 'Continuer avec Google'}
      </Button>
      {error && <p className="mt-2 text-sm text-destructive" role="alert">{error}</p>}
    </div>
  );
}

export function GoogleAuthButton(props: GoogleAuthButtonProps) {
  if (!clientId) {
    return (
      <div className="w-full">
        <Button type="button" variant="outline" className="w-full" disabled>
          Connexion Google indisponible
        </Button>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Le fournisseur Google n’est pas encore configuré.
        </p>
      </div>
    );
  }

  return (
    <GoogleOAuthProvider clientId={clientId}>
      <ConfiguredGoogleAuthButton {...props} />
    </GoogleOAuthProvider>
  );
}
