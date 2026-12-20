-- Secure, revocable trip-share links and driver location updates.
CREATE TABLE IF NOT EXISTS public.trip_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  passenger_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  share_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  CONSTRAINT trip_shares_expiry_after_creation CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS trip_shares_booking_active_idx
  ON public.trip_shares (booking_id, expires_at) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS public.trip_locations (
  booking_id uuid PRIMARY KEY REFERENCES public.bookings(id) ON DELETE CASCADE,
  driver_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  recorded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.trip_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_locations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trip_shares, public.trip_locations FROM anon, authenticated;
GRANT USAGE ON SCHEMA private TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.create_trip_share(p_booking_id uuid, p_hours integer DEFAULT 24)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,private AS $function$
DECLARE actor uuid := (SELECT auth.uid()); booking_row public.bookings%ROWTYPE; token_value uuid; share_id uuid; expiry timestamptz;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  SELECT * INTO booking_row FROM public.bookings WHERE id=p_booking_id FOR UPDATE;
  IF NOT FOUND OR booking_row.passenger_profile_id IS DISTINCT FROM actor THEN RAISE EXCEPTION 'Booking not found'; END IF;
  IF booking_row.status NOT IN ('requested','accepted') THEN RAISE EXCEPTION 'Only active bookings can be shared'; END IF;
  token_value := gen_random_uuid();
  expiry := now() + make_interval(hours => greatest(1, least(coalesce(p_hours,24),48)));
  INSERT INTO public.trip_shares(booking_id,passenger_profile_id,share_token,expires_at)
    VALUES(p_booking_id,actor,token_value,expiry) RETURNING id INTO share_id;
  INSERT INTO public.audit_log(actor_profile_id,action,entity_type,entity_id,details)
    VALUES(actor,'trip_share_created','booking',p_booking_id,jsonb_build_object('share_id',share_id,'expires_at',expiry));
  RETURN jsonb_build_object('share_id',share_id,'token',token_value,'expires_at',expiry);
END;
$function$;

CREATE OR REPLACE FUNCTION private.revoke_trip_share(p_share_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,private AS $function$
DECLARE actor uuid := (SELECT auth.uid());
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  UPDATE public.trip_shares SET revoked_at=now()
    WHERE id=p_share_id AND passenger_profile_id=actor AND revoked_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Share link not found or already revoked'; END IF;
  INSERT INTO public.audit_log(actor_profile_id,action,entity_type,entity_id,details)
    VALUES(actor,'trip_share_revoked','trip_share',p_share_id,'{}'::jsonb);
END;
$function$;

CREATE OR REPLACE FUNCTION private.update_trip_location(p_booking_id uuid,p_latitude double precision,p_longitude double precision)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,private AS $function$
DECLARE actor uuid := (SELECT auth.uid()); assigned_driver uuid; booking_status text;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  IF p_latitude IS NULL OR p_longitude IS NULL OR p_latitude NOT BETWEEN -90 AND 90 OR p_longitude NOT BETWEEN -180 AND 180 THEN
    RAISE EXCEPTION 'Invalid location coordinates';
  END IF;
  SELECT v.driver_profile_id,b.status INTO assigned_driver,booking_status
    FROM public.bookings b JOIN public.listings l ON l.id=b.listing_id
    JOIN public.vehicles v ON v.id=l.vehicle_id WHERE b.id=p_booking_id;
  IF assigned_driver IS DISTINCT FROM actor THEN RAISE EXCEPTION 'Only the assigned driver can share this trip location'; END IF;
  IF booking_status IS DISTINCT FROM 'accepted' THEN RAISE EXCEPTION 'Location sharing is only available for accepted trips'; END IF;
  INSERT INTO public.trip_locations(booking_id,driver_profile_id,latitude,longitude,recorded_at)
    VALUES(p_booking_id,actor,p_latitude,p_longitude,now())
  ON CONFLICT(booking_id) DO UPDATE SET latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,recorded_at=now()
    WHERE public.trip_locations.driver_profile_id=actor
      AND public.trip_locations.recorded_at < now()-interval '5 seconds';
  RETURN jsonb_build_object('updated',FOUND,'recorded_at',now());
END;
$function$;

CREATE OR REPLACE FUNCTION private.get_shared_trip(p_token uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public,private AS $function$
  SELECT jsonb_build_object(
    'booking_reference',b.reference,
    'booking_status',b.status,
    'pickup',r.pickup,
    'destination',r.destination,
    'departure_at',l.depart_at,
    'vehicle_registration',v.registration,
    'driver_name',coalesce(nullif(p.display_name,''),'BOOKA driver'),
    'expires_at',s.expires_at,
    'last_location',CASE WHEN tl.recorded_at > now()-interval '10 minutes'
      THEN jsonb_build_object('latitude',tl.latitude,'longitude',tl.longitude,'recorded_at',tl.recorded_at)
      ELSE NULL END
  )
  FROM public.trip_shares s
  JOIN public.bookings b ON b.id=s.booking_id
  JOIN public.listings l ON l.id=b.listing_id
  JOIN public.routes r ON r.id=l.route_id
  JOIN public.vehicles v ON v.id=l.vehicle_id
  JOIN public.drivers d ON d.profile_id=v.driver_profile_id
  JOIN public.profiles p ON p.id=d.profile_id
  LEFT JOIN public.trip_locations tl ON tl.booking_id=b.id
  WHERE s.share_token=p_token AND s.revoked_at IS NULL AND s.expires_at>now()
    AND b.status IN ('requested','accepted');
$function$;

REVOKE ALL ON FUNCTION private.create_trip_share(uuid,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.revoke_trip_share(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.update_trip_location(uuid,double precision,double precision) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION private.get_shared_trip(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.create_trip_share(uuid,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION private.revoke_trip_share(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.update_trip_location(uuid,double precision,double precision) TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_shared_trip(uuid) TO anon,authenticated;

CREATE OR REPLACE FUNCTION public.create_trip_share(p_booking_id uuid,p_hours integer DEFAULT 24)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,private AS $function$
  SELECT private.create_trip_share(p_booking_id,p_hours);
$function$;
CREATE OR REPLACE FUNCTION public.revoke_trip_share(p_share_id uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,private AS $function$
  SELECT private.revoke_trip_share(p_share_id);
$function$;
CREATE OR REPLACE FUNCTION public.update_trip_location(p_booking_id uuid,p_latitude double precision,p_longitude double precision)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,private AS $function$
  SELECT private.update_trip_location(p_booking_id,p_latitude,p_longitude);
$function$;
CREATE OR REPLACE FUNCTION public.get_shared_trip(p_token uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,public,private AS $function$
  SELECT private.get_shared_trip(p_token);
$function$;
REVOKE ALL ON FUNCTION public.create_trip_share(uuid,integer) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.revoke_trip_share(uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.update_trip_location(uuid,double precision,double precision) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.get_shared_trip(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_trip_share(uuid,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_trip_share(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_trip_location(uuid,double precision,double precision) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_shared_trip(uuid) TO anon,authenticated;
