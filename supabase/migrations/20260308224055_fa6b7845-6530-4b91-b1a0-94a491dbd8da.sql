DROP POLICY "Users can view own profile" ON public.profiles;
DROP POLICY "Authenticated users can view all profiles" ON public.profiles;
CREATE POLICY "Authenticated users can view profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (true);