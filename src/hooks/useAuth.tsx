import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { User, Session } from '@supabase/supabase-js';

type AppRole = 'owner' | 'client';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  role: AppRole | null;
  loading: boolean;
  signOut: () => void;
  setRole: (role: AppRole) => void;
  isOwner: boolean;
  isClient: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRoleState] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);

  const setRole = useCallback((r: AppRole) => {
    setRoleState(r);
    localStorage.setItem('appRole', r); // ✅ بنحفظها
  }, []);

  const fetchRole = useCallback(async (userId: string): Promise<AppRole | null> => {
    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) return null;
      return (data?.role as AppRole) || null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, newSession) => {
        if (!mounted) return;

        setSession(newSession);
        setUser(newSession?.user ?? null);

        if (!newSession?.user) {
          setRoleState(null);
          localStorage.removeItem('appRole'); // ✅ بنمسحها لو مفيش يوزر
          setLoading(false);
          return;
        }

        const dbRole = await fetchRole(newSession.user.id);
        if (mounted) {
          setRoleState(dbRole);
          if (dbRole) localStorage.setItem('appRole', dbRole); // ✅ بنحفظها
          setLoading(false);
        }
      }
    );

    supabase.auth.getSession().then(async ({ data: { session: s } }) => {
      if (!mounted) return;

      setSession(s);
      setUser(s?.user ?? null);

      if (!s?.user) {
        setRoleState(null);
        localStorage.removeItem('appRole');
        setLoading(false);
        return;
      }

      const dbRole = await fetchRole(s.user.id);
      if (mounted) {
        setRoleState(dbRole);
        if (dbRole) localStorage.setItem('appRole', dbRole); // ✅ بنحفظها
        setLoading(false);
      }
    });

    const safetyTimer = setTimeout(() => {
      if (mounted) setLoading(false);
    }, 1200);

    return () => {
      mounted = false;
      clearTimeout(safetyTimer);
      subscription.unsubscribe();
    };
  }, [fetchRole]);

  const signOut = useCallback(() => {
    localStorage.clear();
    sessionStorage.clear();
    setUser(null);
    setSession(null);
    setRoleState(null);
    supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    window.location.href = '/';
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user, session, role, loading,
        signOut, setRole,
        isOwner: role === 'owner',
        isClient: role === 'client',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}