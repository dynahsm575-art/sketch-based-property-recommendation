INSERT INTO storage.buckets (id, name, public) VALUES ('apartment-images', 'apartment-images', true) ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Anyone can view apartment images" ON storage.objects FOR SELECT USING (bucket_id = 'apartment-images');
CREATE POLICY "Anyone can upload apartment images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'apartment-images');
CREATE POLICY "Anyone can update apartment images" ON storage.objects FOR UPDATE USING (bucket_id = 'apartment-images');
CREATE POLICY "Anyone can delete apartment images" ON storage.objects FOR DELETE USING (bucket_id = 'apartment-images');