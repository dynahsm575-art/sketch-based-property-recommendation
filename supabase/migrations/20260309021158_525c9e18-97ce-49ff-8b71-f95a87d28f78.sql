
-- Drop ALL existing profiles policies (they're all RESTRICTIVE which blocks upserts)
DROP POLICY IF EXISTS "profiles_select_own" ON profiles;
DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
DROP POLICY IF EXISTS "profiles_upsert_own" ON profiles;
DROP POLICY IF EXISTS "Overwrite All" ON profiles;

-- Create a single PERMISSIVE ALL policy
CREATE POLICY "profiles_own_all" ON profiles FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
