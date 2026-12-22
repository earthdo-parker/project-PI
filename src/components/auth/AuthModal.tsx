import { Loader2 } from 'lucide-react';
import React, { useState } from 'react';
import { AlertBanner } from '../ui/AlertBanner';
import { Modal } from '../ui/Modal';
import { apiRequest, setAuthToken } from '../../services/apiClient';

interface AuthUser {
  id: number;
  name: string;
  email: string;
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

type AuthTab = 'login' | 'register' | 'forgot';

export function AuthModal({ open, onClose, onAuthenticated }: AuthModalProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (tab === 'register' && !privacyAccepted) {
      setError('Anda perlu menyetujui kebijakan privasi dan pemrosesan data pribadi.');
      return;
    }

    setLoading(true);
    try {
      if (tab === 'login') {
        const res = await apiRequest<{ token: string; user: AuthUser }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.data.token);
        onAuthenticated(res.data.user);
        onClose();
      } else if (tab === 'register') {
        const res = await apiRequest<{ token: string; user: AuthUser }>('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name,
            email,
            password,
            password_confirmation: passwordConfirmation,
            privacy_consent: true,
          }),
        });
        setAuthToken(res.data.token);
        onAuthenticated(res.data.user);
        onClose();
      } else {
        const res = await apiRequest<{ reset_note?: string }>('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setSuccess(
          res.message ||
            'Jika email terdaftar, instruksi atur ulang kata sandi telah diproses.',
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        tab === 'login'
          ? 'Masuk ke Akun MediCheck'
          : tab === 'register'
            ? 'Buat Akun MediCheck'
            : 'Lupa Kata Sandi'
      }
      description="Hubungkan aplikasi ke backend Laravel untuk menyimpan data pribadi secara terisolasi."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="inline-flex w-full rounded-lg border border-[#E2EAE5] bg-[#F6FAF7] p-1">
          {(
            [
              ['login', 'Masuk'],
              ['register', 'Daftar'],
              ['forgot', 'Lupa Sandi'],
            ] as Array<[AuthTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setError('');
                setSuccess('');
              }}
              className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
                tab === id
                  ? 'bg-white text-[#0F684A] shadow-xs'
                  : 'text-[#68776F] hover:text-[#25352F]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <AlertBanner variant="danger" title="Gagal">
            {error}
          </AlertBanner>
        )}
        {success && (
          <AlertBanner variant="info" title="Permintaan Diproses">
            {success}
          </AlertBanner>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {tab === 'register' && (
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Nama Lengkap</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama lengkap Anda"
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              />
            </label>
          )}

          <label className="block space-y-1 text-xs font-medium text-[#25352F]">
            <span>Alamat Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@contoh.com"
              className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
            />
          </label>

          {tab !== 'forgot' && (
            <label className="block space-y-1 text-xs font-medium text-[#25352F]">
              <span>Kata Sandi</span>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
              />
            </label>
          )}

          {tab === 'register' && (
            <>
              <label className="block space-y-1 text-xs font-medium text-[#25352F]">
                <span>Konfirmasi Kata Sandi</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  placeholder="Ulangi kata sandi"
                  className="w-full rounded-lg border border-[#E2EAE5] px-3 py-2 text-sm focus:border-[#0F684A] focus:outline-none focus:ring-2 focus:ring-[#0F684A]/20"
                />
              </label>

              <label className="flex items-start gap-2.5 text-xs text-[#516159]">
                <input
                  type="checkbox"
                  checked={privacyAccepted}
                  onChange={(e) => setPrivacyAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#0F684A]"
                />
                <span>
                  Saya memahami bahwa MediCheck menyimpan data obat secara pribadi untuk akun saya dan bukan pengganti dokter atau apoteker.
                </span>
              </label>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F684A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094B37] disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {tab === 'login'
                ? 'Masuk'
                : tab === 'register'
                  ? 'Daftar Sekarang'
                  : 'Kirim Instruksi Reset'}
            </span>
          </button>
        </form>
      </div>
    </Modal>
  );
}
