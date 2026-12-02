import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/hooks/useAuth';
import { authService } from '@/services/auth.service';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : 'La demande a échoué.';
}

export function ProfilePage() {
  const { user, refreshUser, logout } = useAuth();
  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  useEffect(() => {
    setFirstName(user?.firstName ?? '');
    setLastName(user?.lastName ?? '');
    setPhone(user?.phone ?? '');
  }, [user?.firstName, user?.lastName, user?.phone]);

  const updateProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileError(null);
    setProfileMessage(null);
    setIsSavingProfile(true);
    try {
      await authService.updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() || null,
      });
      await refreshUser();
      setProfileMessage('Votre profil a été mis à jour.');
    } catch (error) {
      setProfileError(messageFrom(error));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const updatePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError(null);
    setPasswordMessage(null);
    setIsSavingPassword(true);
    try {
      await authService.changePassword(currentPassword, newPassword, confirmPassword);
      setPasswordMessage('Mot de passe modifié. Vous allez être déconnecté.');
      await logout();
    } catch (error) {
      setPasswordError(messageFrom(error));
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className="container-dunamis space-y-6 py-8">
      <h1 className="font-heading text-heading-xl text-black-deep">Mon profil</h1>
      <Card>
        <CardHeader><CardTitle>Informations personnelles</CardTitle></CardHeader>
        <CardContent>
          {profileError && <Alert variant="destructive" className="mb-4"><AlertCircle className="h-4 w-4" /><AlertDescription>{profileError}</AlertDescription></Alert>}
          {profileMessage && <Alert className="mb-4"><CheckCircle2 className="h-4 w-4" /><AlertDescription>{profileMessage}</AlertDescription></Alert>}
          <form onSubmit={event => void updateProfile(event)} className="grid gap-4 sm:grid-cols-2">
            <Input label="Prénom" required maxLength={50} value={firstName} onChange={event => setFirstName(event.target.value)} />
            <Input label="Nom" required maxLength={50} value={lastName} onChange={event => setLastName(event.target.value)} />
            <Input label="E-mail" type="email" value={user?.email ?? ''} disabled />
            <Input label="Téléphone" type="tel" value={phone} onChange={event => setPhone(event.target.value)} placeholder="+228 XX XX XX XX" />
            <div className="sm:col-span-2">
              <Button type="submit" loading={isSavingProfile}>Enregistrer le profil</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Modifier mon mot de passe</CardTitle></CardHeader>
        <CardContent>
          {passwordError && <Alert variant="destructive" className="mb-4"><AlertCircle className="h-4 w-4" /><AlertDescription>{passwordError}</AlertDescription></Alert>}
          {passwordMessage && <Alert className="mb-4"><CheckCircle2 className="h-4 w-4" /><AlertDescription>{passwordMessage}</AlertDescription></Alert>}
          <form onSubmit={event => void updatePassword(event)} className="grid gap-4 sm:max-w-xl">
            <Input type="password" label="Mot de passe actuel" autoComplete="current-password" required value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} />
            <Input type="password" label="Nouveau mot de passe" autoComplete="new-password" minLength={8} required value={newPassword} onChange={event => setNewPassword(event.target.value)} />
            <Input type="password" label="Confirmer le nouveau mot de passe" autoComplete="new-password" required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} />
            <Button type="submit" loading={isSavingPassword}>Modifier le mot de passe</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
