
-- Fix apartments RESTRICTIVE policies
DROP POLICY IF EXISTS "Anyone can view apartments" ON apartments;
DROP POLICY IF EXISTS "Owners can delete own apartments" ON apartments;
DROP POLICY IF EXISTS "Owners can insert apartments" ON apartments;
DROP POLICY IF EXISTS "Owners can update own apartments" ON apartments;

CREATE POLICY "apartments_select" ON apartments FOR SELECT USING (true);
CREATE POLICY "apartments_insert" ON apartments FOR INSERT WITH CHECK (has_role(auth.uid(), 'owner'::app_role));
CREATE POLICY "apartments_update" ON apartments FOR UPDATE USING (owner_id = auth.uid());
CREATE POLICY "apartments_delete" ON apartments FOR DELETE USING (owner_id = auth.uid());

-- Fix favorites RESTRICTIVE policies
DROP POLICY IF EXISTS "Users can delete own favorites" ON favorites;
DROP POLICY IF EXISTS "Users can insert own favorites" ON favorites;
DROP POLICY IF EXISTS "Users can view own favorites" ON favorites;

CREATE POLICY "favorites_select" ON favorites FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "favorites_insert" ON favorites FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "favorites_delete" ON favorites FOR DELETE USING (user_id = auth.uid());

-- Fix designs RESTRICTIVE policies
DROP POLICY IF EXISTS "Users can delete own designs" ON designs;
DROP POLICY IF EXISTS "Users can insert own designs" ON designs;
DROP POLICY IF EXISTS "Users can update own designs" ON designs;
DROP POLICY IF EXISTS "Users can view own designs" ON designs;

CREATE POLICY "designs_select" ON designs FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "designs_insert" ON designs FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "designs_update" ON designs FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "designs_delete" ON designs FOR DELETE USING (user_id = auth.uid());

-- Fix user_roles RESTRICTIVE policies
DROP POLICY IF EXISTS "Users can insert own roles" ON user_roles;
DROP POLICY IF EXISTS "Users can update own roles" ON user_roles;
DROP POLICY IF EXISTS "Users can view own roles" ON user_roles;

CREATE POLICY "user_roles_select" ON user_roles FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "user_roles_insert" ON user_roles FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "user_roles_update" ON user_roles FOR UPDATE USING (user_id = auth.uid());
