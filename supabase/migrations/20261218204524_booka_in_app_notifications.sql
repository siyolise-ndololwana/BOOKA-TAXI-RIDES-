CREATE TABLE IF NOT EXISTS public.notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), recipient_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 title text NOT NULL CHECK(length(title)<=120), body text NOT NULL CHECK(length(body)<=500), entity_type text, entity_id uuid,
 created_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notifications FROM anon,authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE(read_at) ON public.notifications TO authenticated;
CREATE POLICY notifications_read_own ON public.notifications FOR SELECT TO authenticated USING(recipient_profile_id=(SELECT auth.uid()));
CREATE POLICY notifications_mark_own ON public.notifications FOR UPDATE TO authenticated USING(recipient_profile_id=(SELECT auth.uid())) WITH CHECK(recipient_profile_id=(SELECT auth.uid()));
CREATE OR REPLACE FUNCTION public.emit_booka_booking_notifications() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $function$
DECLARE driver_id uuid; route_pickup text; route_destination text;
BEGIN
 SELECT v.driver_profile_id,r.pickup,r.destination INTO driver_id,route_pickup,route_destination FROM public.listings l
 JOIN public.vehicles v ON v.id=l.vehicle_id JOIN public.routes r ON r.id=l.route_id WHERE l.id=NEW.listing_id;
 IF TG_OP='INSERT' THEN
  IF driver_id IS NOT NULL THEN INSERT INTO public.notifications(recipient_profile_id,title,body,entity_type,entity_id)
   VALUES(driver_id,'New passenger request',NEW.seats||' seat(s) requested for '||route_pickup||' → '||route_destination||'.','booking',NEW.id); END IF;
 ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
  IF NEW.passenger_profile_id IS NOT NULL AND NEW.status IN('accepted','rejected','cancelled','completed') THEN
   INSERT INTO public.notifications(recipient_profile_id,title,body,entity_type,entity_id)
   VALUES(NEW.passenger_profile_id,CASE NEW.status WHEN 'accepted' THEN 'Booking accepted' WHEN 'rejected' THEN 'Booking declined' WHEN 'cancelled' THEN 'Booking cancelled' ELSE 'Trip completed' END,
   'Booking '||NEW.reference||' for '||route_pickup||' → '||route_destination||' is now '||NEW.status||'.','booking',NEW.id);
  END IF;
  IF driver_id IS NOT NULL AND NEW.status='cancelled' THEN INSERT INTO public.notifications(recipient_profile_id,title,body,entity_type,entity_id)
   VALUES(driver_id,'Passenger cancelled a booking','Booking '||NEW.reference||' has been cancelled.','booking',NEW.id); END IF;
 END IF; RETURN NEW;
END;$function$;
REVOKE ALL ON FUNCTION public.emit_booka_booking_notifications() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS bookings_emit_notifications ON public.bookings;
CREATE TRIGGER bookings_emit_notifications AFTER INSERT OR UPDATE OF status ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.emit_booka_booking_notifications();
CREATE OR REPLACE FUNCTION public.emit_booka_document_notifications() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $function$
DECLARE association_id_value uuid; reviewer_id uuid;
BEGIN
 SELECT association_id INTO association_id_value FROM public.drivers WHERE profile_id=NEW.driver_profile_id;
 IF TG_OP='INSERT' THEN
  FOR reviewer_id IN SELECT profile_id FROM public.association_reviewers WHERE association_id=association_id_value LOOP
   INSERT INTO public.notifications(recipient_profile_id,title,body,entity_type,entity_id)
   VALUES(reviewer_id,'Driver document submitted','A driver submitted a new '||replace(NEW.document_type,'_',' ')||' document for review.','driver_document',NEW.id);
  END LOOP;
 ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
  INSERT INTO public.notifications(recipient_profile_id,title,body,entity_type,entity_id)
  VALUES(NEW.driver_profile_id,'Document review updated','Your '||replace(NEW.document_type,'_',' ')||' document was marked '||replace(NEW.status,'_',' ')||'.','driver_document',NEW.id);
 END IF; RETURN NEW;
END;$function$;
REVOKE ALL ON FUNCTION public.emit_booka_document_notifications() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS driver_documents_emit_notifications ON public.driver_documents;
CREATE TRIGGER driver_documents_emit_notifications AFTER INSERT OR UPDATE OF status ON public.driver_documents FOR EACH ROW EXECUTE FUNCTION public.emit_booka_document_notifications();
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='notifications') THEN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
 END IF;
END $$;