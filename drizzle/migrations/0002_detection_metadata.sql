ALTER TABLE public.camera_detections
  ADD COLUMN source text NOT NULL DEFAULT 'image'
    CHECK (source IN ('image', 'video', 'webcam')),
  ADD COLUMN model text NOT NULL DEFAULT 'unknown',
  ADD COLUMN density text NOT NULL DEFAULT 'low'
    CHECK (density IN ('low', 'moderate', 'high'));

ALTER PUBLICATION supabase_realtime ADD TABLE public.camera_detections;
