
-- Drop all existing profile policies and replace with a single permissive Full Access policy
DROP POLICY IF EXISTS "Full Access" ON profiles;
DROP POLICY IF EXISTS "profiles_select_open" ON profiles;
DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
DROP POLICY IF EXISTS "profiles_delete_own" ON profiles;

CREATE POLICY "Full Access" ON profiles
FOR ALL
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);
