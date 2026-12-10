import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { ShieldCheck, Mail, Lock, User, Phone, ArrowRight } from 'lucide-react';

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
      if (!phoneRegex.test(mobile.replace(/\s+/g, ''))) return 'Enter a valid mobile number with country code (e.g., +919876543210).';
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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="p-2 bg-emerald-600 rounded-xl text-white">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">RoomLedger</h1>
            <p className="text-xs text-slate-500">End-to-End Synchronized Room Finances</p>
          </div>
        </div>

        {message && (
          <div
            className={`mb-4 p-3 rounded-lg text-sm ${
              message.type === 'error'
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}
          >
            {message.text}
          </div>
        )}

        {mode === 'verify_otp' ? (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Enter 6-Digit Email Verification Code
            </label>
            <input
              type="text"
              maxLength={6}
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              className="w-full px-4 py-2.5 text-center tracking-widest text-lg font-mono border rounded-xl dark:bg-slate-800 dark:border-slate-700"
              placeholder="123456"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-xl"
            >
              {loading ? 'Verifying...' : 'Verify & Activate Account'}
            </button>
          </form>
        ) : (
          <form
            onSubmit={mode === 'login' ? handleLogin : mode === 'register' ? handleRegister : handlePasswordReset}
            className="space-y-3.5"
          >
            {mode === 'register' && (
              <>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700"
                  />
                </div>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
                  <input
                    type="tel"
                    required
                    placeholder="Mobile Number (+91...)"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700"
                  />
                </div>
              </>
            )}

            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="email"
                required
                placeholder="Email Address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700"
              />
            </div>

            {mode !== 'reset' && (
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
                <input
                  type="password"
                  required
                  placeholder="Password (min 8 chars)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700"
                />
              </div>
            )}

            {mode === 'register' && (
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
                <input
                  type="password"
                  required
                  placeholder="Confirm Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-xl flex items-center justify-center gap-2"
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

        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between text-xs text-slate-600 dark:text-slate-400">
          {mode === 'login' ? (
            <>
              <button onClick={() => setMode('register')} className="text-emerald-600 font-medium">
                Create new account
              </button>
              <button onClick={() => setMode('reset')}>Forgot password?</button>
            </>
          ) : (
            <button onClick={() => setMode('login')} className="text-emerald-600 font-medium">
              Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
