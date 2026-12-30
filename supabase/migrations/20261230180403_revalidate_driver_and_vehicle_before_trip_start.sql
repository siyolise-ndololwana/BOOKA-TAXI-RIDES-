CREATE OR REPLACE FUNCTION private.start_listing_trip(p_listing_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog','public','private'
AS $function$
DECLARE actor uuid := (SELECT auth.uid()); trip public.listings%ROWTYPE;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  SELECT l.* INTO trip
  FROM public.listings l
  JOIN public.vehicles v ON v.id=l.vehicle_id
  JOIN public.drivers d ON d.profile_id=v.driver_profile_id
  JOIN public.routes r ON r.id=l.route_id
  JOIN public.associations a ON a.id=r.association_id
  WHERE l.id=p_listing_id AND v.driver_profile_id=actor
    AND v.active AND v.admin_approved AND d.verification_status='verified'
    AND r.approved AND a.is_approved AND d.association_id=a.id
  FOR UPDATE OF l;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trip is unavailable or driver/vehicle/association approval is not active'; END IF;
  IF trip.status<>'scheduled' THEN RAISE EXCEPTION 'Only scheduled trips can be started'; END IF;
  IF trip.depart_at>now()+interval '30 minutes' THEN
    RAISE EXCEPTION 'This trip can only be started within 30 minutes of departure';
  END IF;
  UPDATE public.listings SET status='in_progress',updated_at=now() WHERE id=p_listing_id;
END;
$function$;