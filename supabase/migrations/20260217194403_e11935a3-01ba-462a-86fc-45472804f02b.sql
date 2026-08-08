
CREATE TABLE public.apartments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT NOT NULL,
  price NUMERIC NOT NULL DEFAULT 0,
  area NUMERIC NOT NULL DEFAULT 0,
  description TEXT DEFAULT '',
  highlight_feature TEXT DEFAULT '',
  room_breakdown JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.apartments ENABLE ROW LEVEL SECURITY;

-- Public read access
CREATE POLICY "Anyone can view apartments"
  ON public.apartments FOR SELECT
  USING (true);

-- Public write access (no auth required per user request)
CREATE POLICY "Anyone can insert apartments"
  ON public.apartments FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can update apartments"
  ON public.apartments FOR UPDATE
  USING (true);

CREATE POLICY "Anyone can delete apartments"
  ON public.apartments FOR DELETE
  USING (true);

-- Auto-update timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_apartments_updated_at
  BEFORE UPDATE ON public.apartments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
