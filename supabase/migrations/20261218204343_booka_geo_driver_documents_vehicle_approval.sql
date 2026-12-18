-- BOOKA production readiness: geo-aware route matching, driver evidence storage and vehicle approval.
ALTER TABLE public.routes
  ADD COLUMN IF NOT EXISTS pickup_latitude double precision,
  ADD COLUMN IF NOT EXISTS pickup_longitude double precision,
  ADD COLUMN IF NOT EXISTS destination_latitude double precision,
  ADD COLUMN IF NOT EXISTS destination_longitude double precision;
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS admin_approved boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS public.driver_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_profile_id uuid NOT NULL REFERENCES public.drivers(profile_id) ON DELETE CASCADE,
  document_type text NOT NULL CHECK (document_type IN ('prdp','operating_licence','vehicle_registration','vehicle_insurance','identity_document')),
  storage_path text NOT NULL UNIQUE,
  original_filename text NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('application/pdf','image/jpeg','image/png')),
  file_size_bytes bigint NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','approved','rejected','needs_correction')),
  reviewer_profile_id uuid REFERENCES public.profiles(id),
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
ALTER TABLE public.driver_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.driver_documents FROM anon, authenticated;
GRANT SELECT, INSERT ON public.driver_documents TO authenticated;
CREATE POLICY driver_documents_owner_read ON public.driver_documents FOR SELECT TO authenticated USING (driver_profile_id=(SELECT auth.uid()));
CREATE POLICY driver_documents_owner_insert ON public.driver_documents FOR INSERT TO authenticated WITH CHECK (
 driver_profile_id=(SELECT auth.uid()) AND status='submitted' AND reviewer_profile_id IS NULL AND reviewed_at IS NULL
 AND EXISTS(SELECT 1 FROM public.drivers d WHERE d.profile_id=(SELECT auth.uid())));
CREATE POLICY driver_documents_association_read ON public.driver_documents FOR SELECT TO authenticated USING (
 EXISTS(SELECT 1 FROM public.drivers d WHERE d.profile_id=driver_documents.driver_profile_id AND private.has_association_access(d.association_id)));
