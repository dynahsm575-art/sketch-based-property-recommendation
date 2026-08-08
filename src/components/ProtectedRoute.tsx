import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

type AppRole = 'owner' | 'client';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole: AppRole;
}

export default function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();

  const effectiveRole = role || (localStorage.getItem('appRole') as AppRole | null);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#0A0A0A]">
        <div className="text-white/40 text-sm">Loading...</div>
      </div>
    );
  }

  if (!user) {
    navigate('/', { replace: true });
    return null;
  }

  if (effectiveRole && effectiveRole !== requiredRole) {
    const correctPath = effectiveRole === 'owner' ? '/owner' : '/client';
    navigate(correctPath, { replace: true });
    return null;
  }

  return <>{children}</>;
}