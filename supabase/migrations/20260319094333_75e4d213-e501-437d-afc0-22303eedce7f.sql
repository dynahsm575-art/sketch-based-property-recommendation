-- Auto-create profile on signup
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Sync phone_number from phone_numbers on profile update
CREATE OR REPLACE TRIGGER trg_sync_phone_number
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_phone_number();

-- Sync owner phone to apartments when profile changes
CREATE OR REPLACE TRIGGER trg_sync_owner_phone_to_apartments
  AFTER UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_owner_phone_to_apartments();

-- Fill owner_phone on apartment insert/update
CREATE OR REPLACE TRIGGER trg_fill_owner_phone_on_apartment
  BEFORE INSERT OR UPDATE ON public.apartments
  FOR EACH ROW
  EXECUTE FUNCTION public.fill_owner_phone_on_apartment_write();