CREATE POLICY driver_documents_admin_read ON public.driver_documents FOR SELECT TO authenticated USING (
 private.has_role((SELECT auth.uid()),'admin') AND (SELECT auth.jwt()->>'aal')='aal2');
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('driver-verification','driver-verification',false,10485760,ARRAY['application/pdf','image/jpeg','image/png'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=10485760,allowed_mime_types=ARRAY['application/pdf','image/jpeg','image/png'];
CREATE POLICY booka_driver_documents_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK (
 bucket_id='driver-verification' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text
 AND EXISTS(SELECT 1 FROM public.drivers d WHERE d.profile_id=(SELECT auth.uid())));
CREATE POLICY booka_driver_documents_owner_read ON storage.objects FOR SELECT TO authenticated USING (
 bucket_id='driver-verification' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text);
CREATE POLICY booka_driver_documents_reviewer_read ON storage.objects FOR SELECT TO authenticated USING (
 bucket_id='driver-verification' AND EXISTS(SELECT 1 FROM public.driver_documents dd JOIN public.drivers d ON d.profile_id=dd.driver_profile_id
 WHERE dd.storage_path=storage.objects.name AND private.has_association_access(d.association_id)));
CREATE POLICY booka_driver_documents_admin_read ON storage.objects FOR SELECT TO authenticated USING (
 bucket_id='driver-verification' AND private.has_role((SELECT auth.uid()),'admin') AND (SELECT auth.jwt()->>'aal')='aal2');
CREATE OR REPLACE FUNCTION public.review_driver_document(p_document_id uuid,p_decision text,p_notes text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $function$
DECLARE target_driver uuid; target_association uuid; actor uuid:=(SELECT auth.uid());
BEGIN
 IF actor IS NULL OR p_decision NOT IN('approved','rejected','needs_correction') THEN RAISE EXCEPTION 'Invalid document review request'; END IF;
 SELECT dd.driver_profile_id,d.association_id INTO target_driver,target_association FROM public.driver_documents dd
 JOIN public.drivers d ON d.profile_id=dd.driver_profile_id WHERE dd.id=p_document_id FOR UPDATE OF dd;
 IF NOT FOUND THEN RAISE EXCEPTION 'Driver document not found'; END IF;
 IF NOT(private.has_association_access(target_association) OR
   (private.has_role(actor,'admin') AND (SELECT auth.jwt()->>'aal')='aal2')) THEN
   RAISE EXCEPTION 'You are not authorised to review this document';
 END IF;
 UPDATE public.driver_documents SET status=p_decision,reviewer_profile_id=actor,
 review_notes=NULLIF(left(coalesce(p_notes,''),1000),''),reviewed_at=now(),updated_at=now()
 WHERE id=p_document_id AND status='submitted';
 IF NOT FOUND THEN RAISE EXCEPTION 'This document has already been reviewed'; END IF;
 INSERT INTO public.audit_log(actor_profile_id,action,entity_type,entity_id,details)
 VALUES(actor,'driver_document_'||p_decision,'driver',target_driver,jsonb_build_object('document_id',p_document_id,'notes',left(coalesce(p_notes,''),1000)));
END;$function$;
REVOKE ALL ON FUNCTION public.review_driver_document(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_driver_document(uuid,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.enforce_vehicle_approval_protection()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $function$
BEGIN
 IF OLD.admin_approved IS DISTINCT FROM NEW.admin_approved AND NOT(
   private.has_role((SELECT auth.uid()),'admin') AND (SELECT auth.jwt()->>'aal')='aal2') THEN
   RAISE EXCEPTION 'Only an administrator with multi-factor authentication can approve a vehicle';
 END IF;
 RETURN NEW;
END;$function$;
REVOKE ALL ON FUNCTION public.enforce_vehicle_approval_protection() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER vehicles_protect_admin_approval BEFORE UPDATE ON public.vehicles
FOR EACH ROW EXECUTE FUNCTION public.enforce_vehicle_approval_protection();
CREATE OR REPLACE FUNCTION public.publish_listing(p_vehicle_id uuid,p_route_id uuid,p_depart_at timestamptz,p_fare numeric)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $function$
DECLARE id_value uuid; aid uuid;
BEGIN
 SELECT d.association_id INTO aid FROM public.vehicles v JOIN public.drivers d ON d.profile_id=v.driver_profile_id
 WHERE v.id=p_vehicle_id AND v.driver_profile_id=(SELECT auth.uid()) AND v.active AND v.admin_approved AND d.verification_status='verified';
 IF aid IS NULL THEN RAISE EXCEPTION 'An approved active vehicle and verified driver profile are required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.routes r JOIN public.associations a ON a.id=r.association_id
 WHERE r.id=p_route_id AND r.association_id=aid AND r.approved AND a.is_approved AND p_fare BETWEEN r.min_fare AND r.max_fare)
 THEN RAISE EXCEPTION 'The route is not approved or the fare is outside its allowed range'; END IF;
 IF p_depart_at<=now() THEN RAISE EXCEPTION 'Departure time must be in the future'; END IF;
 INSERT INTO public.listings(vehicle_id,route_id,depart_at,fare) VALUES(p_vehicle_id,p_route_id,p_depart_at,p_fare) RETURNING id INTO id_value;
 RETURN id_value;
END;$function$;
REVOKE ALL ON FUNCTION public.publish_listing(uuid,uuid,timestamptz,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.publish_listing(uuid,uuid,timestamptz,numeric) TO authenticated;
CREATE OR REPLACE FUNCTION public.search_booka_rides(
 p_pickup_text text,p_destination_text text,p_pickup_latitude double precision DEFAULT NULL,p_pickup_longitude double precision DEFAULT NULL,
 p_destination_latitude double precision DEFAULT NULL,p_destination_longitude double precision DEFAULT NULL,
 p_departure_start timestamptz DEFAULT now(),p_departure_end timestamptz DEFAULT now()+interval '1 day',
 p_seats integer DEFAULT 1,p_radius_km double precision DEFAULT 20)
RETURNS SETOF public.listing_availability LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $function$
 SELECT la.* FROM public.listing_availability la JOIN public.listings l ON l.id=la.listing_id JOIN public.routes r ON r.id=l.route_id
 WHERE la.depart_at>=p_departure_start AND la.depart_at<p_departure_end
 AND la.available_seats>=greatest(1,least(coalesce(p_seats,1),32))
 AND (CASE WHEN p_pickup_latitude IS NOT NULL AND p_pickup_longitude IS NOT NULL AND r.pickup_latitude IS NOT NULL AND r.pickup_longitude IS NOT NULL
 THEN 6371*2*asin(sqrt(power(sin(radians(r.pickup_latitude-p_pickup_latitude)/2),2)+cos(radians(p_pickup_latitude))*cos(radians(r.pickup_latitude))*power(sin(radians(r.pickup_longitude-p_pickup_longitude)/2),2)))<=greatest(1,least(coalesce(p_radius_km,20),100))
 ELSE lower(la.pickup) LIKE '%'||lower(trim(p_pickup_text))||'%' END)
 AND (CASE WHEN p_destination_latitude IS NOT NULL AND p_destination_longitude IS NOT NULL AND r.destination_latitude IS NOT NULL AND r.destination_longitude IS NOT NULL
 THEN 6371*2*asin(sqrt(power(sin(radians(r.destination_latitude-p_destination_latitude)/2),2)+cos(radians(p_destination_latitude))*cos(radians(r.destination_latitude))*power(sin(radians(r.destination_longitude-p_destination_longitude)/2),2)))<=greatest(1,least(coalesce(p_radius_km,20),100))
 ELSE lower(la.destination) LIKE '%'||lower(trim(p_destination_text))||'%' END)
 ORDER BY la.depart_at ASC;
$function$;
REVOKE ALL ON FUNCTION public.search_booka_rides(text,text,double precision,double precision,double precision,double precision,timestamptz,timestamptz,integer,double precision) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_booka_rides(text,text,double precision,double precision,double precision,double precision,timestamptz,timestamptz,integer,double precision) TO anon,authenticated;