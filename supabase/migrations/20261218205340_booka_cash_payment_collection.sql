ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_provider_check;
ALTER TABLE public.payments ADD CONSTRAINT payments_provider_check CHECK(provider IN('mock','cash'));
CREATE OR REPLACE FUNCTION private.mark_cash_payment_received(p_booking_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $function$
DECLARE actor uuid:=(SELECT auth.uid()); b public.bookings%ROWTYPE; driver_id uuid; fare_value numeric(10,2); subtotal numeric(10,2); payment_id uuid;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
 SELECT bk.* INTO b FROM public.bookings bk WHERE bk.id=p_booking_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF;
 SELECT v.driver_profile_id,l.fare INTO driver_id,fare_value FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id WHERE l.id=b.listing_id;
 IF driver_id<>actor THEN RAISE EXCEPTION 'Only the assigned driver can confirm cash collection'; END IF;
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
REVOKE ALL ON FUNCTION private.mark_cash_payment_received(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.mark_cash_payment_received(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.mark_cash_payment_received(p_booking_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,private AS $function$ SELECT private.mark_cash_payment_received(p_booking_id); $function$;
REVOKE ALL ON FUNCTION public.mark_cash_payment_received(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mark_cash_payment_received(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.emit_booka_booking_notifications()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $function$
DECLARE driver_id uuid; route_pickup text; route_destination text;
BEGIN
 SELECT v.driver_profile_id,r.pickup,r.destination INTO driver_id,route_pickup,route_destination FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id JOIN public.routes r ON r.id=l.route_id WHERE l.id=NEW.listing_id;
 IF TG_OP='INSERT' THEN
  IF driver_id IS NOT NULL THEN INSERT INTO public.notifications(recipient_profile_id,title,body,entity_type,entity_id) VALUES(driver_id,'New passenger request',NEW.seats||' seat(s) requested for '||route_pickup||' → '||route_destination||'.','booking',NEW.id); END IF;
 ELSE
  IF NEW.cash_paid IS DISTINCT FROM OLD.cash_paid AND NEW.cash_paid THEN INSERT INTO public.notifications(recipient_profile_id,title,body,entity_type,entity_id) VALUES(NEW.passenger_profile_id,'Cash payment received','Your driver marked the cash fare for booking '||NEW.reference||' as received.','booking',NEW.id); END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
   IF NEW.passenger_profile_id IS NOT NULL AND NEW.status IN('accepted','rejected','cancelled','completed') THEN INSERT INTO public.notifications(recipient_profile_id,title,body,entity_type,entity_id) VALUES(NEW.passenger_profile_id,CASE NEW.status WHEN 'accepted' THEN 'Booking accepted' WHEN 'rejected' THEN 'Booking declined' WHEN 'cancelled' THEN 'Booking cancelled' ELSE 'Trip completed' END,'Booking '||NEW.reference||' for '||route_pickup||' → '||route_destination||' is now '||NEW.status||'.','booking',NEW.id); END IF;
   IF driver_id IS NOT NULL AND NEW.status='cancelled' THEN INSERT INTO public.notifications(recipient_profile_id,title,body,entity_type,entity_id) VALUES(driver_id,'Passenger cancelled a booking','Booking '||NEW.reference||' has been cancelled.','booking',NEW.id); END IF;
  END IF;
 END IF; RETURN NEW;
END;$function$;
DROP TRIGGER IF EXISTS bookings_emit_notifications ON public.bookings;
CREATE TRIGGER bookings_emit_notifications AFTER INSERT OR UPDATE OF status,cash_paid ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.emit_booka_booking_notifications();