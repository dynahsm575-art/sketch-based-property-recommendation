 import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Home, Plus, Pencil, Trash2, X, Building2, LayoutGrid, List, Upload, Image as ImageIcon, Search, Clock, Minus, ChevronRight, Eye, LogOut, UserCircle, Heart } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import OwnerProfile from '@/components/OwnerProfile';
import { saveLastRoute, markStayOnHome } from '@/lib/lastRoute';

interface Apartment {
  id: string;
  name: string;
  location: string;
  price: number;
  area: number;
  description: string;
  highlight_feature: string;
  room_breakdown: Record<string, number>;
  image_url: string;
  image_urls?: string[];
  status: string;
  created_at?: string;
  updated_at?: string;
}

type ApartmentForm = Omit<Apartment, 'id' | 'created_at' | 'updated_at'>;

type SizeFilter = 'all' | 'small' | 'medium' | 'luxury';
type AvailabilityStatus = 'available' | 'sold';

interface RoomRow {
  type: string;
  area: number;
}

const emptyForm: ApartmentForm = {
  name: '',
  location: '',
  price: 0,
  area: 0,
  description: '',
  highlight_feature: '',
  room_breakdown: {},
  image_url: '',
  image_urls: [],
  status: 'available',
};

const ROOM_TYPES = ['Bedroom', 'Living Room', 'Kitchen', 'Bathroom', 'Office', 'Entrance', 'Storage'];
const REQUEST_TIMEOUT_MS = 8000;
const SAVE_REQUEST_TIMEOUT_MS = 8000;
const SAVE_SUCCESS_DELAY_MS = 700;
const SAVE_APARTMENT_FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/save-apartment`;

const sanitizeIntegerNumber = (value: unknown, fallback = 0) => {
  const cleaned = String(value ?? '')
    .replace(/,/g, '')
    .replace(/[^0-9.]/g, '');

  if (!cleaned) return fallback;

  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? Math.round(parsed) : fallback;
};

const sanitizeDecimalNumber = (value: unknown, fallback = 0) => {
  const cleaned = String(value ?? '')
    .replace(/,/g, '')
    .replace(/[^0-9.]/g, '');

  if (!cleaned) return fallback;

  const [whole = '', ...fraction] = cleaned.split('.');
  const normalized = fraction.length > 0 ? `${whole}.${fraction.join('')}` : whole;
  if (!normalized) return fallback;

  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const sanitizeImageUrl = (value: unknown) => {
  const trimmed = String(value ?? '').trim();
  return trimmed.length > 0 ? trimmed : null;
};

const getActionErrorMessage = (error: unknown) => {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return 'Database Connection Error: request timed out after 4 seconds.';
  }

  if (typeof error === 'object' && error !== null) {
    const candidate = error as {
      message?: string;
      details?: string | null;
      hint?: string | null;
      code?: string | null;
    };

    const parts = [
      candidate.message,
      candidate.details,
      candidate.hint,
      candidate.code ? `Code: ${candidate.code}` : null,
    ].filter((part): part is string => Boolean(part && String(part).trim()));

    if (parts.length > 0) {
      return parts.join(' | ');
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Unexpected backend error.';
};

const invokeSaveApartmentFunction = async (
  payload: Record<string, unknown>,
  signal: AbortSignal,
) => {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;

  if (sessionError || !accessToken) {
    throw new Error(sessionError?.message || 'Not authenticated');
  }

  const response = await fetch(SAVE_APARTMENT_FUNCTION_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
    signal,
  });

  const responseData = (await response.json().catch(() => null)) as
    | { apartment?: Apartment | null; error?: string; message?: string }
    | null;

  if (!response.ok) {
    throw new Error(
      responseData?.error ||
        responseData?.message ||
        `Save failed (${response.status}).`,
    );
  }

  return responseData?.apartment ?? null;
};

export default function Owner() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Persist last visited route so Landing can send the user back here.
  useEffect(() => {
    saveLastRoute(location.pathname + location.search);
  }, [location.pathname, location.search]);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ApartmentForm>(emptyForm);
  const [sidebarTab, setSidebarTab] = useState<'properties' | 'logs' | 'profile'>('properties');
  const [sizeFilter, setSizeFilter] = useState<SizeFilter>('all');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [selectedApt, setSelectedApt] = useState<Apartment | null>(null);
  const [currentImgIdx, setCurrentImgIdx] =useState(0);
  const [showFullScreen, setShowFullScreen] = useState(false);
const [fullScreenIdx, setFullScreenIdx] = useState(0);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [roomRows, setRoomRows] = useState<RoomRow[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [availability, setAvailability] = useState<AvailabilityStatus>('available');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(true);
  // No localStorage fallback — Supabase is the single source of truth

  const { data: cloudApartments, isLoading: cloudLoading } = useQuery({
    queryKey: ['apartments', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('apartments')
        .select('*')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as Apartment[];
    },
    enabled: !!user,
  });

  // Fetch favorites count per apartment
  const { data: favoriteCounts } = useQuery({
    queryKey: ['apartment-favorites', user?.id],
    queryFn: async () => {
      if (!user) return {};
      const { data } = await supabase
        .from('favorites')
        .select('apartment_id');
      const counts: Record<string, number> = {};
      (data || []).forEach((f: any) => {
        counts[f.apartment_id] = (counts[f.apartment_id] || 0) + 1;
      });
      return counts;
    },
    enabled: !!user,
  });

  // Inline field update (status, price) without full form
  const inlineUpdateMutation = useMutation({
    mutationFn: async ({ id, field, value }: { id: string; field: string; value: any }) => {
      const { error } = await supabase.from('apartments').update({ [field]: value } as any).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['apartments', user?.id] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const apartments: Apartment[] = cloudApartments ?? [];
  const isLoading = cloudLoading;

  const filteredApartments = apartments.filter((apt) => {
    if (sizeFilter === 'all') return true;
    if (sizeFilter === 'small') return apt.area < 100;
    if (sizeFilter === 'medium') return apt.area >= 100 && apt.area <= 200;
    if (sizeFilter === 'luxury') return apt.area > 200;
    return true;
  });

  const searchedApartments = apartments.filter(apt =>
    apt.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    apt.location.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // ── Save apartment to Supabase (single source of truth) ──────────────────
  const [isSaving, setIsSaving] = useState(false);
  const [deletingApartmentId, setDeletingApartmentId] = useState<string | null>(null);

  const cancelPendingSave = useCallback(() => {
    if (mountedRef.current) {
      setIsSaving(false);
      setDeletingApartmentId(null);
    }
  }, []);

  const closeForm = useCallback(({ force = false, clearDraft = true }: { force?: boolean; clearDraft?: boolean } = {}) => {
    if (isSaving && !force) return;

    if (force) {
      cancelPendingSave();
    }

    setShowForm(false);
    setEditingId(null);
    setWizardStep(1);
    setUploadingImage(false);
    setDeletingApartmentId(null);

    if (clearDraft) {
      setForm(emptyForm);
      setRoomRows([]);
      setAvailability('available');
    }
  }, [cancelPendingSave, isSaving]);

  const hardResetRoute = useCallback((target: '/' | '/owner') => {
    setSelectedApt(null);
    closeForm({ force: true });
    setSidebarTab('properties');

    if (window.location.pathname === target) {
      window.location.reload();
      return;
    }

    window.location.href = target;
  }, [closeForm]);

  const returnToDashboard = useCallback(() => {
    hardResetRoute('/owner');
  }, [hardResetRoute]);

  // Soft "back to home" — does NOT clear the auth session and does NOT
  // force a full page reload. Uses browser history when available so the
  // back button feels native, falling back to "/" otherwise.
const returnHome = useCallback(() => {
  setSelectedApt(null);
  closeForm({ force: true });
  setSidebarTab('properties');
  markStayOnHome(); // tell Landing not to bounce us back here
  navigate('/', { replace: true }); // ← دايماً روح للـ Landing مباشرةً
}, [closeForm, navigate]);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

 const saveMutation = useMutation({
  mutationFn: async (apt: ApartmentForm & { id?: string }) => {
    if (!user) throw new Error('Not authenticated');

    const roomBreakdown = roomRows.reduce<Record<string, number>>((acc, row) => {
      if (!row.type) return acc;
      const key = row.type.toLowerCase().replace(/\s+/g, '_');
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    const totalArea = roomRows.reduce((s, r) => s + (Number(r.area) || 0), 0);

    const payload = {
      name: apt.name.trim(),
      location: apt.location.trim(),
      price: Math.round(sanitizeIntegerNumber(apt.price)),
      area: totalArea > 0 ? totalArea : 100,
      description: (apt.description || '').trim(),
      highlight_feature: (apt.highlight_feature || '').trim(),
      room_breakdown: roomBreakdown,
      image_url: apt.image_url?.trim() || null,
      status: availability,
      owner_id: user.id,
      owner_phone: user.user_metadata?.phone || '',
    };

    if (apt.id) {
    const { data, error } = await supabase
  .from('apartments')
  .insert(payload as any)
  .select();
console.log('INSERT RESULT:', data, error);
if (error) throw error;
    } else {
      const { error } = await supabase
        .from('apartments')
        .insert(payload as any);
      if (error) throw error;
    }
    return payload;
  },
  onSuccess: () => {
    void queryClient.invalidateQueries({ queryKey: ['apartments', user?.id] });
    setShowForm(false);
    setEditingId(null);
    setWizardStep(1);
    setForm(emptyForm);
    setRoomRows([]);
    setAvailability('available');
    toast.success('Apartment saved!');
  },
  onError: (error: any) => {
    toast.error(error?.message || 'Save failed');
    window.alert(error?.message || 'Save failed');
  },
});

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const controller = new AbortController();
      let timeoutId: number | null = null;

      try {
        timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

        const { error } = await supabase
          .from('apartments')
          .delete()
          .eq('id', id)
          .abortSignal(controller.signal);

        if (error) throw error;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          throw new Error('Connection timed out. Please check your network and try again.');
        }

        throw error instanceof Error ? error : new Error('Delete failed. Please try again.');
      } finally {
        if (timeoutId !== null) {
          window.clearTimeout(timeoutId);
        }
      }
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: ['apartments', user?.id] });
      const previous = queryClient.getQueryData<Apartment[]>(['apartments', user?.id]);
      const previousSelectedApt = selectedApt;

      queryClient.setQueryData(['apartments', user?.id], (old: Apartment[] | undefined) =>
        (old || []).filter(a => a.id !== id)
      );

      if (selectedApt?.id === id) setSelectedApt(null);
      return { previous, previousSelectedApt };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['apartments', user?.id] });
      toast.success('Apartment deleted successfully.');
    },
    onError: (err: Error, _id, context: any) => {
      if (context?.previous) {
        queryClient.setQueryData(['apartments', user?.id], context.previous);
      }

      if (context?.previousSelectedApt) {
        setSelectedApt(context.previousSelectedApt);
      }

      toast.error(err.message || 'Delete failed. The apartment was restored.');
    },
  });

  const handleDelete = useCallback(async (id: string) => {
    if (deletingApartmentId === id) return;

    setDeletingApartmentId(id);

    try {
      await deleteMutation.mutateAsync(id);
    } catch {
      // Rollback + toast are handled in the mutation callbacks.
    } finally {
      if (mountedRef.current) {
        setDeletingApartmentId((current) => (current === id ? null : current));
      }
    }
  }, [deleteMutation, deletingApartmentId]);

  const openAdd = () => {
    setSelectedApt(null);
    setForm(emptyForm);
    setRoomRows([]);
    setEditingId(null);
    setAvailability('available');
    setWizardStep(1);
    setShowForm(true);
  };

const openEdit = (apt: Apartment) => {
  setSelectedApt(null);
  const imgs = Array.isArray(apt.image_url) 
    ? apt.image_url 
    : apt.image_url ? [apt.image_url] : [];
  setForm({
    name: apt.name,
    location: apt.location,
    price: apt.price,
    area: apt.area,
    description: apt.description || '',
    highlight_feature: apt.highlight_feature || '',
    room_breakdown: apt.room_breakdown || {},
    image_url: imgs[0] || '',
    image_urls: imgs,
    status: apt.status || 'available',
  });
    const breakdown = (apt.room_breakdown || {}) as Record<string, number>;
    const rows: RoomRow[] = [];
    Object.entries(breakdown).forEach(([key, count]) => {
      const label = key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      for (let i = 0; i < Number(count); i++) {
        rows.push({ type: label, area: Math.round(apt.area / Object.values(breakdown).reduce((a, b) => a + Number(b), 0)) });
      }
    });
    setRoomRows(rows.length > 0 ? rows : []);
    setEditingId(apt.id);
    setAvailability((apt.status as AvailabilityStatus) || 'available');
    setWizardStep(1);
    setShowForm(true);
  };

const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const files = e.target.files;
  if (!files || files.length === 0) return;

  setUploadingImage(true);
  try {
    const uploadedUrls: string[] = [];

    // بنلف على كل الصور اللي اخترتيها عشان نرفعهم كلهم
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${i}.${fileExt}`; // الـ i دي عشان الصور متبوظش بعض
      
      const { error: uploadError } = await supabase.storage
        .from('apartment-images')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('apartment-images')
        .getPublicUrl(fileName);
        
      uploadedUrls.push(publicUrl);
    }

    // هنا بنحدث الـ form بكل الصور اللي اترفعت
    setForm(prev => ({
      ...prev,
      // بنزود الصور الجديدة على أي صور قديمة موجودة فعلاً
      image_urls: [...(prev.image_urls || []), ...uploadedUrls],
      // بنعرض أول صورة بس في المعاينة قدامك
      image_url: uploadedUrls[0] 
    }));

    toast.success(`تم رفع ${uploadedUrls.length} صور بنجاح`);
  } catch (err: any) {
    toast.error(err.message || 'فشل الرفع');
  } finally {
    setUploadingImage(false);
    // دي مهمة عشان لو حبيتي تختاري نفس الصور تاني يفتح معاكي
    e.target.value = ''; 
  }
};

