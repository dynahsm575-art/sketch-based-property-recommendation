-- Add owner_phone to apartments for owner-client contact linkage
ALTER TABLE public.apartments
ADD COLUMN IF NOT EXISTS owner_phone text;

-- Keep owner_phone synced whenever an apartment is inserted/updated
CREATE OR REPLACE FUNCTION public.fill_owner_phone_on_apartment_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  resolved_phone text;
BEGIN
  IF NEW.owner_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(
    NULLIF(split_part(COALESCE(phone_numbers, ''), ',', 1), ''),
    phone_number
  )
  INTO resolved_phone
  FROM public.profiles
  WHERE id = NEW.owner_id;

  NEW.owner_phone := resolved_phone;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_owner_phone_on_apartment_write ON public.apartments;
CREATE TRIGGER set_owner_phone_on_apartment_write
BEFORE INSERT OR UPDATE ON public.apartments
FOR EACH ROW
EXECUTE FUNCTION public.fill_owner_phone_on_apartment_write();

-- Propagate profile phone changes to all owned apartments immediately
CREATE OR REPLACE FUNCTION public.sync_owner_phone_to_apartments()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  resolved_phone text;
BEGIN
  resolved_phone := COALESCE(
    NULLIF(split_part(COALESCE(NEW.phone_numbers, ''), ',', 1), ''),
    NEW.phone_number
  );

  UPDATE public.apartments
  SET owner_phone = resolved_phone,
      updated_at = now()
  WHERE owner_id = NEW.id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_owner_phone_after_profile_update ON public.profiles;
CREATE TRIGGER sync_owner_phone_after_profile_update
AFTER UPDATE OF phone_numbers, phone_number ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.sync_owner_phone_to_apartments();

-- Explicitly enforce RLS and strict user isolation
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.apartments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_select_authenticated ON public.profiles;
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS apartments_select_all ON public.apartments;
DROP POLICY IF EXISTS apartments_select_own ON public.apartments;
CREATE POLICY apartments_select_own
ON public.apartments
FOR SELECT
TO authenticated
USING (auth.uid() = owner_id);