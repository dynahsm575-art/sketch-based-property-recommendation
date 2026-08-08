-- Fix apartments SELECT policy: clients need to see all apartments for AI Match
DROP POLICY IF EXISTS apartments_select_own ON public.apartments;
CREATE POLICY apartments_select_all
ON public.apartments
FOR SELECT
TO authenticated
USING (true);
