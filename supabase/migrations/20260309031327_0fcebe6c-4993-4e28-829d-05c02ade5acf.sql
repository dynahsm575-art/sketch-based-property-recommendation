
-- Fix apartments: replace RESTRICTIVE policies with PERMISSIVE ones
DROP POLICY IF EXISTS "apartments_select_open" ON apartments;
DROP POLICY IF EXISTS "apartments_insert_owner" ON apartments;
DROP POLICY IF EXISTS "apartments_update_own" ON apartments;
DROP POLICY IF EXISTS "apartments_delete_own" ON apartments;

-- Public read
CREATE POLICY "apartments_select_all" ON apartments FOR SELECT USING (true);

-- Owner can insert
CREATE POLICY "apartments_insert_own" ON apartments FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());

-- Owner can update their own
CREATE POLICY "apartments_update_own" ON apartments FOR UPDATE TO authenticated USING (owner_id = auth.uid());

-- Owner can delete their own
CREATE POLICY "apartments_delete_own" ON apartments FOR DELETE TO authenticated USING (owner_id = auth.uid());

-- Also fix profiles: replace RESTRICTIVE with PERMISSIVE
DROP POLICY IF EXISTS "profiles_own_all" ON profiles;

CREATE POLICY "profiles_select_own" ON profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles_insert_own" ON profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
