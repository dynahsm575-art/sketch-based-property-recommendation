import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Loader2, Phone, Eye, EyeOff } from 'lucide-react';
import { getLastRoute } from '@/lib/lastRoute';

type AppRole = 'owner' | 'client';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  targetRole: AppRole;
  onSuccess: () => void;
}

function phoneToEmail(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return `${digits}@phone.local`;
}

export default function AuthModal({ open, onClose, targetRole, onSuccess }: AuthModalProps) {
  const { user, setRole } = useAuth();
  const navigate = useNavigate();
  const portalLabel = targetRole === 'owner' ? 'Owner Portal' : 'Client Workspace';
  const targetPath = targetRole === 'owner' ? '/owner' : '/client';
  const processing = useRef(false);

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset form on open/close
  useEffect(() => {
    if (!open) {
      processing.current = false;
      setError(null);
      setLoading(false);
    }
  }, [open]);

  // If user already logged in when modal opens, assign role and redirect
  useEffect(() => {
    if (!open || !user?.id || processing.current) return;
    assignRoleAndRedirect(user.id);
  }, [open, user?.id]);

  const assignRoleAndRedirect = async (userId: string) => {
    if (processing.current) return;
    processing.current = true;

    try {
      const { data: existing, error: fetchErr } = await supabase
        .from('user_roles')
        .select('id, role')
        .eq('user_id', userId)
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (fetchErr) throw fetchErr;

      if (existing) {
        const { error: updateError } = await supabase
          .from('user_roles')
          .update({ role: targetRole })
          .eq('user_id', userId);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('user_roles')
          .insert({ user_id: userId, role: targetRole });
        if (insertError) throw insertError;
      }

      setRole(targetRole);
      onSuccess();
      // Prefer last visited route if it belongs to this portal
      const last = getLastRoute();
      const dest = last && last.startsWith(targetPath) ? last : targetPath;
      navigate(dest, { replace: true });
    } catch (err) {
      console.error('Auth redirect error:', err);
      processing.current = false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedPhone = phone.trim();
    if (!trimmedPhone || trimmedPhone.replace(/\D/g, '').length < 7) {
      setError('Enter a valid phone number');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    const fakeEmail = phoneToEmail(trimmedPhone);

    try {
      if (isSignUp) {
       const { data, error: signUpErr } = await supabase.auth.signUp({
  email: fakeEmail,
  password,
  options: { 
    data: { phone: trimmedPhone },
  },
});
        if (signUpErr) {
          if (signUpErr.message.includes('already registered')) {
            setError('This phone number is already registered. Please sign in.');
          } else {
            setError(signUpErr.message);
          }
          return;
        }
        if (data.user) {
          await assignRoleAndRedirect(data.user.id);
        }
      } else {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email: fakeEmail,
          password,
        });
        if (signInErr) {
          setError('Invalid phone number or password');
          return;
        }
        if (data.user) {
          await assignRoleAndRedirect(data.user.id);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Unexpected error');
    } finally {
      setLoading(false);
    }
  };

  const inputCls = 'w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-blue-500/50 transition-colors';

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="bg-[#0E0E0E] border border-white/10 text-white max-w-md p-0 overflow-hidden">
        <div className="p-6 pb-2">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-white text-center">
              {portalLabel}
            </DialogTitle>
            <DialogDescription className="text-white/40 text-center text-xs mt-1">
              {isSignUp ? 'Create an account with your phone number' : 'Sign in with your phone number'}
            </DialogDescription>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
              {error}
            </div>
          )}

          <div>
            <label className="text-[10px] uppercase tracking-wider text-white/30 mb-1.5 block">Phone Number</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 234 567 8900"
                className={`${inputCls} pl-10`}
                autoComplete="off"
                autoFocus
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] uppercase tracking-wider text-white/30 mb-1.5 block">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`${inputCls} pr-10`}
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-white/40 hover:text-white/80 hover:bg-white/5 transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg text-sm font-medium text-white bg-blue-600 transition-all hover:bg-blue-500 active:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Processing…</>
            ) : (
              isSignUp ? 'Create Account' : 'Sign In'
            )}
          </button>

          <button
            type="button"
            onClick={() => { setIsSignUp(!isSignUp); setError(null); }}
            className="w-full text-center text-xs text-white/40 hover:text-white/70 transition-colors py-1"
          >
            {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
