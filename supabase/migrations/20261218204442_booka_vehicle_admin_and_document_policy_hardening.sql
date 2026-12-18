DROP POLICY IF EXISTS driver_documents_owner_read ON public.driver_documents;
DROP POLICY IF EXISTS driver_documents_association_read ON public.driver_documents;
DROP POLICY IF EXISTS driver_documents_admin_read ON public.driver_documents;
CREATE POLICY driver_documents_read ON public.driver_documents FOR SELECT TO authenticated USING (
 driver_profile_id=(SELECT auth.uid())
 OR EXISTS(SELECT 1 FROM public.drivers d WHERE d.profile_id=driver_documents.driver_profile_id AND private.has_association_access(d.association_id))
 OR (private.has_role((SELECT auth.uid()),'admin') AND (SELECT auth.jwt()->>'aal')='aal2')
);
CREATE POLICY vehicles_admin_update ON public.vehicles FOR UPDATE TO authenticated
 USING (private.has_role((SELECT auth.uid()),'admin') AND (SELECT auth.jwt()->>'aal')='aal2')
 WITH CHECK (private.has_role((SELECT auth.uid()),'admin') AND (SELECT auth.jwt()->>'aal')='aal2');