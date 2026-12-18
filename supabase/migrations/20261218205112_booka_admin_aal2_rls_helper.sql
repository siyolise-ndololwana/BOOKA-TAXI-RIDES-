CREATE OR REPLACE FUNCTION private.is_admin_aal2()
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $function$
 SELECT EXISTS(SELECT 1 FROM public.user_roles ur WHERE ur.user_id=(SELECT auth.uid()) AND ur.role='admin')
 AND (SELECT auth.jwt()->>'aal')='aal2';
$function$;
REVOKE ALL ON FUNCTION private.is_admin_aal2() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.is_admin_aal2() TO authenticated;
DROP POLICY IF EXISTS driver_documents_read ON public.driver_documents;
CREATE POLICY driver_documents_read ON public.driver_documents FOR SELECT TO authenticated USING (
 driver_profile_id=(SELECT auth.uid())
 OR EXISTS(SELECT 1 FROM public.drivers d JOIN public.association_reviewers ar ON ar.association_id=d.association_id WHERE d.profile_id=driver_documents.driver_profile_id AND ar.profile_id=(SELECT auth.uid()))
 OR (SELECT private.is_admin_aal2())
);
DROP POLICY IF EXISTS vehicles_owner_or_admin_update ON public.vehicles;
CREATE POLICY vehicles_owner_or_admin_update ON public.vehicles FOR UPDATE TO authenticated USING (
 driver_profile_id=(SELECT auth.uid()) OR (SELECT private.is_admin_aal2())
) WITH CHECK (
 driver_profile_id=(SELECT auth.uid()) OR (SELECT private.is_admin_aal2())
);