DROP FUNCTION public.get_driver_trip_manifest(uuid);
DROP FUNCTION private.get_driver_trip_manifest(uuid);
CREATE FUNCTION private.get_driver_trip_manifest(p_listing_id uuid)
RETURNS TABLE (
  booking_id uuid, passenger_profile_id uuid, passenger_name text, passenger_phone text,
  seats integer, payment_method text, cash_paid boolean, booking_status text, booking_reference text,
  payment_status text, active_share_token uuid, share_expires_at timestamptz, location_recorded_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE actor uuid := (SELECT auth.uid());
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id
    WHERE l.id=p_listing_id AND v.driver_profile_id=actor) THEN
    RAISE EXCEPTION 'Only the assigned trip driver can view this manifest';
  END IF;
  RETURN QUERY
  SELECT b.id,b.passenger_profile_id,coalesce(nullif(p.display_name,''),'BOOKA passenger'),
    CASE WHEN b.status='accepted' THEN pp.phone_number ELSE NULL END,
    b.seats,b.payment_method,b.cash_paid,b.status,b.reference,pay.status,
    share_row.share_token,share_row.expires_at,location_row.recorded_at
  FROM public.bookings b
  LEFT JOIN public.profiles p ON p.id=b.passenger_profile_id
  LEFT JOIN public.private_profiles pp ON pp.profile_id=b.passenger_profile_id
  LEFT JOIN public.payments pay ON pay.booking_id=b.id
  LEFT JOIN LATERAL (SELECT s.share_token,s.expires_at FROM public.trip_shares s
    WHERE s.booking_id=b.id AND s.revoked_at IS NULL AND s.expires_at>now()
    ORDER BY s.created_at DESC LIMIT 1) share_row ON true
  LEFT JOIN public.trip_locations location_row ON location_row.booking_id=b.id
  WHERE b.listing_id=p_listing_id AND b.status IN ('requested','accepted') ORDER BY b.created_at;
END;
$function$;
REVOKE ALL ON FUNCTION private.get_driver_trip_manifest(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_driver_trip_manifest(uuid) TO authenticated;
CREATE FUNCTION public.get_driver_trip_manifest(p_listing_id uuid)
RETURNS TABLE (
  booking_id uuid, passenger_profile_id uuid, passenger_name text, passenger_phone text,
  seats integer, payment_method text, cash_paid boolean, booking_status text, booking_reference text,
  payment_status text, active_share_token uuid, share_expires_at timestamptz, location_recorded_at timestamptz
)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$ SELECT * FROM private.get_driver_trip_manifest(p_listing_id); $function$;
REVOKE ALL ON FUNCTION public.get_driver_trip_manifest(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_driver_trip_manifest(uuid) TO authenticated;
