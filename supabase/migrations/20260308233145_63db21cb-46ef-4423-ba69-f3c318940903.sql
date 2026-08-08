
-- Drop ALL restrictive policies on profiles and recreate as PERMISSIVE
DROP POLICY IF EXISTS "profiles_select" ON profiles;
DROP POLICY IF EXISTS "profiles_insert" ON profiles;
DROP POLICY IF EXISTS "profiles_update" ON profiles;
DROP POLICY IF EXISTS "profiles_delete" ON profiles;
DROP POLICY IF EXISTS "Enable all for users" ON profiles;
DROP POLICY IF EXISTS "profiles_select_permissive" ON profiles;
DROP POLICY IF EXISTS "profiles_insert_permissive" ON profiles;
DROP POLICY IF EXISTS "profiles_update_permissive" ON profiles;

CREATE POLICY "profiles_select_open" ON profiles FOR SELECT USING (true);
CREATE POLICY "profiles_insert_own" ON profiles FOR INSERT WITH CHECK (id = auth.uid());
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());
