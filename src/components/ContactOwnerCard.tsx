import { useEffect, useState } from 'react';
import { Phone, MessageCircle, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface ContactOwnerCardProps {
  apartmentId: string;
  apartmentName?: string;
}

export default function ContactOwnerCard({ apartmentId, apartmentName }: ContactOwnerCardProps) {
  const [ownerPhone, setOwnerPhone] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const normalizeEgyptPhone = (value: string) => value.replace(/\D+/g, '').replace(/^0/, '20');

  useEffect(() => {
    let cancelled = false;

    const loadContact = async () => {
      setLoading(true);
      const { data } = await supabase
        .from('apartments')
        .select('owner_phone')
        .eq('id', apartmentId)
        .maybeSingle();

      if (!cancelled) {
        console.log('apartmentId:', apartmentId, 'data:', data);
        setOwnerPhone((data?.owner_phone || '').trim());
        setLoading(false);
      }
    };

    if (apartmentId) {
      loadContact();
    }

    return () => {
      cancelled = true;
    };
  }, [apartmentId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-4">
        <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!ownerPhone) {
    return (
      <div className="border-t border-border pt-4">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-3">Contact owner</p>
        <p className="text-xs text-muted-foreground italic">Owner has not added contact info yet</p>
      </div>
    );
  }

  const phone = ownerPhone.replace(/\s+/g, '');
  const normalizedPhone = normalizeEgyptPhone(phone);
  const messageText = apartmentName
    ? `Hi, I am interested in your property "${apartmentName}" on the app`
    : 'Hi, I am interested in your property on the app';
  const whatsappMessage = encodeURIComponent(messageText);
  const whatsappBaseUrl = normalizedPhone ? `https://api.whatsapp.com/send?phone=${normalizedPhone}` : 'https://api.whatsapp.com/send?phone=201099138038';
  const whatsappUrl = `${whatsappBaseUrl}&text=${whatsappMessage}`;
  const callUrl = `tel:${phone}`;

  return (
    <div className="border-t border-border pt-4">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-3">Contact owner</p>
      {apartmentName && <p className="text-xs text-muted-foreground mb-3">For: {apartmentName}</p>}
      <div className="flex gap-2">
        <a
          href={callUrl}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-full text-xs font-medium border border-border bg-secondary text-secondary-foreground transition-all duration-150 hover:bg-primary hover:text-primary-foreground"
        >
          <Phone className="w-3.5 h-3.5" />
          Call Owner
        </a>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-full text-xs font-medium border border-tool-furniture/60 bg-tool-furniture text-primary-foreground transition-all duration-150 hover:bg-tool-furniture-hover cursor-pointer"
        >
          <MessageCircle className="w-4.5 h-4.5" />
          WhatsApp Owner
        </a>
      </div>
    </div>
  );
}
