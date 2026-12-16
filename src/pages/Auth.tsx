import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Mail, Lock, User, Phone, ArrowRight, Users, Camera, WifiOff } from 'lucide-react';

type AuthMode = 'login' | 'register' | 'verify_otp' | 'reset';

export default function Auth() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const validateInputs = () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^\+?[1-9]\d{7,14}$/;
    if (!emailRegex.test(email)) return 'Enter a valid email address.';
    if (mode === 'register') {
      if (fullName.trim().length < 2) return 'Full name is required.';
      if (!phoneRegex.test(mobile.replace(/\s+/g, ''))) {
        return 'Enter a valid mobile number with country code (e.g., +919876543210).';
      }
      if (password.length < 8) return 'Password must be at least 8 characters.';
      if (password !== confirmPassword) return 'Passwords do not match.';
    }
    return null;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateInputs();
    if (err) return setMessage({ type: 'error', text: err });

    setLoading(true);
    setMessage(null);
    const { error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { full_name: fullName.trim(), mobile_number: mobile.trim() }
      }
    });

    setLoading(false);
    if (error) {
      setMessage({ type: 'error', text: error.message });
    } else {
      setMode('verify_otp');
      setMessage({ type: 'success', text: 'Verification code sent to your email.' });
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: otp.trim(),
      type: 'signup'
    });

    if (!error && data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        mobile_number: mobile.trim()
      });
    }
    setLoading(false);
    if (error) setMessage({ type: 'error', text: error.message });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password
    });
    setLoading(false);
    if (error) setMessage({ type: 'error', text: error.message });
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/settings`
    });
    setLoading(false);
    setMessage(
      error
        ? { type: 'error', text: error.message }
        : { type: 'success', text: 'Password reset link sent to your email.' }
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl grid lg:grid-cols-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        {/* Left Panel: Clear, Plain-Language About the App */}
        <div className="lg:col-span-6 bg-slate-900 text-white p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <img
                src="/icons/expense-tracker-icon.svg"
                alt="Room Expense Tracker"
                className="w-9 h-9 rounded-xl object-cover shrink-0"
              />
              <span className="text-lg font-semibold tracking-tight">Room Expense Tracker</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-snug mt-6">
              Shared room expenses, kept simple and clear.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed mt-3">
              Built for flatmates and hostel roommates to pool monthly money, record daily purchases in seconds, and see what is left without messy notebooks or spreadsheets.
            </p>

            <div className="space-y-4 mt-7">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-slate-800 text-teal-400 shrink-0 mt-0.5">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">One shared room pool</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Invite roommates with a single link or 6-character code so everyone stays on the same page.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-slate-800 text-teal-400 shrink-0 mt-0.5">
                  <Camera className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">Item previews & receipt photos</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Type items in English, Hindi, or Nepali and attach photos of what you bought.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-slate-800 text-teal-400 shrink-0 mt-0.5">
                  <WifiOff className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">Works even without internet</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Log expenses inside the shop or market offline—everything syncs automatically when back online.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500 mt-8 pt-4 border-t border-slate-800">
            Free shared room ledger • Synced across mobile & desktop
          </p>
        </div>

        {/* Right Panel: Sign In / Create Account Form */}
        <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-center">
          <div className="mb-6">
            <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
              {mode === 'login' && 'Sign in to your room'}
              {mode === 'register' && 'Create your account'}
              {mode === 'verify_otp' && 'Verify your email'}
              {mode === 'reset' && 'Reset your password'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {mode === 'login' && 'Enter your email and password to open your shared ledger.'}
              {mode === 'register' && 'Set up your profile to create or join a shared room.'}
              {mode === 'verify_otp' && 'Check your inbox for the 6-digit confirmation code.'}
              {mode === 'reset' && 'We will email you a link to choose a new password.'}
            </p>
          </div>

          {message && (
            <div
              className={`mb-4 p-3 rounded-xl text-xs sm:text-sm ${
                message.type === 'error'
                  ? 'bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900'
                  : 'bg-teal-50 text-teal-800 border border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-900'
              }`}
            >
              {message.text}
            </div>
          )}

          {mode === 'verify_otp' ? (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="w-full px-4 py-2.5 text-center tracking-widest text-lg font-mono border border-slate-200 rounded-xl dark:bg-slate-800 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                  placeholder="123456"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium rounded-xl transition"
              >
                {loading ? 'Verifying...' : 'Verify & Activate Account'}
              </button>
            </form>
          ) : (
            <form
              onSubmit={
                mode === 'login' ? handleLogin : mode === 'register' ? handleRegister : handlePasswordReset
              }
              className="space-y-3.5"
            >
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                      <input
                        type="text"
                        required
                        placeholder="e.g., Sanjog Gaudel"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Mobile Number
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                      <input
                        type="tel"
                        required
                        placeholder="+919876543210"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                    <input
                      type="password"
                      required
                      placeholder="Minimum 8 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                    />
                  </div>
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                    <input
                      type="password"
                      required
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium rounded-xl flex items-center justify-center gap-2 transition mt-1"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                  ? 'Create Account'
                  : 'Send Reset Link'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            {mode === 'login' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMessage(null);
                    setMode('register');
                  }}
                  className="text-teal-700 dark:text-teal-400 font-medium hover:underline"
                >
                  Create new account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMessage(null);
                    setMode('reset');
                  }}
                  className="hover:text-slate-900 dark:hover:text-slate-200"
                >
                  Forgot password?
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMessage(null);
                  setMode('login');
                }}
                className="text-teal-700 dark:text-teal-400 font-medium hover:underline"
              >
                Back to Sign In
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
