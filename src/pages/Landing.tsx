import { useEffect, useRef, useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Building2, FolderOpen, PenTool } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import AuthModal from '@/components/AuthModal';
import { getLastRoute, consumeStayOnHome } from '@/lib/lastRoute';

const PARTICLE_COUNT = 120;

interface Particle {
  x: number; y: number; vx: number; vy: number;
  size: number; opacity: number; gold: boolean;
}

function useParticles(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const particles = useRef<Particle[]>([]);
  const animFrame = useRef(0);

  const init = useCallback((w: number, h: number) => {
    particles.current = Array.from({ length: PARTICLE_COUNT }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4,
      size: Math.random() * 3 + 0.8, opacity: Math.random() * 0.5 + 0.1,
      gold: Math.random() > 0.3,
    }));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      if (particles.current.length === 0) init(canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.current.forEach((p) => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.gold
          ? `rgba(212, 175, 55, ${p.opacity})`
          : `rgba(255, 255, 255, ${p.opacity * 0.5})`;
        ctx.fill();
      });
      animFrame.current = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(animFrame.current);
      window.removeEventListener('resize', resize);
    };
  }, [canvasRef, init]);
}

export default function Landing() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const navigate = useNavigate();
  const { user, role, signOut, loading } = useAuth();
  const [authModal, setAuthModal] = useState<{ open: boolean; role: 'owner' | 'client' }>({ open: false, role: 'owner' });
  
  // ✅ الحل: showSwitcher بيتحكم في الـ redirect
  // لو المستخدم ضغط "Return to my Workspace" مش هنعمل redirect تاني
  const [showSwitcher, setShowSwitcher] = useState(() => consumeStayOnHome());

  useParticles(canvasRef);

  useEffect(() => {
    if (loading) return;
    if (!user || !role) return;
    if (showSwitcher) return; // ✅ لو الـ switcher ظاهر، وقف الـ redirect

    const last = getLastRoute();
    const fallback = role === 'owner' ? '/owner' : '/client';
    const target = last && last.startsWith(`/${role}`) ? last : fallback;
    navigate(target, { replace: true });
  }, [loading, user, role, navigate, showSwitcher]);

  const handleReturnToWorkspace = () => {
    const savedRole = role || localStorage.getItem('appRole');
    if (savedRole === 'owner') {
      navigate('/owner', { replace: true });
    } else if (savedRole === 'client') {
      navigate('/client', { replace: true });
    }
  };

  const handlePortalClick = (targetRole: 'owner' | 'client') => {
    if (user && role === targetRole) {
      navigate(targetRole === 'owner' ? '/owner' : '/client', { replace: true });
    } else if (user && role && role !== targetRole) {
      signOut();
    } else {
      setAuthModal({ open: true, role: targetRole });
    }
  };

  const handleAuthSuccess = () => {
    setAuthModal({ open: false, role: authModal.role });
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0A0A0A]">
      <canvas ref={canvasRef} className="absolute inset-0 z-0" />

      <div className="relative z-10 flex h-full flex-col items-center justify-center px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7 }}
          className="mb-10 flex items-center justify-center w-24 h-24 rounded-2xl border-2 border-[#d4af37]"
          style={{ boxShadow: '0 0 30px rgba(212,175,55,0.4), 0 0 60px rgba(212,175,55,0.15), inset 0 0 20px rgba(212,175,55,0.1)' }}
        >
          <div className="relative">
            <Building2 className="w-12 h-12 text-[#d4af37]" strokeWidth={1.5} />
            <PenTool className="absolute -bottom-1 -right-1 w-5 h-5 text-[#d4af37]" strokeWidth={1.5} />
          </div>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="text-center text-2xl sm:text-3xl font-bold text-white mb-5 tracking-normal"
          style={{ fontFamily: "'Inter', system-ui, sans-serif" }}
        >
          Sketch-Based Property<br />
          <span className="relative inline-block mt-1">
            Recommendations System
            <span className="absolute left-0 right-0 bottom-[-6px] h-[3px] rounded-full bg-[#d4af37]" />
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="text-sm text-white/40 mb-12"
        >
          Select your portal to continue
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="flex flex-col sm:flex-row gap-4"
        >
          <button
            onClick={() => handlePortalClick('owner')}
            className="flex items-center justify-center gap-3 w-56 py-3.5 rounded-full border border-[#d4af37]/50 bg-transparent text-sm font-medium text-white transition-all hover:bg-[#d4af37]/10 hover:border-[#d4af37]"
          >
            <FolderOpen className="w-4 h-4 text-[#d4af37]" />
            Owner Portal
          </button>
          <button
            onClick={() => handlePortalClick('client')}
            className="flex items-center justify-center gap-3 w-56 py-3.5 rounded-full border border-[#d4af37]/50 bg-transparent text-sm font-medium text-white transition-all hover:bg-[#d4af37]/10 hover:border-[#d4af37]"
          >
            <PenTool className="w-4 h-4 text-[#d4af37]" />
            Client Workspace
          </button>
        </motion.div>

        {/* ✅ الزر بيظهر دايماً - مش بيستنى user أو role يتحمّلوا */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="mt-6"
        >
          <button
            onClick={handleReturnToWorkspace}
            style={{
              color: '#d4af37',
              textDecoration: 'underline',
              fontSize: '12px',
              cursor: 'pointer',
              background: 'none',
              border: 'none',
              fontWeight: '600',
            }}
          >
            Return to my Workspace
          </button>
        </motion.div>

        {user && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6 flex flex-col items-center gap-3">
            <span className="text-xs text-white/30">
              Signed in as <span className="text-white/60">{user.user_metadata?.phone || user.email}</span>
              {role && <span className="text-[#d4af37] ml-1">({role})</span>}
            </span>
            <div className="flex items-center gap-3">
              <button
                onClick={() => signOut()}
                className="text-xs text-white/40 hover:text-white/70 underline transition-colors"
              >
                Switch Portal
              </button>
              <button onClick={() => signOut()} className="text-xs text-white/30 hover:text-white/60 underline transition-colors">
                Sign Out
              </button>
            </div>
          </motion.div>
        )}

        <button
          onClick={signOut}
          className="mt-4 text-[10px] text-white/15 hover:text-white/40 transition-colors"
        >
          Clear Session
        </button>
      </div>

      <AuthModal
        open={authModal.open}
        onClose={() => setAuthModal({ ...authModal, open: false })}
        targetRole={authModal.role}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}