const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setIsSaving(true);
  try {
    const totalArea = roomRows.reduce((s, r) => s + (Number(r.area) || 0), 0);
    const roomBreakdown = roomRows.reduce<Record<string, number>>((acc, row) => {
      if (!row.type) return acc;
      const key = row.type.toLowerCase().replace(/\s+/g, '_');
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

   const payload = {
  name: form.name.trim(),
  location: form.location.trim(),
  price: Math.round(sanitizeIntegerNumber(form.price)),
  area: totalArea > 0 ? totalArea : 100,
  description: (form.description || '').trim(),
  highlight_feature: (form.highlight_feature || '').trim(),
  room_breakdown: roomBreakdown,
  image_url: (form.image_urls && form.image_urls.length > 0) ? form.image_urls : [form.image_url].filter(Boolean),
  status: availability,
  owner_id: user?.id,
owner_phone: user?.email?.replace('@phone.local', '') || null,
};
    console.log('SAVING PAYLOAD:', payload);

    let error;
    if (editingId) {
      const res = await supabase.from('apartments').update(payload as any).eq('id', editingId);
      error = res.error;
    } else {
      const res = await supabase.from('apartments').insert(payload as any);
      error = res.error;
    }

    if (error) {
      window.alert('Error: ' + error.message);
      return;
    }

    window.alert('SUCCESS!');
    void queryClient.invalidateQueries({ queryKey: ['apartments', user?.id] });
    setShowForm(false);
    setForm(emptyForm);
    setRoomRows([]);
    setEditingId(null);
    setWizardStep(1);
    setAvailability('available');

  } catch (err: any) {
    window.alert('CATCH: ' + (err?.message || 'unknown error'));
  } finally {
    setIsSaving(false);
  }
};

  const addRoomRow = () => setRoomRows(prev => [...prev, { type: 'Bedroom', area: 20 }]);
  const removeRoomRow = (idx: number) => setRoomRows(prev => prev.filter((_, i) => i !== idx));
  const updateRoomRow = (idx: number, field: keyof RoomRow, val: string | number) =>
    setRoomRows(prev => prev.map((r, i) => i === idx ? { ...r, [field]: val } : r));

  const totalWizardArea = roomRows.reduce((s, r) => s + r.area, 0);
  const totalSpaces = roomRows.length;
  const bedroomCount = roomRows.filter(r => r.type === 'Bedroom').length;

  const inputClass =
    'w-full rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-[#2563EB]/50 transition-colors';

  const getBadge = (apt: Apartment) => {
    const rb = (apt.room_breakdown || {}) as Record<string, number>;
    const bed = rb.bedroom || 0;
    const bath = rb.bathroom || 0;
    const parts = [bed > 0 && `${bed} Bed`, bath > 0 && `${bath} Bath`].filter(Boolean);
    return parts.length > 0 ? parts.join(' • ') : apt.highlight_feature || '';
  };

  const getRoomCount = (apt: Apartment) => {
    const rb = (apt.room_breakdown || {}) as Record<string, number>;
    return Object.values(rb).reduce((a, b) => a + Number(b), 0);
  };

  const getTypeLabel = (apt: Apartment) => {
    if (apt.area > 200) return 'Luxury';
    if (apt.area >= 100) return 'Medium';
    return 'Small';
  };

  const formatDate = (d?: string) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const filterTabs: { label: string; value: SizeFilter }[] = [
    { label: 'All Templates', value: 'all' },
    { label: 'Small', value: 'small' },
    { label: 'Medium', value: 'medium' },
    { label: 'Luxury', value: 'luxury' },
  ];

  return (
    <div className="h-screen flex bg-[#0A0A0A] text-white overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[220px] shrink-0 border-r border-white/5 bg-[#080808] flex flex-col justify-between py-6 px-4">
        <div className="flex flex-col gap-3">
          {/* Sidebar Logo */}
          <div className="flex items-center justify-center mb-6">
            <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center">
              <Home className="w-6 h-6 text-white" />
            </div>
          </div>

          {/* Nav Items */}
          <button
            onClick={() => setSidebarTab('properties')}
            className={`flex items-center gap-3 px-3 py-2.5 transition-all text-left text-white ${
              sidebarTab === 'properties'
                ? 'bg-[#2563EB] border-l-2 border-white'
                : 'hover:bg-[#2563EB] border-l-2 border-transparent'
            }`}
            style={{ borderRadius: '0 9999px 9999px 0' }}
          >
            <LayoutGrid className="w-5 h-5 shrink-0" />
            <span className="text-xs font-medium">Properties</span>
          </button>
          <button
            onClick={() => setSidebarTab('logs')}
            className={`flex items-center gap-3 px-3 py-2.5 transition-all text-left text-white ${
              sidebarTab === 'logs'
                ? 'bg-[#2563EB] border-l-2 border-white'
                : 'hover:bg-[#2563EB] border-l-2 border-transparent'
            }`}
            style={{ borderRadius: '0 9999px 9999px 0' }}
          >
            <List className="w-5 h-5 shrink-0" />
            <span className="text-xs font-medium">System logs</span>
          </button>
          <button
            onClick={() => setSidebarTab('profile')}
            className={`flex items-center gap-3 px-3 py-2.5 transition-all text-left text-white ${
              sidebarTab === 'profile'
                ? 'bg-[#2563EB] border-l-2 border-white'
                : 'hover:bg-[#2563EB] border-l-2 border-transparent'
            }`}
            style={{ borderRadius: '0 9999px 9999px 0' }}
          >
            <UserCircle className="w-5 h-5 shrink-0" />
            <span className="text-xs font-medium">My profile</span>
          </button>
        </div>

        {/* Sign Out */}
        <div className="flex flex-col gap-2">
          <button
            onClick={() => {
              localStorage.clear();
              sessionStorage.clear();
              supabase.auth.signOut({ scope: 'local' }).catch(() => {});
              window.location.href = '/';
            }}
            className="flex items-center gap-2 text-white px-3 py-2.5 rounded-full transition-all duration-150 hover:bg-[#2563EB] active:bg-[#1d4ed8] active:scale-95"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="text-xs font-medium">Sign out</span>
          </button>
          <button
            onClick={returnHome}
            className="flex items-center gap-2 text-white px-3 py-2.5 rounded-full transition-all duration-150 hover:bg-[#2563EB] active:bg-[#1d4ed8] active:scale-95"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span className="text-xs font-medium">Back to home</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header fully removed */}

        <main className="flex-1 overflow-y-auto px-8 py-6">
          {sidebarTab === 'properties' ? (
            <>
              {/* ===== MANAGEMENT ACTION — White container ===== */}
              <div className="p-5 mb-6" style={{ backgroundColor: '#2A2A2A', borderRadius: '15px', border: '1px solid rgba(255,255,255,0.15)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold tracking-wider" style={{ color: '#FFFFFF', textTransform: 'capitalize', textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}>
                    Management action
                  </span>
                  <button
                    onClick={openAdd}
                    className="flex items-center gap-2 bg-[#2563EB] px-6 py-2.5 text-xs font-medium tracking-wider text-white transition-all hover:bg-blue-500"
                    style={{ textTransform: 'capitalize', borderRadius: '9999px' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    + Add new apartment template
                  </button>
                </div>
              </div>

              {/* Template Library Label */}
              <div className="mb-4">
                <h3 className="text-base font-medium text-white/90">Template Library</h3>
                <p className="text-xs text-white/35 mt-0.5">Browse and manage your apartment templates</p>
              </div>

              {/* ===== FILTER BAR — White pill container ===== */}
              <div className="flex gap-2 mb-6 px-4 py-2" style={{ backgroundColor: '#2A2A2A', borderRadius: '9999px', border: '1px solid rgba(255,255,255,0.15)' }}>
                {filterTabs.map(tab => (
                  <button
                    key={tab.value}
                    onClick={() => setSizeFilter(tab.value)}
                    className={`px-5 py-2 text-xs font-medium tracking-wider transition-all cursor-pointer ${
                      sizeFilter === tab.value
                        ? 'bg-[#2563EB] text-white border-none'
                        : 'bg-black text-white border border-white/20 hover:bg-[#2563EB] hover:border-[#2563EB]'
                    }`}
                    style={{
                      borderRadius: '9999px',
                      textTransform: 'capitalize',
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Cards Grid */}
              {isLoading ? (
                <p className="text-center text-white/20 py-20">Loading…</p>
              ) : filteredApartments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 text-white/15">
                  <Building2 className="w-12 h-12 mb-4" />
                  <p className="text-sm tracking-wider">No apartments yet</p>
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredApartments.map((apt) => (
                    <motion.div
                      key={apt.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      onClick={() => setSelectedApt(apt)}
                      className="group relative cursor-pointer overflow-hidden rounded-2xl border border-white/5 bg-[#131313] transition-all hover:border-[#2563EB]/20 hover:shadow-[0_4px_30px_rgba(0,0,0,0.5)]"
                    >
                   {/* Image - النسخة المظبوطة اللي بتعرض أول صورة */}
<div className="relative h-44 bg-white/[0.02] overflow-hidden">
  {apt.image_url ? (
  <img 
  src={Array.isArray(apt.image_url) ? apt.image_url[0] : (apt.image_url || '')} 
  alt={apt.name} 
  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
  onError={(e) => (e.currentTarget.src = 'https://placehold.co/600x400/1a1a1a/ffffff?text=No+Image')}
/>
  ) : (
    <div className="flex items-center justify-center h-full">
      <ImageIcon className="w-10 h-10 text-white/5" />
    </div>
  )}

  {/* علامة تبين إن فيه صور كتير (اختياري) */}
  {Array.isArray(apt.image_url) && apt.image_url.length > 1 && (
    <div className="absolute bottom-2 right-2 rounded bg-black/60 px-1.5 py-0.5 text-[9px] text-white/80 backdrop-blur-sm">
      1/{apt.image_url.length}
    </div>
  )}
                        {/* Feature tag — blue background, white text */}
                         {getBadge(apt) && (
                           <span className="absolute top-3 left-3 rounded-full bg-[#2563EB] px-3 py-1 text-[10px] font-bold tracking-wider text-white" style={{ textTransform: 'capitalize' }}>
                             {getBadge(apt)}
                           </span>
                         )}
                        <div className="absolute top-3 right-3 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={(e) => { e.stopPropagation(); openEdit(apt); }}
                            className="rounded-full bg-black/60 backdrop-blur-sm p-2 text-white/50 hover:text-white"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); void handleDelete(apt.id); }}
                            disabled={deletingApartmentId === apt.id}
                            className="rounded-full bg-black/60 backdrop-blur-sm p-2 text-white/50 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="p-4">
                        <div className="flex items-center justify-between mb-1">
                           <h3 className="font-semibold text-white text-sm">{apt.name}</h3>
                           <span className="text-[9px] font-medium tracking-wider text-white bg-[#2563EB]/10 rounded-full px-2 py-0.5" style={{ textTransform: 'capitalize' }}>
                             {getTypeLabel(apt)}
                           </span>
                         </div>
                        <p className="text-xs text-white/30 mb-1.5">{apt.location}</p>
                        {apt.description && (
                          <p className="text-[11px] text-white/35 leading-relaxed line-clamp-2 mb-3">{apt.description}</p>
                        )}

                        {/* Quick Actions: Status + Price */}
                        <div className="flex items-center gap-2 mb-3" onClick={(e) => e.stopPropagation()}>
                          <select
                            value={apt.status || 'available'}
                            onChange={(e) => {
                              const newStatus = e.target.value;
                              // Optimistic local update
                              queryClient.setQueryData(['apartments', user?.id], (old: Apartment[] | undefined) =>
                                (old || []).map(a => a.id === apt.id ? { ...a, status: newStatus } : a)
                              );
                              inlineUpdateMutation.mutate({ id: apt.id, field: 'status', value: newStatus });
                            }}
                            className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] text-white outline-none focus:border-[#2563EB]/50 appearance-none cursor-pointer"
                            style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'12\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'white\' stroke-width=\'2\'%3E%3Cpath d=\'m6 9 6 6 6-6\'/%3E%3C/svg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 8px center', paddingRight: '24px' }}
                          >
                            <option value="available" style={{ background: '#131313' }}>Available</option>
                            <option value="sold" style={{ background: '#131313' }}>Sold</option>
                          </select>
                          <div className="flex items-center gap-1 flex-1">
                            <input
                              type="number"
                              defaultValue={apt.price}
                              onBlur={(e) => {
                                const newPrice = sanitizeIntegerNumber(e.target.value, apt.price);
                                if (newPrice !== apt.price && !isNaN(newPrice)) {
                                  queryClient.setQueryData(['apartments', user?.id], (old: Apartment[] | undefined) =>
                                    (old || []).map(a => a.id === apt.id ? { ...a, price: newPrice } : a)
                                  );
                                  inlineUpdateMutation.mutate({ id: apt.id, field: 'price', value: newPrice });
                                }
                              }}
                              className="w-full rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] text-white outline-none focus:border-[#2563EB]/50"
                              min={0}
                            />
                            <span className="text-[10px] text-white/30 shrink-0">EGP</span>
                          </div>
                        </div>

                        <div className="flex items-end justify-between border-t border-white/5 pt-3">
                           <p className="text-xs text-white/40">{apt.area} m²</p>
                         </div>

                        {/* Analytics Footer */}
                        <div className="flex items-center gap-4 border-t border-white/5 pt-2.5 mt-2.5">
                          <span className="flex items-center gap-1.5 text-[10px] text-white/40">
                           <Eye className="w-3 h-3" /> {(apt as any).views || 0} Views
                          </span>
                          <span className="flex items-center gap-1.5 text-[10px] text-white/40">
                            <Heart className="w-3 h-3" /> {favoriteCounts?.[apt.id] || 0} Favorites
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </>
          ) : sidebarTab === 'logs' ? (
            /* System Logs View */
            <div>
              <div className="mb-6">
                <h2 className="text-lg font-medium text-white/90">System Logs</h2>
                <p className="text-sm text-white/30 mt-1">View and manage all apartment entries in the system.</p>
              </div>

              {/* Search Bar */}
              <div className="relative mb-5">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                <input
                  className="w-full rounded-full border border-white/10 bg-white/5 pl-10 pr-4 py-2.5 text-sm text-white placeholder-white/25 outline-none focus:border-[#2563EB]/40"
                  placeholder="Search apartments..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Table */}
              <div className="rounded-xl border border-white/5 bg-[#111111] overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/5">
                      <th className="text-left px-5 py-3 text-[10px] uppercase tracking-wider text-white/30 font-medium">Title</th>
                      <th className="text-left px-5 py-3 text-[10px] uppercase tracking-wider text-white/30 font-medium">Type</th>
                      <th className="text-left px-5 py-3 text-[10px] uppercase tracking-wider text-white/30 font-medium">Rooms</th>
                      <th className="text-left px-5 py-3 text-[10px] uppercase tracking-wider text-white/30 font-medium">Area</th>
                      <th className="text-left px-5 py-3 text-[10px] uppercase tracking-wider text-white/30 font-medium">Status</th>
                      <th className="text-left px-5 py-3 text-[10px] uppercase tracking-wider text-white/30 font-medium">Updated</th>
                      <th className="text-right px-5 py-3 text-[10px] uppercase tracking-wider text-white/30 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {searchedApartments.map((apt) => (
                      <tr key={apt.id} className="border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors">
                        <td className="px-5 py-3.5 text-white/80 font-medium">{apt.name}</td>
                        <td className="px-5 py-3.5">
                          <span className="text-white text-xs">{getTypeLabel(apt)}</span>
                        </td>
                        <td className="px-5 py-3.5 text-white/60">{getRoomCount(apt)}</td>
                        <td className="px-5 py-3.5 text-white/60">{apt.area} m²</td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 border border-green-500/20 px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-green-400">
                            Available
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="flex items-center gap-1.5 text-xs text-white/30">
                            <Clock className="w-3 h-3" />
                            {formatDate(apt.updated_at)}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => openEdit(apt)}
                              className="rounded-full p-1.5 text-white/30 hover:text-white hover:bg-[#2563EB] transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => { void handleDelete(apt.id); }}
                              disabled={deletingApartmentId === apt.id}
                              className="rounded-full p-1.5 text-white/30 hover:text-red-400 hover:bg-white/5 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {searchedApartments.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-5 py-12 text-center text-white/20 text-sm">
                          No apartments found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {/* OwnerProfile always mounted — CSS hide preserves state across tab switches */}
          <div className={sidebarTab === 'profile' ? '' : 'hidden'}>
            <OwnerProfile />
          </div>
        </main>
      </div>

      {/* ===== DETAIL MODAL — with View Gallery button ===== */}
      <AnimatePresence>
        {selectedApt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
            onClick={() => setSelectedApt(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl rounded-2xl border border-[#d4af37]/15 bg-[#0e0e0e] overflow-hidden shadow-[0_25px_80px_rgba(0,0,0,0.8)]"
            >
            {/* Hero Image Slider - النسخة المظبوطة */}
{/* Hero Image Slider - النسخة المصلحة */}
<div className="relative h-64 overflow-hidden bg-black/30 rounded-t-2xl group">
  {selectedApt.image_url ? (
    <>
      {(() => {
        // بنحول الداتا لـ Array عشان الشريط يعرف يلف
        const images = Array.isArray(selectedApt.image_url) 
          ? selectedApt.image_url 
          : [selectedApt.image_url];
          
        return (
          <>
            <img 
              src={images[currentImgIdx]} 
              alt={selectedApt.name} 
              className="w-full h-full object-cover transition-all duration-500" 
              key={currentImgIdx}
            />

            {images.length > 1 && (
              <>
                <button 
                  type="button" 
                  onClick={(e) => { 
                    e.stopPropagation(); 
                    setCurrentImgIdx(prev => (prev === 0 ? images.length - 1 : prev - 1)); 
                  }} 
                  className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/40 p-2.5 rounded-full text-white z-20 hover:bg-black/70 opacity-100 transition-all"
                >
                  ←
                </button>
                <button 
                  type="button" 
                  onClick={(e) => { 
                    e.stopPropagation(); 
                    setCurrentImgIdx(prev => (prev === images.length - 1 ? 0 : prev + 1)); 
                  }} 
                  className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/40 p-2.5 rounded-full text-white z-20 hover:bg-black/70 opacity-100 transition-all"
                >
                  →
                </button>
                
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 z-20">
                  {images.map((_, i) => (
                    <div key={i} className={`h-1.5 rounded-full transition-all ${i === currentImgIdx ? 'w-6 bg-yellow-400' : 'w-1.5 bg-white/40'}`} />
                  ))}
                </div>
              </>
            )}
          </>
        );
      })()}
    </>
  ) : (
    <div className="flex items-center justify-center h-full bg-white/[0.02]">
      <ImageIcon className="w-14 h-14 text-white/[0.06]" />
    </div>
  )}
  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0e0e0e] to-transparent pointer-events-none" />
</div>

              <div className="px-6 pt-4 pb-6 space-y-5">
                {/* Title — Gold */}
                <h2 className="text-xl font-semibold" style={{ color: '#D4AF37' }}>{selectedApt.name}</h2>

                {selectedApt.description && (
                  <p className="text-sm text-white/50 leading-relaxed">{selectedApt.description}</p>
                )}

                {/* Specs Grid */}
                <div className="grid grid-cols-4 divide-x divide-white/10 rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
                  <div className="p-3 text-center">
                    <p className="text-[9px] uppercase tracking-wider text-white/30 mb-1">Type</p>
                    <p className="text-sm font-semibold text-yellow-400">{getTypeLabel(selectedApt)}</p>
                  </div>
                  <div className="p-3 text-center">
                    <p className="text-[9px] uppercase tracking-wider text-white/30 mb-1">Spaces</p>
                    <p className="text-sm font-semibold text-white/90">{getRoomCount(selectedApt)}</p>
                  </div>
                  <div className="p-3 text-center">
                    <p className="text-[9px] uppercase tracking-wider text-white/30 mb-1">Area</p>
                    <p className="text-sm font-semibold text-white/90">{selectedApt.area} m²</p>
                  </div>
                  <div className="p-3 text-center">
                    <p className="text-[9px] uppercase tracking-wider text-white/30 mb-1">Price</p>
                    <p className="text-sm font-semibold" style={{ color: '#D4AF37' }}>{Number(selectedApt.price).toLocaleString()} EGP</p>
                  </div>
                </div>

                {/* Room Breakdown */}
                {selectedApt.room_breakdown && Object.keys(selectedApt.room_breakdown).length > 0 && (
                  <div className="border-t border-white/5 pt-4">
                    <p className="text-[10px] uppercase tracking-wider text-white/25 mb-3">Room Breakdown</p>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(selectedApt.room_breakdown).map(([key, val]) => (
                        <div key={key} className="flex items-center justify-between rounded-full border border-white/5 bg-white/[0.02] px-3 py-2">
                          <span className="text-xs text-white/50 capitalize">{key.replace(/_/g, ' ')}</span>
                          <span className="text-xs font-medium text-white/80">{String(val)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Bottom Buttons — View Gallery added */}
                <div className="flex justify-end gap-3 pt-3 border-t border-white/5">
                  <button
                    type="button"
                    onClick={returnToDashboard}
                    className="rounded-full border border-white/15 px-6 py-2.5 text-xs font-medium tracking-wider text-white/70 hover:bg-white/10 hover:text-white transition-colors"
                    style={{ textTransform: 'capitalize' }}
                  >
                    Return to Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedApt(null)}
                    className="rounded-full border border-white/15 px-6 py-2.5 text-xs font-medium tracking-wider text-white hover:bg-[#2563EB] hover:border-[#2563EB] transition-colors"
                    style={{ textTransform: 'capitalize' }}
                  >
                    Close
                  </button>
                 <button
onClick={() => {
  const images = Array.isArray(selectedApt.image_url) ? selectedApt.image_url : [selectedApt.image_url];
  if (images.length > 0 && images[0]) {
    setFullScreenIdx(currentImgIdx); // عشان يفتح على نفس الصورة اللي واقفة عليها بره
    setShowFullScreen(true);
  } else {
    toast.error('مفيش صور للجاليري');
  }
}}
  className="flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-bold tracking-wider text-[#0A0A0A] transition-colors shadow-[0_2px_15px_rgba(212,175,55,0.3)]"
  style={{ backgroundColor: '#D4AF37', textTransform: 'capitalize', borderRadius: '9999px' }}
>
  <Eye className="w-4 h-4" />
  View Gallery
</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={(e) => e.target === e.currentTarget && closeForm()}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#111111]"
            >
              {/* Wizard Header */}
              <div className="border-b border-white/5 px-6 py-5">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-sm font-medium uppercase tracking-wider text-white/70">
                    {editingId ? 'Edit Apartment' : 'New Apartment Template'}
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={returnToDashboard}
                      className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] uppercase tracking-wider text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      Return to Dashboard
                    </button>
                    <button
                      type="button"
                      onClick={() => closeForm()}
                      disabled={isSaving}
                      className="text-white/20 transition-colors hover:text-white disabled:cursor-not-allowed disabled:text-white/10"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Step Indicators */}
                <div className="flex items-center justify-between">
                  {[
                    { num: 1, label: 'Basic Info' },
                    { num: 2, label: 'Rooms & Details' },
                    { num: 3, label: 'Review & Submit' },
                  ].map((step, i) => (
                    <div key={step.num} className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium ${
                          wizardStep === step.num ? 'bg-blue-600 text-white' :
                          wizardStep > step.num ? 'bg-[#d4af37] text-[#0A0A0A]' :
                          'bg-white/10 text-white/30'
                        }`}>
                          {step.num}
                        </div>
                        <span className={`text-xs hidden sm:block ${wizardStep === step.num ? 'text-white/80' : 'text-white/30'}`}>
                          {step.label}
                        </span>
                      </div>
                      {i < 2 && <div className="w-8 h-px bg-white/10 hidden sm:block" />}
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="px-6 py-5 space-y-4">
                  {/* Step 1 */}
                  {wizardStep === 1 && (
                    <>
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-white/30 mb-1.5">Title</label>
                        <input className={inputClass} placeholder="Apartment name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-white/30 mb-1.5">Type / Location</label>
                        <input className={inputClass} placeholder="Location" required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-white/30 mb-1.5">Price (EGP)</label>
                        <input className={inputClass} placeholder="0" type="text" inputMode="numeric" required value={form.price || ''} onChange={(e) => setForm({ ...form, price: sanitizeIntegerNumber(e.target.value) })} />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-white/30 mb-1.5">Image URL</label>
                       ٠<input
  ref={fileInputRef}
  type="file"
  accept="image/*"
  multiple
  className="hidden"
  onChange={handleImageUpload}
/>

{form.image_url ? (
                          <div className="relative rounded-lg overflow-hidden h-32">
                            <img src={form.image_url} alt="Preview" className="w-full h-full object-cover" />
                            <button type="button" onClick={() => setForm(prev => ({ ...prev, image_url: '' }))} className="absolute top-2 right-2 rounded-full bg-black/60 p-1 text-white/50 hover:text-white">
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <input className={inputClass} placeholder="https://..." value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
                            <button type="button" disabled={uploadingImage} onClick={() => fileInputRef.current?.click()} className="shrink-0 rounded-full border border-white/10 bg-white/5 px-3 text-white/30 hover:text-white/60 transition-colors">
                              <Upload className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* Step 2 */}
                  {wizardStep === 2 && (
                    <>
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] uppercase tracking-wider text-white/30">Room Breakdown</p>
                        <button
                          type="button"
                          onClick={addRoomRow}
                          className="flex items-center gap-1.5 rounded-full border border-[#d4af37]/30 px-3 py-1.5 text-[10px] uppercase tracking-wider text-[#d4af37]/70 hover:bg-[#d4af37]/10 transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                          Add Room
                        </button>
                      </div>

                      {roomRows.length === 0 && (
                        <p className="text-center text-white/15 py-8 text-sm">Click "+ Add Room" to start adding rooms</p>
                      )}

                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {roomRows.map((row, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <select
                              className="flex-1 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-[#d4af37]/50"
                              value={row.type}
                              onChange={e => updateRoomRow(idx, 'type', e.target.value)}
                            >
                              {ROOM_TYPES.map(t => <option key={t} value={t} className="bg-[#1a1a1a]">{t}</option>)}
                            </select>
                            <div className="flex items-center gap-1">
                              <input
                                className="w-20 rounded-full border border-white/10 bg-white/5 px-2 py-2 text-sm text-white text-center outline-none focus:border-[#d4af37]/50"
                                type="text"
                                inputMode="decimal"
                                min={1}
                                value={row.area}
                                onChange={e => updateRoomRow(idx, 'area', sanitizeDecimalNumber(e.target.value))}
                              />
                              <span className="text-[10px] text-white/30">m²</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeRoomRow(idx)}
                              className="rounded-full p-2 text-white/20 hover:text-red-400 hover:bg-white/5 transition-colors"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      {/* Stats Box */}
                      <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 grid grid-cols-3 gap-4">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-white/25 mb-1">Total Area</p>
                          <p className="text-sm font-medium text-white/80">{totalWizardArea} m²</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-white/25 mb-1">Total Spaces</p>
                          <p className="text-sm font-medium text-white/80">{totalSpaces}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-white/25 mb-1">Bedrooms</p>
                          <p className="text-sm font-medium text-white/80">{bedroomCount}</p>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-white/30 mb-1.5">Key Feature / الميزة</label>
                        <input className={inputClass} placeholder="e.g. Private Garden" value={form.highlight_feature} onChange={(e) => setForm({ ...form, highlight_feature: e.target.value })} />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-white/30 mb-1.5">AI Marketing Description / وصف الشقة</label>
                        <textarea className={inputClass + ' resize-none h-20 !rounded-xl'} placeholder="Describe the apartment..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                      </div>

                      {/* Availability Toggle */}
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-white/30 mb-2">Availability Status</label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setAvailability('available')}
                            className={`rounded-full px-4 py-2 text-xs font-medium tracking-wider transition-all ${
                              availability === 'available'
                                ? 'bg-green-500/20 border border-green-500/40 text-green-400'
                                : 'border border-white/10 text-white/30 hover:bg-white/5'
                            }`}
                            style={{ textTransform: 'capitalize' }}
                          >
                            Available
                          </button>
                          <button
                            type="button"
                            onClick={() => setAvailability('sold')}
                            className={`rounded-full px-4 py-2 text-xs font-medium tracking-wider transition-all ${
                              availability === 'sold'
                                ? 'bg-red-500/20 border border-red-500/40 text-red-400'
                                : 'border border-white/10 text-white/30 hover:bg-white/5'
                            }`}
                            style={{ textTransform: 'capitalize' }}
                          >
                            Sold
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Step 3 - Review */}
                  {wizardStep === 3 && (
                    <div className="space-y-4">
                      <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 space-y-3">
                        <div className="flex justify-between">
                          <span className="text-xs text-white/30">Title</span>
                          <span className="text-xs text-white/80">{form.name || '—'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-white/30">Location</span>
                          <span className="text-xs text-white/80">{form.location || '—'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-white/30">Price</span>
                          <span className="text-xs" style={{ color: '#D4AF37' }}>{sanitizeIntegerNumber(form.price)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-white/30">Total Area</span>
                          <span className="text-xs text-white/80">{sanitizeDecimalNumber(totalWizardArea || form.area)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-white/30">Auto-Label</span>
                          <span className="text-xs text-yellow-400">
                            {(totalWizardArea || form.area) > 200 ? 'Luxury' : (totalWizardArea || form.area) >= 100 ? 'Medium' : 'Small'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-white/30">Total Rooms</span>
                          <span className="text-xs text-white/80">{totalSpaces}</span>
                        </div>
                        {form.highlight_feature && (
                          <div className="flex justify-between">
                            <span className="text-xs text-white/30">Feature</span>
                            <span className="text-xs" style={{ color: '#D4AF37' }}>{form.highlight_feature}</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span className="text-xs text-white/30">Availability</span>
                          <span className={`text-xs ${availability === 'available' ? 'text-green-400' : 'text-red-400'}`}>
                            {availability === 'available' ? 'Available' : 'Sold'}
                          </span>
                        </div>
                      </div>

                      {roomRows.length > 0 && (
                        <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
                          <p className="text-[10px] uppercase tracking-wider text-white/25 mb-2">Room Details</p>
                          {roomRows.map((r, i) => (
                            <div key={i} className="flex justify-between py-1.5 border-b border-white/[0.03] last:border-0">
                              <span className="text-xs text-white/50">{r.type}</span>
                              <span className="text-xs text-white/70">{sanitizeDecimalNumber(r.area)}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {form.image_url && (
                        <img src={form.image_url} alt="Preview" className="w-full h-32 object-cover rounded-xl" />
                      )}
                    </div>
                  )}
                </div>

                {/* Wizard Navigation */}
                <div className="border-t border-white/5 px-6 py-4 flex items-center justify-between">
                  {wizardStep > 1 ? (
                    <button
                      type="button"
                      onClick={() => setWizardStep(s => s - 1)}
                      className="text-xs tracking-wider text-white/40 hover:text-white/70 transition-colors"
                      style={{ textTransform: 'capitalize' }}
                    >
                      ← Back
                    </button>
                  ) : <div />}

                  {wizardStep < 3 ? (
                    <button
                      type="button"
                      onClick={() => setWizardStep(s => s + 1)}
                      className="flex items-center gap-1.5 rounded-full bg-blue-600 px-5 py-2.5 text-xs font-medium tracking-wider text-white hover:bg-blue-500 transition-colors"
                      style={{ textTransform: 'capitalize' }}
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="rounded-full bg-[#d4af37] px-6 py-2.5 text-xs font-medium tracking-wider text-[#0A0A0A] hover:bg-[#d4af37]/90 disabled:opacity-50 transition-colors"
                      style={{ textTransform: 'capitalize' }}
                    >
                      {isSaving ? 'Saving…' : editingId ? 'Update Apartment' : 'Create Apartment'}
                    </button>
                  )}
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSaveSuccess && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center bg-black/45"
          >
            <motion.div
              initial={{ scale: 0.82, opacity: 0, y: 18 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 280, damping: 22 }}
              className="rounded-full border border-[#d4af37]/40 bg-[#0e0e0e]/95 px-8 py-4 text-sm font-semibold tracking-[0.35em] text-[#d4af37] shadow-[0_18px_60px_rgba(0,0,0,0.45)]"
            >
              SUCCESS
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* حطي الكود ده هنا */}
<AnimatePresence>
 {showFullScreen && selectedApt && (
  <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-sm flex items-center justify-center">
    {/* زرار القفل */}
    <button 
      onClick={() => setShowFullScreen(false)}
      className="absolute top-6 right-6 text-white/70 hover:text-white bg-white/10 p-3 rounded-full z-[110]"
    >
      <X className="w-6 h-6" />
    </button>

    <div className="relative w-full max-w-5xl h-[80vh] flex items-center justify-center p-4">
      {(() => {
        // التأكد إننا بنتعامل مع مصفوفة صور
        const images = Array.isArray(selectedApt.image_url) ? selectedApt.image_url : [selectedApt.image_url];
        
        return (
          <>
            <img 
              src={images[fullScreenIdx]} 
              className="max-w-full max-h-full object-contain shadow-2xl transition-all duration-300"
              alt="Gallery view"
            />

            {/* أزرار التقليب - هتظهر لو فيه أكتر من صورة */}
            {images.length > 1 && (
              <>
                <button
                  onClick={(e) => { e.stopPropagation(); setFullScreenIdx(prev => (prev === 0 ? images.length - 1 : prev - 1)); }}
                  className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 p-4 rounded-full text-white transition-all"
                >
                  <ChevronRight size={32} className="rotate-180" /> {/* سهم شمال */}
                </button>
                
                <button
                  onClick={(e) => { e.stopPropagation(); setFullScreenIdx(prev => (prev === images.length - 1 ? 0 : prev + 1)); }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 p-4 rounded-full text-white transition-all"
                >
                  <ChevronRight size={32} /> {/* سهم يمين */}
                </button>

                {/* العداد الرقمي تحت الصورة */}
                <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 text-white/50 font-medium">
                  {fullScreenIdx + 1} / {images.length}
                </div>
              </>
            )}
          </>
        );
      })()}
    </div>
  </div>
)}
</AnimatePresence>
    </div>
  );
}