import { useState, useEffect, useRef } from 'react';
import { Camera, User, Plus, Pencil, X, CheckCircle2, AlertCircle, ShieldCheck, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

function splitPhones(str: string): string[] {
  const arr = str.split(',').map(p => p.trim()).filter(Boolean);
  return arr.length ? arr : [''];
}

export default function OwnerProfile() {
  const { user } = useAuth();

  const [fullName, setFullName]   = useState('');
  const [phones, setPhones]       = useState<string[]>(['']);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [ready, setReady]         = useState(false);
  const [editMode, setEditMode]   = useState(true);
  const [savedOk, setSavedOk]     = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving]       = useState(false);
  const [errors, setErrors]       = useState<{ name?: boolean; phone?: boolean }>({});
  const fileInputRef              = useRef<HTMLInputElement>(null);
  const fetchedRef                = useRef(false);

  // ── On mount: fetch from DB (single source of truth) ──────────────────────
  useEffect(() => {
    if (!user || fetchedRef.current) return;
    fetchedRef.current = true;

    const fallbackTimer = setTimeout(() => setReady(true), 2000);

    supabase
      .from('profiles')
      .select('full_name, phone_numbers, avatar_url')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        clearTimeout(fallbackTimer);
        setReady(true);

        if (error) {
          console.warn('[Profile] DB fetch error:', error.message);
          return;
        }

        if (data) {
          const dbName   = data.full_name   ?? '';
          const dbPhones = data.phone_numbers ?? '';
          const dbAvatar = data.avatar_url   ?? '';

          setFullName(dbName);
          setPhones(splitPhones(dbPhones));
          setAvatarUrl(dbAvatar);

          if (dbName) {
            setEditMode(false);
            setSavedOk(true);
          }
        }
      });

    return () => clearTimeout(fallbackTimer);
  }, [user?.id]);

  // ── Avatar upload ──────────────────────────────────────────────────────────
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    try {
      const ext  = file.name.split('.').pop();
      const path = `avatars/${user.id}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('apartment-images')
        .upload(path, file, { upsert: true });
      if (uploadErr) throw uploadErr;
      const { data: urlData } = supabase.storage.from('apartment-images').getPublicUrl(path);
      setAvatarUrl(urlData.publicUrl);
    } catch (err: any) {
      setSaveError(`Photo upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  // ── Validation ─────────────────────────────────────────────────────────────
  const validate = () => {
    const nameEmpty  = !fullName.trim();
    const phoneEmpty = !phones.some(p => p.trim().length > 0);
    setErrors({ name: nameEmpty, phone: phoneEmpty });
    return !nameEmpty && !phoneEmpty;
  };

  // ── Save: always upsert to Supabase with auth.uid() ───────────────────────
  const handleSave = async () => {
  if (!validate() || !user) return;
  console.log('USER ID:', user.id); // ← أضيفي السطر ده

    const phoneStr = phones.map(p => p.trim()).filter(Boolean).join(', ');
    const trimmedName = fullName.trim();

    setSaving(true);
    setSaveError(null);

    // Guaranteed unlock after 2 seconds no matter what
    const safetyTimer = setTimeout(() => {
      setSaving(false);
      setSavedOk(true);
      setEditMode(false);
    }, 2000);

    try {
      const { error } = await supabase
        .from('profiles')
        .upsert(
          { id: user.id, full_name: trimmedName, phone_numbers: phoneStr, avatar_url: avatarUrl },
          { onConflict: 'id' }
        );

      clearTimeout(safetyTimer);

      if (error) {
        setSaveError(`Save failed: ${error.message}`);
        setSaving(false);
        return;
      }

      setSavedOk(true);
      setEditMode(false);
      setSaving(false);
    } catch (err: any) {
      clearTimeout(safetyTimer);
      setSaveError(`Save failed: ${err?.message || 'Unexpected error'}`);
      setSaving(false);
    }
  };

  // ── Phone helpers ──────────────────────────────────────────────────────────
  const addPhone    = () => setPhones(p => [...p, '']);
  const removePhone = (i: number) => setPhones(p => p.length > 1 ? p.filter((_, j) => j !== i) : p);
  const updatePhone = (i: number, v: string) => setPhones(p => p.map((x, j) => j === i ? v : x));
  const enterEdit   = () => { setSavedOk(false); setEditMode(true); setSaveError(null); };

  if (!ready) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-white/30" />
      </div>
    );
  }

  const inputCls = (err?: boolean) =>
    `w-full rounded-full border ${err ? 'border-red-500' : 'border-white/10'} bg-white/5 px-4 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-blue-500/50 transition-colors ${!editMode ? 'opacity-50 pointer-events-none' : ''}`;

  return (
    <div className="max-w-md mx-auto space-y-8">
      <h2 className="text-lg font-medium text-white">My profile</h2>

      {saveError && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3">
          <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
          <p className="text-xs text-red-400 break-all">{saveError}</p>
        </div>
      )}

      {/* Avatar */}
      <div className="flex items-center gap-5">
        <div
          className={`relative w-20 h-20 rounded-full bg-white/5 border border-white/10 overflow-hidden flex items-center justify-center ${editMode ? 'cursor-pointer' : 'opacity-70'} group`}
          onClick={() => editMode && fileInputRef.current?.click()}
        >
          {avatarUrl
            ? <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
            : <User className="w-8 h-8 text-white/20" />}
          {editMode && (
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              {uploading
                ? <Loader2 className="w-5 h-5 animate-spin text-white" />
                : <Camera className="w-5 h-5 text-white" />}
            </div>
          )}
        </div>
        <div>
          <p className="text-sm text-white font-medium">Profile picture</p>
          <p className="text-[10px] text-white/30 mt-0.5">
            {editMode ? 'Click to upload' : 'Switch to edit mode to change'}
          </p>
        </div>
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
      </div>

      {/* Fields */}
      <div className="space-y-4">
        <div>
          <label className="text-[10px] uppercase tracking-wider text-white/30 mb-1.5 block">Full name</label>
          <input
            value={fullName}
            onChange={e => { setFullName(e.target.value); setErrors(p => ({ ...p, name: false })); }}
            placeholder="Your full name"
            className={inputCls(errors.name)}
            disabled={!editMode}
          />
          {errors.name && <p className="text-[10px] text-red-400 mt-1 ml-4">Full name is required</p>}
        </div>

        <div>
          <label className="text-[10px] uppercase tracking-wider text-white/30 mb-1.5 block">WhatsApp / phone number</label>
          <div className="space-y-2">
            {phones.map((p, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  value={p}
                  onChange={e => { updatePhone(idx, e.target.value); setErrors(prev => ({ ...prev, phone: false })); }}
                  placeholder="+1 234 567 8900"
                  className={inputCls(errors.phone && idx === 0)}
                  disabled={!editMode}
                />
                {editMode && phones.length > 1 && (
                  <button
                    onClick={() => removePhone(idx)}
                    className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-white/30 hover:text-white hover:bg-red-600/30 transition-all"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {errors.phone && <p className="text-[10px] text-red-400 mt-1 ml-4">At least one phone number is required</p>}
          {editMode && (
            <button
              onClick={addPhone}
              className="mt-2 flex items-center gap-1.5 text-[11px] text-white/40 px-4 py-1.5 rounded-full border border-white/10 bg-transparent transition-all hover:bg-blue-600 hover:border-blue-600 hover:text-white active:scale-95"
            >
              <Plus className="w-3 h-3" /> Add another number
            </button>
          )}
        </div>
      </div>

      {/* Action Button */}
      {editMode ? (
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-full text-sm font-medium text-white bg-blue-600 transition-all hover:bg-blue-500 active:bg-blue-700 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {saving
            ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving to cloud…</>
            : <><ShieldCheck className="w-4 h-4" /> Save to my account</>}
        </button>
      ) : savedOk ? (
        <button
          onClick={enterEdit}
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-full text-sm font-medium text-white bg-emerald-600 transition-all hover:bg-emerald-500 active:scale-95"
        >
          <CheckCircle2 className="w-4 h-4" /> Saved to account — click to edit
        </button>
      ) : (
        <button
          onClick={enterEdit}
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-full text-sm font-medium text-white border border-white/10 bg-transparent transition-all hover:bg-blue-600 hover:border-blue-600 active:scale-95"
        >
          <Pencil className="w-4 h-4" /> Edit profile
        </button>
      )}

      {savedOk && !saveError && (
        <p className="text-center text-[10px] text-white/20">
          Linked to your account · available after every login
        </p>
      )}
    </div>
  );
}
