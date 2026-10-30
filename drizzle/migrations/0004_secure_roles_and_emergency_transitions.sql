-- Do not accept requested_role from signup metadata. The first user is an admin;
-- later accounts receive standard engineer access until an admin changes it.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  assigned_role app_role;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('user_roles_admin_bootstrap'));

  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, coalesce(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)));

  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    assigned_role := 'admin';
  ELSE
    assigned_role := 'engineer';
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, assigned_role);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_emergency_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_controller boolean :=
    public.has_role(auth.uid(), 'admin') OR
    public.has_role(auth.uid(), 'traffic_police') OR
    public.has_role(auth.uid(), 'engineer');
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.intersection_id <> OLD.intersection_id
     OR NEW.direction <> OLD.direction
     OR NEW.vehicle_type <> OLD.vehicle_type
     OR NEW.priority <> OLD.priority
     OR NEW.notes <> OLD.notes
     OR NEW.requested_by <> OLD.requested_by
     OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'Emergency request details cannot be changed';
  END IF;

  IF NEW.processed_at IS DISTINCT FROM OLD.processed_at
     AND NOT (OLD.status = 'pending' AND NEW.status = 'active' AND is_controller) THEN
    RAISE EXCEPTION 'Only a controller may mark a request as processed';
  END IF;
  IF NEW.completed_at IS DISTINCT FROM OLD.completed_at
     AND NOT (OLD.status = 'active' AND NEW.status = 'completed' AND is_controller) THEN
    RAISE EXCEPTION 'Only a controller may mark a request as completed';
  END IF;

  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'pending' AND NEW.status = 'active' AND is_controller THEN
    RETURN NEW;
  ELSIF OLD.status = 'pending' AND NEW.status = 'rejected' AND is_controller THEN
    RETURN NEW;
  ELSIF OLD.status = 'pending' AND NEW.status = 'cancelled'
      AND (OLD.requested_by = auth.uid() OR is_controller) THEN
    RETURN NEW;
  ELSIF OLD.status = 'active' AND NEW.status = 'completed' AND is_controller THEN
    RETURN NEW;
  ELSIF OLD.status = 'active' AND NEW.status = 'cancelled'
      AND (OLD.requested_by = auth.uid() OR is_controller) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Invalid or unauthorized emergency status transition: % -> %', OLD.status, NEW.status;
END;
$$;

DROP TRIGGER IF EXISTS emergency_transition_guard ON public.emergency_requests;
CREATE TRIGGER emergency_transition_guard
BEFORE UPDATE ON public.emergency_requests
FOR EACH ROW EXECUTE FUNCTION public.guard_emergency_transition();
