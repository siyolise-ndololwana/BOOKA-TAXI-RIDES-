ALTER TABLE public.listings DROP CONSTRAINT IF EXISTS listings_status_check;
ALTER TABLE public.listings ADD CONSTRAINT listings_status_check
  CHECK (status = ANY (ARRAY['scheduled'::text, 'in_progress'::text, 'cancelled'::text, 'completed'::text]));

CREATE OR REPLACE FUNCTION private.get_driver_trip_manifest(p_listing_id uuid)
RETURNS TABLE (
  booking_id uuid, passenger_profile_id uuid, passenger_name text, passenger_phone text,
  seats integer, payment_method text, cash_paid boolean, booking_status text, booking_reference text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE actor uuid := (SELECT auth.uid());
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id
    WHERE l.id=p_listing_id AND v.driver_profile_id=actor) THEN
    RAISE EXCEPTION 'Only the assigned trip driver can view this manifest';
  END IF;
  RETURN QUERY
  SELECT b.id,b.passenger_profile_id,coalesce(nullif(p.display_name,''),'BOOKA passenger'),
    CASE WHEN b.status='accepted' THEN pp.phone_number ELSE NULL END,
    b.seats,b.payment_method,b.cash_paid,b.status,b.reference
  FROM public.bookings b
  LEFT JOIN public.profiles p ON p.id=b.passenger_profile_id
  LEFT JOIN public.private_profiles pp ON pp.profile_id=b.passenger_profile_id
  WHERE b.listing_id=p_listing_id AND b.status IN ('requested','accepted')
  ORDER BY b.created_at;
