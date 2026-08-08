ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "All access" ON profiles;
DROP POLICY IF EXISTS "Full Access" ON profiles;
CREATE POLICY "All access" ON profiles FOR ALL USING (auth.uid() = id);
