import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { useSmartMatch } from '../context/SmartMatchContext';
import { authApi } from '../services/api';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

interface AuthPageProps {
  initialMode?: AuthMode;
}

export const AuthPage: React.FC<AuthPageProps> = ({ initialMode }) => {
  const {
    isAuthenticated,
    authLoading,
    authError,
    clearAuthError,
    loginWithCredentials,
    registerStudentAccount,
  } = useSmartMatch();

  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const resolveModeFromPath = (): AuthMode => {
    if (initialMode) return initialMode;
    if (location.pathname.includes('/register')) return 'register';
    if (location.pathname.includes('/forgot-password')) return 'forgot';
    if (location.pathname.includes('/reset-password')) return 'reset';
    if (searchParams.get('mode') === 'register') return 'register';
    return 'login';
  };

  const [mode, setMode] = useState<AuthMode>(resolveModeFromPath);
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetToken, setResetToken] = useState(() => searchParams.get('token') ?? '');

  // UI state
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const redirectTarget =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/dashboard';

  useEffect(() => {
    setMode(resolveModeFromPath());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, initialMode]);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      navigate(redirectTarget, { replace: true });
    }
  }, [authLoading, isAuthenticated, navigate, redirectTarget]);

  const switchMode = (nextMode: AuthMode) => {
    if (submitting || nextMode === mode) return;
    setIsTransitioning(true);
    setFormError(null);
    setFormSuccess(null);
    clearAuthError();

    window.setTimeout(() => {
      setMode(nextMode);
      setIsTransitioning(false);
      if (nextMode === 'login') navigate('/auth/login', { replace: true });
      else if (nextMode === 'register') navigate('/auth/register', { replace: true });
      else if (nextMode === 'forgot') navigate('/auth/forgot-password', { replace: true });
      else if (nextMode === 'reset') navigate('/auth/reset-password', { replace: true });
    }, 160);
  };

  const validateEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    clearAuthError();

    if (mode === 'login') {
      if (!validateEmail(email)) {
        setFormError('Please enter a valid email address.');
        return;
      }
      if (!password) {
        setFormError('Please enter your password.');
        return;
      }
      setSubmitting(true);
      const ok = await loginWithCredentials(email.trim(), password);
      setSubmitting(false);
      if (ok) {
        navigate(redirectTarget, { replace: true });
      }
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setFormError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (!validateEmail(email)) {
        setFormError('Please enter a valid email address.');
        return;
      }
      if (password.length < 6) {
        setFormError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setFormError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      const ok = await registerStudentAccount({
        name: fullName.trim(),
        email: email.trim(),
        password,
      });
      setSubmitting(false);
      if (ok) {
        navigate(redirectTarget, { replace: true });
      }
      return;
    }

    if (mode === 'forgot') {
      if (!validateEmail(email)) {
        setFormError('Please enter a valid email address.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await authApi.forgotPassword(email.trim());
        if (!res.emailConfigured) {
          setFormError(res.message);
        } else {
          setFormSuccess(res.message);
        }
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Unable to request password reset.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'reset') {
      if (resetToken.trim().length < 16) {
        setFormError('Please provide a valid password reset token.');
        return;
      }
      if (password.length < 6) {
        setFormError('New password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setFormError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        await authApi.resetPassword(resetToken.trim(), password);
        setFormSuccess('Your password has been updated. You can now sign in.');
        setPassword('');
        setConfirmPassword('');
        window.setTimeout(() => switchMode('login'), 1200);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Password reset failed.');
      } finally {
        setSubmitting(false);
      }
    }
  };

  const activeError = formError || authError;
  const isRegisterView = mode === 'register';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F8FA] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-5 flex w-full max-w-5xl items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#686B78] transition-colors hover:text-[#FC8019]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to SmartMatch</span>
        </Link>
        <span className="text-xs font-medium text-[#686B78]">Campus Group Food Ordering</span>
      </div>

      {/* Large Rounded Outer Container */}
      <div className="relative w-full max-w-5xl overflow-hidden rounded-[2.25rem] border border-[#E9E9EB] bg-white shadow-xl">
        <div className="grid min-h-[600px] grid-cols-1 md:grid-cols-12">
          {/* Left White Section: Form */}
          <div className="relative z-10 flex flex-col justify-between bg-white p-7 sm:p-10 md:col-span-7 lg:p-12">
            {/* SmartMatch Logo */}
            <Link to="/" className="inline-flex w-fit items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FC8019] text-white shadow-sm">
                <Flame className="h-5 w-5" />
              </span>
              <span className="font-['Plus_Jakarta_Sans'] text-xl font-extrabold tracking-tight text-[#282C3F]">
                Swiggy <span className="text-[#FC8019]">SmartMatch</span>
              </span>
            </Link>

            {/* Centered Form Content */}
            <div
              className={`mx-auto my-8 w-full max-w-md transition-all duration-200 ${
                isTransitioning ? 'translate-y-2 opacity-0' : 'translate-y-0 opacity-100'
              }`}
            >
              <h1 className="font-['Plus_Jakarta_Sans'] text-3xl font-extrabold tracking-tight text-[#282C3F]">
                {mode === 'login' && 'Sign In'}
                {mode === 'register' && 'Create Account'}
                {mode === 'forgot' && 'Forgot Password'}
                {mode === 'reset' && 'Reset Password'}
              </h1>
              <p className="mt-2 text-sm text-[#686B78]">
                {mode === 'login' && 'Welcome back, food lover!'}
                {mode === 'register' && 'Join your campus food squad in seconds.'}
                {mode === 'forgot' && "Enter your email and we'll generate a secure reset link."}
                {mode === 'reset' && 'Choose a new password for your SmartMatch account.'}
              </p>

              {activeError && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#E43B4B]/25 bg-[#E43B4B]/10 px-4 py-3 text-xs font-medium text-[#B81F2F]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{activeError}</span>
                </div>
              )}

              {formSuccess && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#48C479]/30 bg-[#48C479]/10 px-4 py-3 text-xs font-medium text-[#1B7A43]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formSuccess}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                {mode === 'register' && (
                  <div>
                    <label htmlFor="auth-name" className="sr-only">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#686B78]" />
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        placeholder="Full Name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        disabled={submitting}
                        className="w-full rounded-full border border-[#E9E9EB] bg-[#F7F8FA] py-3.5 pr-4 pl-11 text-sm text-[#282C3F] placeholder-[#686B78] transition-colors focus:border-[#FC8019] focus:bg-white focus:outline-none disabled:opacity-60"
                      />
                    </div>
                  </div>
                )}

                {mode !== 'reset' && (
                  <div>
                    <label htmlFor="auth-email" className="sr-only">
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#686B78]" />
                      <input
                        id="auth-email"
                        type="email"
                        autoComplete="email"
                        placeholder="Email address"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        disabled={submitting}
                        className="w-full rounded-full border border-[#E9E9EB] bg-[#F7F8FA] py-3.5 pr-4 pl-11 text-sm text-[#282C3F] placeholder-[#686B78] transition-colors focus:border-[#FC8019] focus:bg-white focus:outline-none disabled:opacity-60"
                      />
                    </div>
                  </div>
                )}

                {mode === 'reset' && (
                  <div>
                    <label htmlFor="auth-token" className="sr-only">
                      Reset Token
                    </label>
                    <input
                      id="auth-token"
                      type="text"
                      placeholder="Paste reset token"
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      disabled={submitting}
                      className="w-full rounded-full border border-[#E9E9EB] bg-[#F7F8FA] px-5 py-3.5 text-sm text-[#282C3F] placeholder-[#686B78] transition-colors focus:border-[#FC8019] focus:bg-white focus:outline-none disabled:opacity-60"
                    />
                  </div>
                )}

                {(mode === 'login' || mode === 'register' || mode === 'reset') && (
                  <div>
                    <label htmlFor="auth-password" className="sr-only">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#686B78]" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        placeholder={mode === 'reset' ? 'New Password' : 'Password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={submitting}
                        className="w-full rounded-full border border-[#E9E9EB] bg-[#F7F8FA] py-3.5 pr-12 pl-11 text-sm text-[#282C3F] placeholder-[#686B78] transition-colors focus:border-[#FC8019] focus:bg-white focus:outline-none disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute top-1/2 right-4 -translate-y-1/2 text-[#686B78] hover:text-[#282C3F]"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {(mode === 'register' || mode === 'reset') && (
                  <div>
                    <label htmlFor="auth-confirm-password" className="sr-only">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#686B78]" />
                      <input
                        id="auth-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Confirm Password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        disabled={submitting}
                        className="w-full rounded-full border border-[#E9E9EB] bg-[#F7F8FA] py-3.5 pr-12 pl-11 text-sm text-[#282C3F] placeholder-[#686B78] transition-colors focus:border-[#FC8019] focus:bg-white focus:outline-none disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="absolute top-1/2 right-4 -translate-y-1/2 text-[#686B78] hover:text-[#282C3F]"
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'login' && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-semibold text-[#FC8019] hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#FC8019] py-3.5 text-sm font-bold text-white shadow-md shadow-[#FC8019]/20 transition-all hover:bg-[#E26E0F] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {mode === 'login' && (submitting ? 'Signing In...' : 'Sign In')}
                    {mode === 'register' && (submitting ? 'Creating Account...' : 'Create Account')}
                    {mode === 'forgot' && (submitting ? 'Generating Link...' : 'Send Reset Link')}
                    {mode === 'reset' && (submitting ? 'Updating Password...' : 'Update Password')}
                  </span>
                </button>

                {(mode === 'forgot' || mode === 'reset') && (
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="text-xs font-semibold text-[#686B78] hover:text-[#FC8019]"
                    >
                      Back to Sign In
                    </button>
                  </div>
                )}
              </form>
            </div>

            <p className="text-[11px] text-[#686B78]">
              Swiggy account connection is optional and can be linked later inside your dashboard.
            </p>
          </div>

          {/* Right Vibrant Orange Section with Large Curved Boundary */}
          <div className="relative flex flex-col items-center justify-center bg-[#FC8019] p-8 text-center text-white sm:p-10 md:col-span-5 md:pl-14">
            {/* Curved Boundary SVG on Desktop */}
            <svg
              aria-hidden="true"
              viewBox="0 0 100 800"
              preserveAspectRatio="none"
              className="pointer-events-none absolute top-0 bottom-0 -left-1 hidden h-full w-16 text-white md:block"
            >
              <path d="M0,0 L45,0 C95,220 95,580 45,800 L0,800 Z" fill="currentColor" />
            </svg>

            <div
              className={`relative z-10 max-w-xs transition-all duration-200 ${
                isTransitioning ? 'scale-95 opacity-0' : 'scale-100 opacity-100'
              }`}
            >
              <h2 className="font-['Plus_Jakarta_Sans'] text-3xl font-extrabold tracking-tight">
                {isRegisterView ? 'New around here?' : 'Hey, welcome back! 🧡'}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/90">
                {isRegisterView
                  ? 'Good food, great people, better plans.'
                  : 'Your food squad missed you.'}
              </p>

              <button
                type="button"
                onClick={() => switchMode(isRegisterView ? 'login' : 'register')}
                disabled={submitting}
                className="mt-7 inline-flex items-center justify-center rounded-full border-2 border-white bg-transparent px-8 py-3 text-sm font-bold text-white transition-all hover:bg-white hover:text-[#FC8019] disabled:opacity-60"
              >
                {isRegisterView ? 'Sign In' : 'Sign Up'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
