CREATE OR REPLACE FUNCTION private.respond_to_booking(p_booking_id uuid,p_decision text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog','public','private'
AS $function$
DECLARE b public.bookings%ROWTYPE; lid uuid; did uuid; trip_status text; trip_departure timestamptz;
BEGIN
  IF p_decision NOT IN ('accepted','rejected') THEN RAISE EXCEPTION 'Choose accept or reject'; END IF;
  SELECT listing_id INTO lid FROM public.bookings WHERE id=p_booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
  SELECT v.driver_profile_id,l.status,l.depart_at INTO did,trip_status,trip_departure
  FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id
  WHERE l.id=lid FOR UPDATE OF l;
  IF did IS DISTINCT FROM (SELECT auth.uid()) THEN RAISE EXCEPTION 'Only the trip driver can respond'; END IF;
  IF p_decision='accepted' AND (trip_status<>'scheduled' OR trip_departure<=now()) THEN
    RAISE EXCEPTION 'Bookings can only be accepted before the trip starts';
  END IF;
  PERFORM public.expire_pending_bookings();
  SELECT * INTO b FROM public.bookings WHERE id=p_booking_id FOR UPDATE;
  IF b.status<>'requested' OR b.response_deadline<=now() THEN RETURN 'expired'; END IF;
  IF p_decision='accepted' THEN
    UPDATE public.bookings SET status='accepted',updated_at=now() WHERE id=p_booking_id;
    RETURN 'accepted';
  END IF;
  UPDATE public.bookings SET status='rejected',updated_at=now() WHERE id=p_booking_id;
  WITH c AS (
    SELECT id,total_amount FROM public.payments
    WHERE booking_id=p_booking_id AND status IN ('pending','confirmed')
  ), i AS (
    INSERT INTO public.refunds(payment_id,amount,status)
    SELECT id,total_amount,'pending' FROM c
    ON CONFLICT(payment_id) DO NOTHING RETURNING payment_id
  )
  UPDATE public.payments SET status='refund_pending',updated_at=now()
  WHERE id IN (SELECT id FROM c);
  RETURN 'rejected';
END;
$function$;
REVOKE ALL ON FUNCTION private.respond_to_booking(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.respond_to_booking(uuid,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.respond_to_booking(p_booking_id uuid,p_decision text)
RETURNS text LANGUAGE sql SECURITY INVOKER
SET search_path TO 'pg_catalog','public','private'
AS $function$ SELECT private.respond_to_booking(p_booking_id,p_decision); $function$;
REVOKE ALL ON FUNCTION public.respond_to_booking(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.respond_to_booking(uuid,text) TO authenticated;