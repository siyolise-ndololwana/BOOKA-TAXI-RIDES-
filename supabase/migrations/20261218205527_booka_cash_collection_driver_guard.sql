CREATE OR REPLACE FUNCTION private.mark_cash_payment_received(p_booking_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $function$
DECLARE actor uuid:=(SELECT auth.uid()); b public.bookings%ROWTYPE; driver_id uuid; fare_value numeric(10,2); subtotal numeric(10,2); payment_id uuid;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
 SELECT bk.* INTO b FROM public.bookings bk WHERE bk.id=p_booking_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
 SELECT v.driver_profile_id,l.fare INTO driver_id,fare_value FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id WHERE l.id=b.listing_id;
 IF driver_id IS DISTINCT FROM actor THEN RAISE EXCEPTION 'Only the assigned driver can confirm cash collection'; END IF;
 IF b.status<>'accepted' OR b.payment_method<>'cash' THEN RAISE EXCEPTION 'Only accepted cash bookings can be marked as paid'; END IF;
 IF b.cash_paid THEN RAISE EXCEPTION 'Cash payment has already been recorded'; END IF;
 subtotal:=round(fare_value*b.seats,2);
 UPDATE public.bookings SET cash_paid=true,updated_at=now() WHERE id=p_booking_id;
 INSERT INTO public.payments(booking_id,provider,provider_reference,seat_subtotal,service_fee,card_fee,total_amount,status)
 VALUES(p_booking_id,'cash','cash-collected-by-driver',subtotal,0,0,subtotal,'confirmed') RETURNING id INTO payment_id;
 INSERT INTO public.audit_log(actor_profile_id,action,entity_type,entity_id,details)
 VALUES(actor,'cash_payment_received','booking',p_booking_id,jsonb_build_object('payment_id',payment_id,'amount',subtotal,'currency','ZAR'));
 RETURN jsonb_build_object('booking_id',p_booking_id,'payment_id',payment_id,'amount',subtotal,'status','confirmed');
END;$function$;