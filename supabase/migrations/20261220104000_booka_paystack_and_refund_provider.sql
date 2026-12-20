ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_provider_check;
ALTER TABLE public.payments ADD CONSTRAINT payments_provider_check CHECK(provider IN ('mock','cash','paystack'));
ALTER TABLE public.refunds DROP CONSTRAINT IF EXISTS refunds_provider_check;
ALTER TABLE public.refunds ADD CONSTRAINT refunds_provider_check CHECK(provider IN ('mock','paystack'));
ALTER TABLE public.refunds ADD COLUMN IF NOT EXISTS provider_reference text;

CREATE OR REPLACE FUNCTION public.cancel_booking(p_booking_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $function$
DECLARE
 uid uuid := (SELECT auth.uid());
 b public.bookings%ROWTYPE;
 departure timestamptz;
 payment_row public.payments%ROWTYPE;
 refund_state text := 'not_applicable';
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Sign in is required to cancel a booking'; END IF;
 PERFORM public.expire_pending_bookings();
 SELECT * INTO b FROM public.bookings WHERE id=p_booking_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
 IF b.passenger_profile_id IS DISTINCT FROM uid THEN RAISE EXCEPTION 'You can only cancel your own booking'; END IF;
 IF b.status NOT IN ('requested','accepted') THEN RAISE EXCEPTION 'This booking can no longer be cancelled'; END IF;
 SELECT depart_at INTO departure FROM public.listings WHERE id=b.listing_id FOR UPDATE;
 IF departure IS NULL OR departure<=now() THEN RAISE EXCEPTION 'Bookings cannot be cancelled after the trip has departed'; END IF;
 UPDATE public.bookings SET status='cancelled',updated_at=now() WHERE id=b.id;
 SELECT * INTO payment_row FROM public.payments WHERE booking_id=b.id FOR UPDATE;
 IF FOUND AND payment_row.status='confirmed' THEN
   INSERT INTO public.refunds(payment_id,amount,provider,status)
     VALUES(payment_row.id,payment_row.total_amount,payment_row.provider,'pending')
     ON CONFLICT(payment_id) DO NOTHING;
   UPDATE public.payments SET status='refund_pending',updated_at=now() WHERE id=payment_row.id;
   refund_state:='pending';
 ELSIF FOUND AND payment_row.status='pending' THEN
   UPDATE public.payments SET status='failed',updated_at=now() WHERE id=payment_row.id;
   refund_state:='not_required';
 ELSIF FOUND THEN
   refund_state:=payment_row.status;
 END IF;
 INSERT INTO public.audit_log(actor_profile_id,action,entity_type,entity_id,details)
 VALUES(uid,'passenger_booking_cancelled','booking',b.id,jsonb_build_object('previous_status',b.status,'refund_status',refund_state));
 RETURN jsonb_build_object('booking_id',b.id,'status','cancelled','refund_status',refund_state);
END;$function$;
REVOKE ALL ON FUNCTION public.cancel_booking(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.cancel_booking(uuid) TO authenticated;
