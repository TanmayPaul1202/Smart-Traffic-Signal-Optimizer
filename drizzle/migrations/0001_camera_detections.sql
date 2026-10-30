CREATE TABLE public.camera_detections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  image_path text NOT NULL,
  lanes int NOT NULL,
  total int NOT NULL,
  lane_counts jsonb NOT NULL,
  detections jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.camera_detections TO authenticated;
GRANT ALL ON public.camera_detections TO service_role;
ALTER TABLE public.camera_detections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own or admin read" ON public.camera_detections FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "own insert" ON public.camera_detections FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own delete" ON public.camera_detections FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "cam own read" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'camera-uploads' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_role(auth.uid(), 'admin')));
CREATE POLICY "cam own insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'camera-uploads' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "cam own delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'camera-uploads' AND (storage.foldername(name))[1] = auth.uid()::text);