END;
$function$;
REVOKE ALL ON FUNCTION private.get_driver_trip_manifest(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_driver_trip_manifest(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_driver_trip_manifest(p_listing_id uuid)
RETURNS TABLE (
  booking_id uuid, passenger_profile_id uuid, passenger_name text, passenger_phone text,
  seats integer, payment_method text, cash_paid boolean, booking_status text, booking_reference text
)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$ SELECT * FROM private.get_driver_trip_manifest(p_listing_id); $function$;
REVOKE ALL ON FUNCTION public.get_driver_trip_manifest(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_driver_trip_manifest(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.start_listing_trip(p_listing_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE actor uuid := (SELECT auth.uid()); trip public.listings%ROWTYPE;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  SELECT l.* INTO trip FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id
  WHERE l.id=p_listing_id AND v.driver_profile_id=actor FOR UPDATE OF l;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trip not found'; END IF;
  IF trip.status<>'scheduled' THEN RAISE EXCEPTION 'Only scheduled trips can be started'; END IF;
  IF trip.depart_at>now()+interval '30 minutes' THEN
    RAISE EXCEPTION 'This trip can only be started within 30 minutes of departure';
  END IF;
  UPDATE public.listings SET status='in_progress',updated_at=now() WHERE id=p_listing_id;
END;
$function$;
REVOKE ALL ON FUNCTION private.start_listing_trip(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.start_listing_trip(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.start_listing_trip(p_listing_id uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$ SELECT private.start_listing_trip(p_listing_id); $function$;
REVOKE ALL ON FUNCTION public.start_listing_trip(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_listing_trip(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.edit_listing_trip(p_listing_id uuid,p_route_id uuid,p_depart_at timestamptz,p_fare numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE actor uuid := (SELECT auth.uid()); aid uuid; current_status text;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  SELECT d.association_id,l.status INTO aid,current_status
  FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id
  JOIN public.drivers d ON d.profile_id=v.driver_profile_id
  WHERE l.id=p_listing_id AND v.driver_profile_id=actor FOR UPDATE OF l;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trip not found'; END IF;
  IF current_status<>'scheduled' THEN RAISE EXCEPTION 'Only scheduled trips can be edited'; END IF;
  IF EXISTS(SELECT 1 FROM public.bookings b WHERE b.listing_id=p_listing_id AND b.status IN ('requested','accepted')) THEN
    RAISE EXCEPTION 'Trips with active passenger requests cannot be edited';
  END IF;
  IF p_depart_at IS NULL OR p_depart_at<=now() THEN RAISE EXCEPTION 'Departure time must be in the future'; END IF;
  IF p_fare IS NULL OR NOT EXISTS(SELECT 1 FROM public.routes r JOIN public.associations a ON a.id=r.association_id
    WHERE r.id=p_route_id AND r.association_id=aid AND r.approved AND a.is_approved
    AND p_fare BETWEEN r.min_fare AND r.max_fare) THEN
    RAISE EXCEPTION 'Choose an approved association route and a fare within its allowed range';
  END IF;
  UPDATE public.listings SET route_id=p_route_id,depart_at=p_depart_at,fare=p_fare,updated_at=now()
  WHERE id=p_listing_id;
END;
$function$;
REVOKE ALL ON FUNCTION private.edit_listing_trip(uuid,uuid,timestamptz,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.edit_listing_trip(uuid,uuid,timestamptz,numeric) TO authenticated;
CREATE OR REPLACE FUNCTION public.edit_listing_trip(p_listing_id uuid,p_route_id uuid,p_depart_at timestamptz,p_fare numeric)
RETURNS void LANGUAGE sql SECURITY INVOKER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$ SELECT private.edit_listing_trip(p_listing_id,p_route_id,p_depart_at,p_fare); $function$;
REVOKE ALL ON FUNCTION public.edit_listing_trip(uuid,uuid,timestamptz,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edit_listing_trip(uuid,uuid,timestamptz,numeric) TO authenticated;

CREATE OR REPLACE FUNCTION private.cancel_listing_trip(p_listing_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE actor uuid := (SELECT auth.uid()); current_status text;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  SELECT l.status INTO current_status FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id
  WHERE l.id=p_listing_id AND v.driver_profile_id=actor FOR UPDATE OF l;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trip not found'; END IF;
  IF current_status<>'scheduled' THEN RAISE EXCEPTION 'Only scheduled trips can be cancelled'; END IF;
  IF EXISTS(SELECT 1 FROM public.bookings b WHERE b.listing_id=p_listing_id AND b.status='accepted') THEN
    RAISE EXCEPTION 'This trip has confirmed passengers. Contact support before cancelling so refunds can be handled safely.';
  END IF;
  IF EXISTS(SELECT 1 FROM public.bookings b JOIN public.payments p ON p.booking_id=b.id
    WHERE b.listing_id=p_listing_id AND p.status IN ('pending','confirmed','refund_pending')) THEN
    RAISE EXCEPTION 'This trip has a payment in progress. Contact support before cancelling so payment is not stranded.';
  END IF;
  UPDATE public.bookings SET status='cancelled',updated_at=now()
  WHERE listing_id=p_listing_id AND status='requested';
  UPDATE public.listings SET status='cancelled',updated_at=now() WHERE id=p_listing_id;
END;
$function$;
REVOKE ALL ON FUNCTION private.cancel_listing_trip(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.cancel_listing_trip(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.cancel_listing_trip(p_listing_id uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$ SELECT private.cancel_listing_trip(p_listing_id); $function$;
REVOKE ALL ON FUNCTION public.cancel_listing_trip(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_listing_trip(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.complete_listing_trip(p_listing_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE did uuid; fare_value numeric(10,2); amount numeric(10,2); timing text; current_status text;
BEGIN
  SELECT v.driver_profile_id,l.fare,l.status INTO did,fare_value,current_status
  FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id
  WHERE l.id=p_listing_id FOR UPDATE OF l;
  IF NOT FOUND OR did IS DISTINCT FROM (SELECT auth.uid()) THEN RAISE EXCEPTION 'Only this trip driver can complete it'; END IF;
  IF current_status<>'in_progress' THEN RAISE EXCEPTION 'Start the trip before completing it'; END IF;
  UPDATE public.listings SET status='completed',updated_at=now() WHERE id=p_listing_id;
  UPDATE public.bookings SET status='completed',updated_at=now() WHERE listing_id=p_listing_id AND status='accepted';
  SELECT coalesce(sum(b.seats*fare_value),0) INTO amount FROM public.bookings b JOIN public.payments p ON p.booking_id=b.id
  WHERE b.listing_id=p_listing_id AND b.status='completed' AND b.payment_method='online' AND p.status='confirmed';
  SELECT coalesce(value->>'value','1-2 business days*') INTO timing FROM public.policy_settings WHERE key='payout_timing';
  IF amount>0 THEN INSERT INTO public.payouts(driver_profile_id,listing_id,amount,expected_timing)
    VALUES(did,p_listing_id,amount,coalesce(timing,'1-2 business days*')) ON CONFLICT(listing_id) DO NOTHING; END IF;
END;
$function$;
