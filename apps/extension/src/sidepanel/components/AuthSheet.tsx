import { useState } from 'react';
import type { EmailOtpSendResponse } from '@sellpilot/shared';

interface AuthSheetProps {
  open: boolean;
  onClose: () => void;
  onRequestEmailCode: (email: string) => Promise<EmailOtpSendResponse>;
  onEmailSignIn: (email: string, verificationCode: string, countryCode: 'ID' | 'US') => Promise<void>;
}

export function AuthSheet({
  open,
  onClose,
  onRequestEmailCode,
  onEmailSignIn
}: AuthSheetProps) {
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState<'ID' | 'US'>('ID');
  const [codeSent, setCodeSent] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleRequestCode(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await onRequestEmailCode(email.trim());
      setCodeSent(true);
      if (res.delivery === 'dev_preview' && res.devPreviewCode) {
        setDevPreviewCode(res.devPreviewCode);
        setVerificationCode(res.devPreviewCode);
      } else {
        setDevPreviewCode(null);
        setVerificationCode('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !verificationCode.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await onEmailSignIn(email.trim(), verificationCode.trim(), countryCode);
      setCodeSent(false);
      setVerificationCode('');
      setDevPreviewCode(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/40 p-2 sm:items-center">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Unlock 20 Free Actions / Month
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Verify your seller email via 6-digit OTP to add +15 free monthly actions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sign In"
            className="rounded px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <form
          onSubmit={(e) => void (codeSent ? handleVerifyCode(e) : handleRequestCode(e))}
          className="mt-3 space-y-2.5"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700" htmlFor="sp-auth-email">
              Work or Shop Email
            </label>
            <input
              id="sp-auth-email"
              type="email"
              required
              disabled={codeSent}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seller@yourshop.com"
              className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700" htmlFor="sp-auth-region">
              Primary Billing Region
            </label>
            <select
              id="sp-auth-region"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value === 'US' ? 'US' : 'ID')}
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="ID">Indonesia (Shopee / IDR Rp79.000)</option>
              <option value="US">Global (Etsy / USD $12)</option>
            </select>
          </div>

          {codeSent && (
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700" htmlFor="sp-auth-otp">
                  6-Digit Verification Code
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setCodeSent(false);
                    setVerificationCode('');
                    setDevPreviewCode(null);
                    setError(null);
                  }}
                  className="text-[11px] font-medium text-slate-600 underline hover:text-slate-900"
                >
                  Change email
                </button>
              </div>
              <input
                id="sp-auth-otp"
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs tracking-widest text-slate-900 focus:border-slate-900 focus:outline-none"
              />
              {devPreviewCode ? (
                <p className="mt-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] text-emerald-800">
                  Local dev sandbox code: <strong>{devPreviewCode}</strong> (auto-filled)
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-500">
                  Check your inbox for the 6-digit code (valid for 10 minutes).
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loading
              ? codeSent
                ? 'Verifying Code...'
                : 'Sending Verification Code...'
              : codeSent
                ? 'Verify & Unlock 20 Free Actions'
                : 'Send 6-Digit Verification Code'}
          </button>
        </form>
      </div>
    </div>
  );
}
