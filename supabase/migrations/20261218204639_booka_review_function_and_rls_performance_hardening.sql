DROP POLICY IF EXISTS driver_documents_read ON public.driver_documents;
CREATE POLICY driver_documents_read ON public.driver_documents FOR SELECT TO authenticated USING (
 driver_profile_id=(SELECT auth.uid())
 OR EXISTS(SELECT 1 FROM public.drivers d JOIN public.association_reviewers ar ON ar.association_id=d.association_id
 WHERE d.profile_id=driver_documents.driver_profile_id AND ar.profile_id=(SELECT auth.uid()))
 OR (private.has_role((SELECT auth.uid()),'admin') AND (SELECT auth.jwt()->>'aal')='aal2')
);
DROP POLICY IF EXISTS vehicles_owner_update ON public.vehicles;
DROP POLICY IF EXISTS vehicles_admin_update ON public.vehicles;
CREATE POLICY vehicles_owner_or_admin_update ON public.vehicles FOR UPDATE TO authenticated USING (
 driver_profile_id=(SELECT auth.uid()) OR (private.has_role((SELECT auth.uid()),'admin') AND (SELECT auth.jwt()->>'aal')='aal2')
) WITH CHECK (
 driver_profile_id=(SELECT auth.uid()) OR (private.has_role((SELECT auth.uid()),'admin') AND (SELECT auth.jwt()->>'aal')='aal2')
);
CREATE OR REPLACE FUNCTION private.review_driver_document(p_document_id uuid,p_decision text,p_notes text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $function$
DECLARE target_driver uuid; target_association uuid; actor uuid:=(SELECT auth.uid());
BEGIN
 IF actor IS NULL OR p_decision NOT IN('approved','rejected','needs_correction') THEN RAISE EXCEPTION 'Invalid document review request'; END IF;
 SELECT dd.driver_profile_id,d.association_id INTO target_driver,target_association FROM public.driver_documents dd
 JOIN public.drivers d ON d.profile_id=dd.driver_profile_id WHERE dd.id=p_document_id FOR UPDATE OF dd;
 IF NOT FOUND THEN RAISE EXCEPTION 'Driver document not found'; END IF;
 IF NOT(EXISTS(SELECT 1 FROM public.association_reviewers ar WHERE ar.association_id=target_association AND ar.profile_id=actor)
 OR (private.has_role(actor,'admin') AND (SELECT auth.jwt()->>'aal')='aal2')) THEN RAISE EXCEPTION 'You are not authorised to review this document'; END IF;
 UPDATE public.driver_documents SET status=p_decision,reviewer_profile_id=actor,review_notes=NULLIF(left(coalesce(p_notes,''),1000),''),
 reviewed_at=now(),updated_at=now() WHERE id=p_document_id AND status='submitted';
 IF NOT FOUND THEN RAISE EXCEPTION 'This document has already been reviewed'; END IF;
 INSERT INTO public.audit_log(actor_profile_id,action,entity_type,entity_id,details)
 VALUES(actor,'driver_document_'||p_decision,'driver',target_driver,jsonb_build_object('document_id',p_document_id,'notes',left(coalesce(p_notes,''),1000)));
END;$function$;
REVOKE ALL ON FUNCTION private.review_driver_document(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.review_driver_document(uuid,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.review_driver_document(p_document_id uuid,p_decision text,p_notes text DEFAULT NULL)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,private AS $function$ SELECT private.review_driver_document(p_document_id,p_decision,p_notes); $function$;
REVOKE ALL ON FUNCTION public.review_driver_document(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_driver_document(uuid,text,text) TO authenticated;