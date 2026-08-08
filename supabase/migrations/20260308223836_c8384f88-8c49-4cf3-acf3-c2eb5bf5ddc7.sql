ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone_number text DEFAULT NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url text DEFAULT NULL;