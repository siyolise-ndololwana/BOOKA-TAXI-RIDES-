CREATE OR REPLACE FUNCTION private.complete_listing_trip(p_listing_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE did uuid; fare_value numeric(10,2); amount numeric(10,2); timing text; current_status text;
BEGIN
  SELECT v.driver_profile_id,l.fare,l.status INTO did,fare_value,current_status
  FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id
  WHERE l.id=p_listing_id FOR UPDATE OF l;
  IF NOT FOUND OR did IS DISTINCT FROM (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'Only this trip driver can complete it';
  END IF;
  IF current_status<>'in_progress' THEN RAISE EXCEPTION 'Start the trip before completing it'; END IF;
  UPDATE public.listings SET status='completed',updated_at=now() WHERE id=p_listing_id;
  UPDATE public.bookings SET status='completed',updated_at=now()
  WHERE listing_id=p_listing_id AND status='accepted';
  SELECT coalesce(sum(b.seats*fare_value),0) INTO amount
  FROM public.bookings b JOIN public.payments p ON p.booking_id=b.id
  WHERE b.listing_id=p_listing_id AND b.status='completed'
    AND b.payment_method='online' AND p.status='confirmed';
  SELECT coalesce(value->>'value','1-2 business days*') INTO timing
  FROM public.policy_settings WHERE key='payout_timing';
  IF amount>0 THEN
    INSERT INTO public.payouts(driver_profile_id,listing_id,amount,expected_timing)
    VALUES(did,p_listing_id,amount,coalesce(timing,'1-2 business days*'))
    ON CONFLICT(listing_id) DO NOTHING;
  END IF;
END;
$function$;
REVOKE ALL ON FUNCTION private.complete_listing_trip(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.complete_listing_trip(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.complete_listing_trip(p_listing_id uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$ SELECT private.complete_listing_trip(p_listing_id); $function$;
REVOKE ALL ON FUNCTION public.complete_listing_trip(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_listing_trip(uuid) TO authenticated;