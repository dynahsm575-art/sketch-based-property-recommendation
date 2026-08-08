
-- 1. Create trigger to auto-create profile on signup
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 2. Allow authenticated users to read ANY profile (for contact cards)
-- Drop the restrictive select policy first
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;

-- Create a policy that lets authenticated users read all profiles (name, phone, avatar for contact)
CREATE POLICY "profiles_select_authenticated"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (true);

-- 3. Sync phone_numbers → phone_number column on profile update (for contact card compatibility)
CREATE OR REPLACE FUNCTION public.sync_phone_number()
RETURNS TRIGGER AS $$
BEGIN
  -- Extract first phone number from comma-separated phone_numbers
  IF NEW.phone_numbers IS NOT NULL AND NEW.phone_numbers != '' THEN
    NEW.phone_number := split_part(NEW.phone_numbers, ',', 1);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE OR REPLACE TRIGGER sync_phone_on_update
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_phone_number();
