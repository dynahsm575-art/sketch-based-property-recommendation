
-- Fix apartments
DROP POLICY IF EXISTS "apartments_select" ON apartments;
DROP POLICY IF EXISTS "apartments_insert" ON apartments;
DROP POLICY IF EXISTS "apartments_update" ON apartments;
DROP POLICY IF EXISTS "apartments_delete" ON apartments;
CREATE POLICY "apartments_select_open" ON apartments FOR SELECT USING (true);
CREATE POLICY "apartments_insert_owner" ON apartments FOR INSERT WITH CHECK (has_role(auth.uid(), 'owner'::app_role));
CREATE POLICY "apartments_update_own" ON apartments FOR UPDATE USING (owner_id = auth.uid());
CREATE POLICY "apartments_delete_own" ON apartments FOR DELETE USING (owner_id = auth.uid());

-- Fix designs
DROP POLICY IF EXISTS "designs_select" ON designs;
DROP POLICY IF EXISTS "designs_insert" ON designs;
DROP POLICY IF EXISTS "designs_update" ON designs;
DROP POLICY IF EXISTS "designs_delete" ON designs;
CREATE POLICY "designs_select_own" ON designs FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "designs_insert_own" ON designs FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "designs_update_own" ON designs FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "designs_delete_own" ON designs FOR DELETE USING (user_id = auth.uid());

-- Fix favorites
DROP POLICY IF EXISTS "favorites_select" ON favorites;
DROP POLICY IF EXISTS "favorites_insert" ON favorites;
DROP POLICY IF EXISTS "favorites_delete" ON favorites;
CREATE POLICY "favorites_select_own" ON favorites FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "favorites_insert_own" ON favorites FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "favorites_delete_own" ON favorites FOR DELETE USING (user_id = auth.uid());

-- Fix user_roles
DROP POLICY IF EXISTS "user_roles_select" ON user_roles;
DROP POLICY IF EXISTS "user_roles_insert" ON user_roles;
DROP POLICY IF EXISTS "user_roles_update" ON user_roles;
CREATE POLICY "user_roles_select_own" ON user_roles FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "user_roles_insert_own" ON user_roles FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "user_roles_update_own" ON user_roles FOR UPDATE USING (user_id = auth.uid());
